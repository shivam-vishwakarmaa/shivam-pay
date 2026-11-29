const express = require("express");
const router = express.Router();
const crypto = require("crypto");
const User = require("../models/User.model");
const Transaction = require("../models/Transaction.model");
const Loan = require("../models/Loan.model");
const Notification = require("../models/Notification.model");
const authMiddleware = require("../middlewares/auth.middleware");
const { paymentLimiter } = require("../middlewares/rateLimiter.middleware");
const { runInTransaction, isDuplicateKeyError } = require("../utils/transactionRunner");

// Safely initialize Razorpay (only if keys are configured)
let razorpay = null;
const RAZORPAY_KEY_ID = (process.env.RAZORPAY_KEY_ID || "").trim().replace(/^["']|["']$/g, '');
const RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || "").trim().replace(/^["']|["']$/g, '');

const isRazorpayConfigured =
  RAZORPAY_KEY_ID &&
  RAZORPAY_KEY_ID !== "rzp_test_YOUR_KEY_ID_HERE" &&
  RAZORPAY_KEY_SECRET &&
  RAZORPAY_KEY_SECRET !== "YOUR_KEY_SECRET_HERE";

if (isRazorpayConfigured) {
  const Razorpay = require("razorpay");
  razorpay = new Razorpay({
    key_id: RAZORPAY_KEY_ID,
    key_secret: RAZORPAY_KEY_SECRET,
  });
  console.log(`✅ Razorpay Payment Gateway Initialized (${RAZORPAY_KEY_ID.startsWith("rzp_live_") ? "Live Keys" : "Test Keys"} Active)`);
} else {
  console.log(
    "⚠️  Razorpay keys not configured. Add your keys to backend/.env to enable real payments."
  );
}

// GET /razorpay/config — Send public key to frontend
router.get("/config", authMiddleware, (req, res) => {
  res.json({
    keyId: isRazorpayConfigured ? RAZORPAY_KEY_ID : null,
    isConfigured: isRazorpayConfigured,
    isLiveKeys: Boolean(isRazorpayConfigured && RAZORPAY_KEY_ID.startsWith("rzp_live_")),
    message: isRazorpayConfigured
      ? "Razorpay is configured and ready."
      : "Razorpay keys not set. Configure backend/.env to enable real payments.",
  });
});

// POST /razorpay/demo-topup — Add instant sandbox test money
router.post("/demo-topup", authMiddleware, paymentLimiter, async (req, res) => {
  const amountNum = Number(req.body?.amount);
  if (!amountNum || amountNum < 1 || amountNum > 50000) {
    return res.status(400).json({ success: false, message: "Test top-up amount must be between ₹1 and ₹50,000." });
  }

  try {
    const existing = await User.findById(req.user.userId);
    if (!existing) return res.status(404).json({ success: false, message: "User account not found." });

    const refId = `TEST-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const updated = await runInTransaction(async (session) => {
      const u = await User.findByIdAndUpdate(
        existing._id,
        { $set: { walletMode: "DEMO" }, $inc: { bankbalance: amountNum } },
        { new: true, session }
      );

      await Transaction.create([{
        senderId: null,
        senderName: "Sandbox Test Top-Up",
        senderUpiId: "sandbox@shivampay",
        receiverId: u._id,
        receiverName: u.name || u.username,
        receiverUpiId: `${u.username}@shivampay`,
        amount: amountNum,
        type: "WALLET_TOPUP",
        category: "Wallet Top-Up",
        description: `Sandbox test balance added for testing. Ref: ${refId}`,
        status: "SUCCESS",
        mode: "DEMO",
        receiverBalanceBefore: Number((u.bankbalance - amountNum).toFixed(2)),
        receiverBalanceAfter: u.bankbalance,
        referenceId: refId,
      }], { session });

      await Notification.create([{
        userId: u._id,
        title: "🧪 Test Money Added",
        message: `₹${amountNum.toFixed(2)} added to your wallet in Sandbox Test Mode. New balance: ₹${u.bankbalance.toFixed(2)}`,
        type: "GENERAL",
      }], { session });

      return u;
    });

    res.json({
      success: true,
      message: `₹${amountNum.toFixed(2)} test money added to your wallet!`,
      newBalance: updated.bankbalance,
      walletMode: "DEMO",
    });
  } catch (err) {
    console.error("Demo topup error:", err);
    res.status(500).json({ success: false, message: "Could not add test funds right now." });
  }
});

// POST /razorpay/create-order — Create a Razorpay payment order
router.post("/create-order", authMiddleware, paymentLimiter, async (req, res) => {
  if (!isRazorpayConfigured || !razorpay) {
    return res.status(503).json({
      success: false,
      message:
        "Real payments not configured. Please add your Razorpay API keys to backend/.env to enable this feature.",
    });
  }

  const { amount } = req.body;
  const amountNum = Number(amount);

  if (!amountNum || amountNum < 1) {
    return res.status(400).json({ success: false, message: "Minimum top-up amount is ₹1." });
  }

  if (amountNum > 500000) {
    return res
      .status(400)
      .json({ success: false, message: "Maximum top-up amount is ₹5,00,000 per transaction." });
  }

  try {
    const order = await razorpay.orders.create({
      amount: Math.round(amountNum * 100), // Razorpay uses paise
      currency: "INR",
      receipt: `tp_${req.user.userId.toString().slice(-8)}_${Date.now()}`,
      notes: {
        userId: req.user.userId,
        purpose: "ShivamPay Wallet Top-Up",
      },
    });

    res.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (err) {
    console.error("Razorpay order creation error:", err);
    res.status(500).json({ success: false, message: "Failed to initialize payment gateway order." });
  }
});

// POST /razorpay/verify — Verify payment signature and fetch real amount from Razorpay
router.post("/verify", authMiddleware, paymentLimiter, async (req, res) => {
  if (!isRazorpayConfigured || !razorpay) {
    return res.status(503).json({ success: false, message: "Razorpay not configured." });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ success: false, message: "Missing payment verification parameters." });
  }

  try {
    const generatedSignature = crypto
      .createHmac("sha256", RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (generatedSignature !== razorpay_signature) {
      console.warn(`⚠️ Invalid Razorpay signature attempt by user ${req.user.userId}`);
      return res.status(400).json({
        success: false,
        message: "Payment verification failed. Invalid cryptographic signature — possible fraud attempt blocked.",
      });
    }

    // Fast-path check — a courtesy for the honest retry case, not the real
    // guard. The real guard is the unique index on Transaction.referenceId:
    // this findOne-then-create is a classic TOCTOU race (two concurrent
    // verify calls for the same payment could both pass this check), so it
    // cannot be trusted on its own to prevent double-crediting a wallet.
    const existing = await Transaction.findOne({ referenceId: razorpay_payment_id });
    if (existing) {
      return res.status(400).json({ success: false, message: "This payment reference has already been processed." });
    }

    const paymentData = await razorpay.payments.fetch(razorpay_payment_id);
    if (!paymentData || (paymentData.status !== "captured" && paymentData.status !== "authorized")) {
      return res.status(400).json({ success: false, message: "Payment has not been captured or authorized by Razorpay." });
    }

    const verifiedAmountRupees = Number(paymentData.amount) / 100;
    const refId = razorpay_payment_id;

    let user;
    try {
      user = await runInTransaction(async (session) => {
        const updatedUser = await User.findByIdAndUpdate(
          req.user.userId,
          { $set: { walletMode: "DEMO" }, $inc: { bankbalance: verifiedAmountRupees } },
          { new: true, session }
        );
        if (!updatedUser) {
          throw new Error("User account not found.");
        }

        // The actual double-credit guard: referenceId is unique at the schema
        // level, so if two requests for the same razorpay_payment_id race each
        // other here, the loser's insert throws E11000 and its whole
        // transaction (including the balance credit above) rolls back —
        // the findOne() above only short-circuits the common case earlier.
        await Transaction.create([{
          senderId: null,
          senderName: "Razorpay Test Gateway",
          senderUpiId: "razorpay@test",
          receiverId: updatedUser._id,
          receiverName: updatedUser.name || updatedUser.username,
          receiverUpiId: `${updatedUser.username}@shivampay`,
          amount: verifiedAmountRupees,
          type: "WALLET_TOPUP",
          category: "Wallet Top-Up",
          description: `Verified Razorpay Test top-up. Ref: ${refId}`,
          status: "SUCCESS",
          mode: "DEMO",
          receiverBalanceBefore: Number((updatedUser.bankbalance - verifiedAmountRupees).toFixed(2)),
          receiverBalanceAfter: updatedUser.bankbalance,
          referenceId: refId,
        }], { session });

        await Notification.create([{
          userId: updatedUser._id,
          title: "✅ Test Top-Up Successful!",
          message: `₹${verifiedAmountRupees.toFixed(2)} added via Razorpay Test Checkout. New balance: ₹${updatedUser.bankbalance.toFixed(2)}`,
          type: "GENERAL",
        }], { session });

        return updatedUser;
      });
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        return res.status(400).json({ success: false, message: "This payment reference has already been processed." });
      }
      throw err;
    }

    res.json({
      success: true,
      walletMode: "DEMO",
      message: `₹${verifiedAmountRupees.toFixed(2)} added to your wallet via Razorpay Test Mode!`,
      newBalance: user.bankbalance,
    });
  } catch (err) {
    console.error("Razorpay verification error:", err);
    res.status(500).json({ success: false, message: "Payment verification error occurred on the server." });
  }
});

module.exports = router;
