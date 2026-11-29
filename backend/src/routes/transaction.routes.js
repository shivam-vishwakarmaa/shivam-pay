const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("../models/User.model");
const Transaction = require("../models/Transaction.model");
const Notification = require("../models/Notification.model");
const authMiddleware = require("../middlewares/auth.middleware");
const { paymentLimiter } = require("../middlewares/rateLimiter.middleware");
const { runInTransaction, InsufficientFundsError, isDuplicateKeyError } = require("../utils/transactionRunner");

// Transfer money to another ShivamPay user (wallet-to-wallet)
router.post("/payment", authMiddleware, paymentLimiter, async (req, res) => {
  const { receiverIdentifier, amount, pin, description, idempotencyKey } = req.body;
  const senderId = req.user.userId;

  if (!senderId || !receiverIdentifier || isNaN(amount) || amount <= 0) {
    return res.status(400).json({ success: false, message: "Please fill in all payment details correctly." });
  }

  if (!pin) {
    return res.status(400).json({ success: false, message: "Security PIN is required to authorize this transfer." });
  }

  // Idempotent replay: if the client already submitted this exact transfer
  // (double-tap, or a retry after a dropped response) it will resend the same
  // idempotencyKey. Return the original result instead of moving money twice.
  if (idempotencyKey) {
    const existing = await Transaction.findOne({ idempotencyKey });
    if (existing) {
      const senderNow = await User.findById(senderId).select("bankbalance");
      return res.json({
        success: true,
        message: "Payment successful!",
        transaction: existing,
        newBalance: senderNow ? senderNow.bankbalance : undefined,
        replay: true
      });
    }
  }

  const sender = await User.findById(senderId);
  if (!sender) return res.status(404).json({ success: false, message: "Sender account not found." });

  let isMatch = false;
  if (sender.upiPin && sender.upiPin.startsWith("$2b$")) {
    isMatch = await bcrypt.compare(pin, sender.upiPin);
  } else {
    isMatch = (sender.upiPin === pin);
  }
  if (!isMatch) {
    return res.status(401).json({ success: false, message: "Incorrect security PIN. Transfer aborted." });
  }

  let receiver = null;
  if (mongoose.isValidObjectId(receiverIdentifier)) {
    receiver = await User.findById(receiverIdentifier);
  }
  if (!receiver) {
    receiver = await User.findOne({ username: receiverIdentifier });
  }

  if (!receiver) {
    return res.status(404).json({ success: false, message: `User "${receiverIdentifier}" not found on ShivamPay.` });
  }

  if (receiver._id.toString() === senderId) {
    return res.status(400).json({ success: false, message: "You cannot send money to yourself." });
  }

  const transferAmount = Number(amount);
  const senderMode = sender.walletMode || "DEMO";
  const receiverMode = receiver.walletMode || "DEMO";

  // Strict Sandbox / Real Money isolation: fake money can NEVER alter a Real Money user's wallet.
  if (senderMode !== receiverMode) {
    if (senderMode === "DEMO" && receiverMode === "REAL") {
      await Notification.create({
        userId: receiver._id,
        title: "🧪 Sandbox Fake Money Blocked",
        message: `${sender.name || sender.username} (@${sender.username}) tried to send ₹${transferAmount.toFixed(2)} using Demo/Fake Money. Your Real Money wallet (₹${receiver.bankbalance.toFixed(2)}) was NOT affected.`,
        type: "GENERAL",
      });
      return res.status(400).json({
        success: false,
        crossModeBlocked: true,
        message: `@${receiver.username} is using Real Money, so Demo/Fake Money was not added to their wallet (we sent them a notice only).`,
      });
    }

    await Notification.create({
      userId: receiver._id,
      title: "💳 Real Transfer Pending Wallet Upgrade",
      message: `${sender.name || sender.username} (@${sender.username}) tried to send you ₹${transferAmount.toFixed(2)} in Real Money. Add Real Money via Razorpay to unlock real transfers (this will reset demo data).`,
      type: "GENERAL",
    });
    return res.status(400).json({
      success: false,
      crossModeBlocked: true,
      message: `@${receiver.username} is still in Demo/Sandbox mode. Real Money cannot be mixed into a demo wallet.`,
    });
  }

  if (sender.bankbalance < transferAmount) {
    return res.status(400).json({
      success: false,
      message: `Insufficient balance. Your balance is ₹${sender.bankbalance.toFixed(2)} but you're trying to send ₹${transferAmount.toFixed(2)}. Please add money first.`
    });
  }

  // Everything above this line is a read-only pre-check, done outside the
  // transaction to keep the transaction's write window (and therefore lock
  // contention on the sender/receiver documents) as short as possible.
  const refId = `TXN-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  try {
    const { txn, updatedSender } = await runInTransaction(async (session) => {
      // Atomic compare-and-swap: only debits if the balance is still
      // sufficient *at the moment this statement executes inside the
      // transaction*, closing the race where two transfers read the same
      // starting balance concurrently and both believe they can proceed.
      const updatedSender = await User.findOneAndUpdate(
        { _id: sender._id, bankbalance: { $gte: transferAmount } },
        { $inc: { bankbalance: -transferAmount } },
        { new: true, session }
      );

      if (!updatedSender) {
        throw new InsufficientFundsError("Insufficient balance at transaction execution time. Transfer failed.");
      }

      const updatedReceiver = await User.findByIdAndUpdate(
        receiver._id,
        { $inc: { bankbalance: transferAmount } },
        { new: true, session }
      );

      const [txn] = await Transaction.create([{
        senderId: sender._id,
        senderName: sender.name || sender.username,
        senderUpiId: sender.username,
        receiverId: receiver._id,
        receiverName: receiver.name || receiver.username,
        receiverUpiId: receiver.username,
        amount: transferAmount,
        type: 'TRANSFER',
        category: 'Peer Transfer',
        description: description || `Transfer to ${receiver.name || receiver.username}`,
        status: 'SUCCESS',
        mode: senderMode,
        senderBalanceBefore: Number((updatedSender.bankbalance + transferAmount).toFixed(2)),
        senderBalanceAfter: updatedSender.bankbalance,
        receiverBalanceBefore: Number((updatedReceiver.bankbalance - transferAmount).toFixed(2)),
        receiverBalanceAfter: updatedReceiver.bankbalance,
        referenceId: refId,
        idempotencyKey: idempotencyKey || undefined
      }], { session });

      await Notification.create([{
        userId: receiver._id,
        title: "Money Received!",
        message: `₹${transferAmount.toFixed(2)} received from ${sender.name || sender.username}. Ref: ${refId}`,
        type: "GENERAL"
      }], { session });

      return { txn, updatedSender };
    });

    res.json({
      success: true,
      message: "Payment successful!",
      transaction: txn,
      newBalance: updatedSender.bankbalance
    });
  } catch (err) {
    if (err instanceof InsufficientFundsError) {
      return res.status(400).json({ success: false, message: err.message });
    }
    if (isDuplicateKeyError(err) && idempotencyKey) {
      // Lost a race against another in-flight request carrying the same key;
      // that request's transaction committed (this one was fully rolled
      // back), so it is safe to hand back its result as if we'd won.
      const existing = await Transaction.findOne({ idempotencyKey });
      if (existing) {
        const senderNow = await User.findById(senderId).select("bankbalance");
        return res.json({
          success: true,
          message: "Payment successful!",
          transaction: existing,
          newBalance: senderNow ? senderNow.bankbalance : undefined,
          replay: true
        });
      }
    }
    console.error("Payment Error:", err);
    res.status(500).json({ success: false, message: "Transaction failed due to a system error. Please try again." });
  }
});

// Get transaction history
router.get("/history", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    const transactions = await Transaction.find({
      $or: [{ senderId: userId }, { receiverId: userId }]
    }).sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, transactions, currentUserId: userId });
  } catch (err) {
    console.error("History fetch error:", err);
    res.status(500).json({ success: false, message: "Could not retrieve transaction history at this time." });
  }
});

module.exports = router;
