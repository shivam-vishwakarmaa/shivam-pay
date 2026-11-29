const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const authMiddleware = require('../middlewares/auth.middleware');
const { pinLimiter } = require('../middlewares/rateLimiter.middleware');
const User = require('../models/User.model');
const Loan = require('../models/Loan.model');
const Transaction = require('../models/Transaction.model');
const Notification = require('../models/Notification.model');
const { runEmiDeductionEngine } = require('../cron/emiCron');
const { getCreditLimit } = require('../utils/creditLimit');
const { sendPromissoryNoteEmail } = require('../utils/emailService');
const { runInTransaction, InsufficientFundsError, StateConflictError } = require('../utils/transactionRunner');

function computeLoanTerms({ principalAmount, interestRate, durationUnit, durationValue, durationMonths, deductionDayOfMonth }) {
    const unit = ['DAYS', 'WEEKS', 'MONTHS'].includes(durationUnit) ? durationUnit : 'MONTHS';
    const rawDuration = Number(durationValue ?? durationMonths);
    const principal = Number(principalAmount);
    const rate = Number(interestRate);
    if (!principal || principal <= 0 || !rawDuration || rawDuration <= 0 || isNaN(rate) || rate < 0) {
        return null;
    }

    const termCount = Math.max(1, Math.round(rawDuration));
    const monthsEquivalent = unit === 'DAYS'
        ? Number((termCount / 30).toFixed(2))
        : unit === 'WEEKS'
        ? Number(((termCount * 7) / 30).toFixed(2))
        : termCount;
    const installmentCount = unit === 'DAYS' ? 1 : termCount;
    const interestAmount = (principal * rate) / 100;
    const totalPayable = Number((principal + interestAmount).toFixed(2));
    const emiAmount = Number((totalPayable / installmentCount).toFixed(2));

    const now = new Date();
    const dueDay = Number(deductionDayOfMonth) || 5;
    let nextDueDate;
    if (unit === 'DAYS') {
        nextDueDate = new Date(now.getTime() + termCount * 24 * 60 * 60 * 1000);
    } else if (unit === 'WEEKS') {
        nextDueDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    } else {
        nextDueDate = new Date(now.getFullYear(), now.getMonth() + 1, dueDay);
    }
    const unitLabel = unit === 'DAYS' ? `${termCount} day(s)` : unit === 'WEEKS' ? `${termCount} week(s)` : `${termCount} month(s)`;

    return { principal, rate, unit, termCount, monthsEquivalent, installmentCount, interestAmount, totalPayable, emiAmount, dueDay, nextDueDate, unitLabel };
}

// Get all loans involving current user (as lender or borrower)
router.get('/my-loans', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        const loans = await Loan.find({
            $or: [{ lenderId: userId }, { borrowerId: userId }]
        }).sort({ createdAt: -1 });
        res.json({ success: true, loans, userId });
    } catch (err) {
        console.error("Fetch loans error:", err);
        res.status(500).json({ success: false, message: "Could not retrieve loan portfolio." });
    }
});

// Propose / Request a Loan
router.post('/propose', authMiddleware, async (req, res) => {
    try {
        const currentUserId = req.user.userId;
        const { partnerUsername, role, principalAmount, interestRate, durationMonths, durationUnit, durationValue, deductionDayOfMonth, remarks } = req.body;

        const terms = computeLoanTerms({ principalAmount, interestRate, durationUnit, durationValue, durationMonths, deductionDayOfMonth });
        if (!partnerUsername || !terms) {
            return res.status(400).json({ success: false, message: 'Invalid financial parameters provided.' });
        }
        const { principal, rate, unit, termCount, monthsEquivalent, installmentCount, totalPayable, emiAmount, dueDay, nextDueDate, unitLabel } = terms;

        const currentUser = await User.findById(currentUserId);
        const partnerUser = await User.findOne({ 
            $or: [{ username: partnerUsername.toLowerCase().trim() }, { email: partnerUsername.toLowerCase().trim() }]
        });

        if (!partnerUser) {
            return res.status(404).json({ success: false, message: `User "${partnerUsername}" not found on ShivamPay.` });
        }

        if (partnerUser._id.toString() === currentUserId) {
            return res.status(400).json({ success: false, message: 'You cannot initiate a loan with yourself.' });
        }

        let lender, borrower;
        if (role === 'LENDER') {
            lender = currentUser;
            borrower = partnerUser;
            if ((lender.bankbalance || 0) < Number(principalAmount)) {
                return res.status(400).json({
                    success: false,
                    message: `Insufficient wallet balance (₹${Number(lender.bankbalance || 0).toFixed(2)}) to offer a ₹${Number(principalAmount).toFixed(2)} loan.`
                });
            }
        } else {
            lender = partnerUser;
            borrower = currentUser;
        }

        const lenderMode = lender.walletMode || 'DEMO';
        const borrowerMode = borrower.walletMode || 'DEMO';
        if (lenderMode !== borrowerMode) {
            const actorMode = currentUser.walletMode || 'DEMO';
            const targetIsReal = (partnerUser.walletMode || 'DEMO') === 'REAL';
            await Notification.create({
                userId: partnerUser._id,
                title: targetIsReal ? "🧪 Sandbox Loan Blocked (Real Wallet Safe)" : "💳 Real Loan Pending Upgrade",
                message: targetIsReal
                    ? `${currentUser.name || currentUser.username} (@${currentUser.username}) tried creating a ₹${principal} loan ${role === 'BORROWER' ? 'request' : 'offer'} in Demo/Fake Money mode. Your Real Money wallet and loans were NOT affected.`
                    : `${currentUser.name || currentUser.username} (@${currentUser.username}) wants to set up a ₹${principal} Real Money loan. Add Real Money via Razorpay to unlock real loans.`,
                type: "LOAN_REQUEST"
            });
            return res.status(400).json({
                success: false,
                crossModeBlocked: true,
                message: actorMode === 'DEMO'
                    ? `@${partnerUser.username} is using Real Money, so Demo/Fake Money loans cannot affect their real account (only a notice was sent).`
                    : `@${partnerUser.username} is still in Demo/Sandbox mode. Real Money loans cannot be mixed with fake wallets.`
            });
        }

        // Trust System: Prior transaction check
        const priorTransaction = await Transaction.findOne({
            $or: [
                { senderId: currentUser._id, receiverId: partnerUser._id },
                { senderId: partnerUser._id, receiverId: currentUser._id }
            ]
        });

        if (!priorTransaction) {
            return res.status(400).json({ success: false, message: "A loan can only be proposed between users who have transacted before. Please send a small payment first to establish a connection." });
        }

        // Trust System: Credit limit check
        const limit = getCreditLimit(borrower.trustScore || 50);
        const borrowerActiveLoans = await Loan.find({ borrowerId: borrower._id, status: { $in: ['ACTIVE', 'OVERDUE'] } });
        const currentExposure = borrowerActiveLoans.reduce((sum, l) => sum + l.remainingAmount, 0);

        if (currentExposure + totalPayable > limit) {
            return res.status(400).json({ success: false, message: `Loan rejected: this would exceed the borrower's total credit limit of ₹${limit}. Current active exposure: ₹${currentExposure}.` });
        }

        const loan = await Loan.create({
            lenderId: lender._id,
            lenderName: lender.name || lender.username,
            borrowerId: borrower._id,
            borrowerName: borrower.name || borrower.username,
            proposedBy: currentUser._id,
            borrowerAgreed: role === 'BORROWER',
            negotiationRound: 0,
            principalAmount: principal,
            interestRate: rate,
            durationUnit: unit,
            durationValue: termCount,
            durationMonths: monthsEquivalent,
            totalPayableAmount: totalPayable,
            emiAmount: emiAmount,
            remainingInstallments: installmentCount,
            remainingAmount: totalPayable,
            deductionDayOfMonth: dueDay,
            nextDueDate: nextDueDate,
            status: 'PENDING',
            mode: currentUser.walletMode || 'DEMO',
            remarks: remarks || `${role === 'LENDER' ? 'Loan Offer' : 'Loan Request'} via ShivamPay`
        });

        await Notification.create({
            userId: partnerUser._id,
            title: role === 'LENDER' ? "🤝 Loan Offer Received" : "🙏 Loan Request Received",
            message: role === 'LENDER'
                ? `${currentUser.name} (@${currentUser.username}) offered to lend you ₹${principal} at ${rate}% interest for ${unitLabel} (Installment: ₹${emiAmount}). Agree, counter-offer, or decline in Loans & EMI.`
                : `${currentUser.name} (@${currentUser.username}) requested to borrow ₹${principal} from you at ${rate}% interest for ${unitLabel} (Installment: ₹${emiAmount}). Approve with your PIN, counter-offer, or decline in Loans & EMI.`,
            type: "LOAN_REQUEST"
        });

        res.status(201).json({ success: true, message: 'Loan proposal submitted successfully', loan });
    } catch (err) {
        console.error("Loan proposal error:", err);
        res.status(500).json({ success: false, message: "Could not create loan proposal due to server error." });
    }
});

// Negotiate / Counter-Offer Terms on a PENDING Loan (Change duration, interest %, or amount)
router.post('/negotiate/:id', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { principalAmount, interestRate, durationUnit, durationValue, durationMonths, deductionDayOfMonth, negotiationNote } = req.body;

        const loan = await Loan.findById(req.params.id);
        if (!loan) return res.status(404).json({ success: false, message: 'Loan proposal not found' });
        if (loan.status !== 'PENDING') return res.status(400).json({ success: false, message: 'Only pending loan proposals can be negotiated.' });

        const isLender = loan.lenderId.toString() === userId;
        const isBorrower = loan.borrowerId.toString() === userId;
        if (!isLender && !isBorrower) {
            return res.status(403).json({ success: false, message: 'Forbidden: You are not part of this loan agreement.' });
        }

        if (loan.proposedBy && loan.proposedBy.toString() === userId) {
            return res.status(400).json({ success: false, message: 'Waiting for the other party to respond to your current terms before modifying again.' });
        }

        const terms = computeLoanTerms({
            principalAmount: principalAmount ?? loan.principalAmount,
            interestRate: interestRate ?? loan.interestRate,
            durationUnit: durationUnit ?? loan.durationUnit,
            durationValue: durationValue ?? loan.durationValue,
            durationMonths: durationMonths ?? loan.durationMonths,
            deductionDayOfMonth: deductionDayOfMonth ?? loan.deductionDayOfMonth
        });
        if (!terms) {
            return res.status(400).json({ success: false, message: 'Invalid negotiated loan terms.' });
        }

        const lender = await User.findById(loan.lenderId);
        const borrower = await User.findById(loan.borrowerId);

        if ((lender.walletMode || 'DEMO') !== (borrower.walletMode || 'DEMO') || (loan.mode || 'DEMO') !== (lender.walletMode || 'DEMO')) {
            return res.status(400).json({
                success: false,
                message: 'Cannot process this loan because wallet modes (Demo vs Real Money) no longer match.'
            });
        }
        const currentUser = isLender ? lender : borrower;
        const otherUser = isLender ? borrower : lender;

        if (isLender && (lender.bankbalance || 0) < terms.principal) {
            return res.status(400).json({
                success: false,
                message: `Insufficient wallet balance (₹${Number(lender.bankbalance || 0).toFixed(2)}) for a ₹${terms.principal.toFixed(2)} loan.`
            });
        }

        const limit = getCreditLimit(borrower.trustScore || 50);
        const borrowerActiveLoans = await Loan.find({ borrowerId: borrower._id, status: { $in: ['ACTIVE', 'OVERDUE'] } });
        const currentExposure = borrowerActiveLoans.reduce((sum, l) => sum + l.remainingAmount, 0);
        if (currentExposure + terms.totalPayable > limit) {
            return res.status(400).json({
                success: false,
                message: `Counter-offer exceeds borrower's total credit limit of ₹${limit}.`
            });
        }

        loan.principalAmount = terms.principal;
        loan.interestRate = terms.rate;
        loan.durationUnit = terms.unit;
        loan.durationValue = terms.termCount;
        loan.durationMonths = terms.monthsEquivalent;
        loan.totalPayableAmount = terms.totalPayable;
        loan.emiAmount = terms.emiAmount;
        loan.remainingInstallments = terms.installmentCount;
        loan.remainingAmount = terms.totalPayable;
        loan.deductionDayOfMonth = terms.dueDay;
        loan.nextDueDate = terms.nextDueDate;
        loan.proposedBy = currentUser._id;
        loan.borrowerAgreed = isBorrower; // true if borrower proposed these counter terms; false if lender proposed
        loan.negotiationRound = (loan.negotiationRound || 0) + 1;
        if (negotiationNote !== undefined) loan.negotiationNote = String(negotiationNote).trim();
        await loan.save();

        const noteText = loan.negotiationNote ? ` Note: "${loan.negotiationNote}".` : '';
        await Notification.create({
            userId: otherUser._id,
            title: "💬 Counter-Offer Received",
            message: `${currentUser.name} (@${currentUser.username}) proposed updated terms: ₹${terms.principal} at ${terms.rate}% interest for ${terms.unitLabel} (Installment: ₹${terms.emiAmount}).${noteText} Open Loans & EMI to agree, counter-offer, or decline.`,
            type: "LOAN_REQUEST"
        });

        res.json({ success: true, message: `Counter-offer sent to @${otherUser.username}!`, loan });
    } catch (err) {
        console.error("Loan negotiate error:", err);
        res.status(500).json({ success: false, message: "Could not send counter-offer due to server error." });
    }
});

// Accept & Disburse Loan (Atomic Transfer with pinLimiter)
router.post('/accept/:id', authMiddleware, pinLimiter, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { pin } = req.body;
        
        if (!pin) {
            return res.status(400).json({ success: false, message: "Security PIN is required to authorize loan disbursement." });
        }

        const loan = await Loan.findById(req.params.id);
        if (!loan) return res.status(404).json({ success: false, message: 'Loan proposal not found' });
        if (loan.status !== 'PENDING') return res.status(400).json({ success: false, message: 'Loan proposal has already been processed' });

        if (loan.lenderId.toString() !== userId && loan.borrowerId.toString() !== userId) {
            return res.status(403).json({ success: false, message: "Forbidden: You are not authorized to accept or disburse this loan." });
        }

        // Strict Counterparty Rule: Whoever proposed/requested the loan CANNOT self-approve it.
        // If borrower asked to borrow, ONLY the lender can approve & disburse using the lender's own PIN.
        // If lender offered a loan, ONLY the borrower can accept using the borrower's own PIN.
        if (loan.proposedBy) {
            if (loan.proposedBy.toString() === userId) {
                return res.status(403).json({
                    success: false,
                    message: "You cannot approve your own loan proposal. The other user must review and authorize it with their own 4-digit PIN."
                });
            }
        } else if (loan.lenderId.toString() !== userId) {
            // Safe fallback for legacy pending rows created before proposedBy existed: require lender approval
            return res.status(403).json({
                success: false,
                message: "Only the lender can authorize disbursement for this pending loan."
            });
        }

        const currentUser = await User.findById(userId);
        let isMatch = false;
        if (currentUser.upiPin && currentUser.upiPin.startsWith("$2b$")) {
            isMatch = await bcrypt.compare(pin, currentUser.upiPin);
        } else {
            isMatch = (currentUser.upiPin === pin);
        }
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Incorrect security PIN entered. Operation aborted.' });
        }

        const lender = await User.findById(loan.lenderId);
        const borrower = await User.findById(loan.borrowerId);

        if ((lender.walletMode || 'DEMO') !== (borrower.walletMode || 'DEMO') || (loan.mode || 'DEMO') !== (lender.walletMode || 'DEMO')) {
            return res.status(400).json({
                success: false,
                message: 'Cannot process this loan because wallet modes (Demo vs Real Money) no longer match.'
            });
        }

        // Two-step final approval:
        // 1) If the Borrower is responding to a Lender offer/counter-offer (caller is borrowerId),
        //    record borrowerAgreed = true and hand the final turn back to the Lender so the Lender
        //    is notified and can Approve & Send (with Lender PIN) or Decline.
        if (loan.borrowerId.toString() === userId) {
            loan.borrowerAgreed = true;
            loan.proposedBy = loan.borrowerId;
            await loan.save();

            const unit = loan.durationUnit || 'MONTHS';
            const termVal = loan.durationValue || loan.durationMonths || 1;
            const termStr = unit === 'DAYS' ? `${termVal} day(s)` : unit === 'WEEKS' ? `${termVal} week(s)` : `${termVal} month(s)`;

            await Notification.create({
                userId: loan.lenderId,
                title: "✅ Borrower Agreed to Loan Terms",
                message: `${borrower.name} (@${borrower.username}) agreed to ₹${loan.principalAmount} at ${loan.interestRate}% interest over ${termStr}. Open Loans & EMI to Approve & Send funds with your PIN or Decline.`,
                type: "LOAN_REQUEST"
            });

            return res.json({
                success: true,
                stage: 'BORROWER_AGREED',
                message: `You agreed to the terms! @${lender.username} has been notified to give final PIN approval & transfer ₹${loan.principalAmount}.`,
                loan
            });
        }

        // 2) Only the Lender can finalize and disburse funds, and only once the Borrower has agreed.
        if (loan.lenderId.toString() !== userId || (!loan.borrowerAgreed && loan.proposedBy && loan.proposedBy.toString() === userId)) {
            return res.status(403).json({ success: false, message: "Waiting for borrower to agree to your latest terms before funds can be disbursed." });
        }

        // Trust System: Re-evaluate credit limit at time of acceptance
        const limit = getCreditLimit(borrower.trustScore || 50);
        const borrowerActiveLoans = await Loan.find({ borrowerId: borrower._id, status: { $in: ['ACTIVE', 'OVERDUE'] } });
        const currentExposure = borrowerActiveLoans.reduce((sum, l) => sum + l.remainingAmount, 0);

        if (currentExposure + loan.totalPayableAmount > limit) {
            return res.status(400).json({ success: false, message: `Loan acceptance failed: this exceeds the borrower's total credit limit of ₹${limit}. Current active exposure: ₹${currentExposure}.` });
        }

        if (lender.bankbalance < loan.principalAmount) {
            return res.status(400).json({ success: false, message: `Lender (${lender.name}) has insufficient funds in wallet to disburse this loan.` });
        }

        const refId = `LOAN-${Date.now()}-${Math.floor(Math.random()*1000)}`;

        let activatedLoan;
        try {
            activatedLoan = await runInTransaction(async (session) => {
                // Compare-and-swap on the state machine field itself: only one
                // concurrent /accept call can flip PENDING -> ACTIVE. A second
                // simultaneous request (e.g. an accidental double-click) sees
                // matchedCount 0 here and aborts cleanly instead of disbursing twice.
                const claimedLoan = await Loan.findOneAndUpdate(
                    { _id: loan._id, status: 'PENDING' },
                    { $set: { status: 'ACTIVE' } },
                    { new: true, session }
                );
                if (!claimedLoan) {
                    throw new StateConflictError('Loan proposal has already been processed');
                }

                const updatedLender = await User.findOneAndUpdate(
                    { _id: loan.lenderId, bankbalance: { $gte: loan.principalAmount } },
                    { $inc: { bankbalance: -loan.principalAmount } },
                    { new: true, session }
                );
                if (!updatedLender) {
                    throw new InsufficientFundsError('Lender funds insufficient at exact disbursement execution time.');
                }

                const updatedBorrower = await User.findByIdAndUpdate(
                    loan.borrowerId,
                    { $inc: { bankbalance: loan.principalAmount } },
                    { new: true, session }
                );

                await Transaction.create([{
                    senderId: lender._id,
                    senderName: lender.name || lender.username,
                    senderUpiId: lender.username,
                    receiverId: borrower._id,
                    receiverName: borrower.name || borrower.username,
                    receiverUpiId: borrower.username,
                    amount: loan.principalAmount,
                    type: 'LOAN_DISBURSEMENT',
                    category: 'Loan Disbursement',
                    description: `Principal disbursement for Loan #${loan._id.toString().slice(-6)}`,
                    status: 'SUCCESS',
                    mode: loan.mode || lender.walletMode || 'DEMO',
                    senderBalanceBefore: Number((updatedLender.bankbalance + loan.principalAmount).toFixed(2)),
                    senderBalanceAfter: updatedLender.bankbalance,
                    receiverBalanceBefore: Number((updatedBorrower.bankbalance - loan.principalAmount).toFixed(2)),
                    receiverBalanceAfter: updatedBorrower.bankbalance,
                    referenceId: refId
                }], { session });

                const termType = loan.durationUnit === 'DAYS'
                    ? `one-time settlement due in ${loan.durationValue || 1} day(s)`
                    : loan.durationUnit === 'WEEKS'
                    ? `weekly automated EMI of ₹${loan.emiAmount}`
                    : `monthly automated EMI of ₹${loan.emiAmount} on day ${loan.deductionDayOfMonth}`;

                await Notification.create([
                    {
                        userId: borrower._id,
                        title: "💰 Loan Disbursed Successfully!",
                        message: `₹${loan.principalAmount} has been credited to your ShivamPay account from ${lender.name} (${loan.interestRate}% interest, ${termType}).`,
                        type: "LOAN_DISBURSEMENT"
                    },
                    {
                        userId: lender._id,
                        title: "🤝 Loan Activated",
                        message: `You disbursed ₹${loan.principalAmount} to ${borrower.name} at ${loan.interestRate}% interest (${termType}).`,
                        type: "LOAN_DISBURSEMENT"
                    }
                ], { session, ordered: true });

                return claimedLoan;
            });
        } catch (err) {
            if (err instanceof StateConflictError) {
                return res.status(400).json({ success: false, message: err.message });
            }
            if (err instanceof InsufficientFundsError) {
                return res.status(400).json({ success: false, message: err.message });
            }
            throw err;
        }

        // Side effects with no place in a DB transaction (external SMTP call)
        // happen only after the transaction has committed, so we never email a
        // promissory note for a disbursement that got rolled back.
        sendPromissoryNoteEmail(lender, borrower, activatedLoan).catch(err => console.error('Background note email failed:', err));

        res.json({ success: true, stage: 'DISBURSED', message: 'Loan activated and funds disbursed atomically!', loan: activatedLoan });
    } catch (err) {
        console.error("Loan accept error:", err);
        res.status(500).json({ success: false, message: "Loan processing failed due to internal server error." });
    }
});

// Reject or Cancel Pending Loan Proposal
router.post('/reject/:id', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        const loan = await Loan.findById(req.params.id);
        if (!loan) return res.status(404).json({ success: false, message: 'Loan not found' });

        if (loan.lenderId.toString() !== userId && loan.borrowerId.toString() !== userId) {
            return res.status(403).json({ success: false, message: "Forbidden: You are not authorized to update this loan proposal." });
        }
        if (loan.status !== 'PENDING') {
            return res.status(400).json({ success: false, message: 'Only pending loan proposals can be declined or cancelled.' });
        }

        const isCancelling = loan.proposedBy && loan.proposedBy.toString() === userId;
        const otherUserId = loan.lenderId.toString() === userId ? loan.borrowerId : loan.lenderId;

        loan.status = 'REJECTED';
        await loan.save();

        await Notification.create({
            userId: otherUserId,
            title: isCancelling ? "🚫 Loan Proposal Cancelled" : "❌ Loan Proposal Declined",
            message: isCancelling
                ? `A pending loan proposal for ₹${loan.principalAmount} was cancelled by the sender.`
                : `Your loan proposal for ₹${loan.principalAmount} was declined.`,
            type: "LOAN_REQUEST"
        });

        res.json({ success: true, message: isCancelling ? 'Loan proposal cancelled' : 'Loan proposal declined' });
    } catch (err) {
        console.error("Loan reject error:", err);
        res.status(500).json({ success: false, message: "Could not update loan proposal at this time." });
    }
});

// FORECLOSURE / FULL PREPAYMENT (Atomic Settlement with pinLimiter)
router.post('/foreclose/:id', authMiddleware, pinLimiter, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { pin } = req.body;

        if (!pin) {
            return res.status(400).json({ success: false, message: "Security PIN is strictly required to confirm loan foreclosure." });
        }

        const loan = await Loan.findById(req.params.id);
        if (!loan || !['ACTIVE', 'OVERDUE'].includes(loan.status)) {
            return res.status(400).json({ success: false, message: 'Loan cannot be foreclosed at this status.' });
        }

        if (loan.borrowerId.toString() !== userId) {
            return res.status(403).json({ success: false, message: 'Forbidden: Only the borrower can initiate full foreclosure.' });
        }

        const borrower = await User.findById(loan.borrowerId);
        const lender = await User.findById(loan.lenderId);

        let isMatch = false;
        if (borrower.upiPin && borrower.upiPin.startsWith("$2b$")) {
            isMatch = await bcrypt.compare(pin, borrower.upiPin);
        } else {
            isMatch = (borrower.upiPin === pin);
        }
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid security PIN. Foreclosure confirmation aborted.' });
        }

        const foreclosureAmount = Number(loan.remainingAmount);

        if (borrower.bankbalance < foreclosureAmount) {
            return res.status(400).json({
                success: false,
                message: `Insufficient balance to foreclose loan. You need ₹${foreclosureAmount.toFixed(2)} but currently have ₹${borrower.bankbalance.toFixed(2)}.`
            });
        }

        const refId = `FORECLOSE-${Date.now()}-${Math.floor(Math.random()*1000)}`;

        let foreclosedLoan;
        try {
            foreclosedLoan = await runInTransaction(async (session) => {
                // CAS guard: only a loan still in ACTIVE/OVERDUE can be claimed for
                // foreclosure, closing the race between a double-submitted
                // foreclosure request and a same-day EMI cron tick on the same loan.
                const claimedLoan = await Loan.findOneAndUpdate(
                    { _id: loan._id, status: { $in: ['ACTIVE', 'OVERDUE'] } },
                    { $set: { status: 'FORECLOSED', remainingAmount: 0, remainingInstallments: 0 } },
                    { new: true, session }
                );
                if (!claimedLoan) {
                    throw new StateConflictError('Loan cannot be foreclosed at this status.');
                }

                const updatedBorrower = await User.findOneAndUpdate(
                    { _id: loan.borrowerId, bankbalance: { $gte: foreclosureAmount } },
                    { $inc: { bankbalance: -foreclosureAmount } },
                    { new: true, session }
                );
                if (!updatedBorrower) {
                    throw new InsufficientFundsError('Insufficient balance at exact foreclosure execution time.');
                }

                const updatedLender = await User.findByIdAndUpdate(
                    loan.lenderId,
                    { $inc: { bankbalance: foreclosureAmount } },
                    { new: true, session }
                );

                if (!loan.hadOverdue) {
                    // trustScore is clamped at 100, so this is a read-then-write
                    // (not a raw $inc) — still inside the same transaction/session,
                    // so it commits or rolls back together with everything else here.
                    const freshBorrower = await User.findById(borrower._id).session(session);
                    freshBorrower.trustScore = Math.min(100, (freshBorrower.trustScore || 50) + 5);
                    freshBorrower.completedLoansAsBorrower = (freshBorrower.completedLoansAsBorrower || 0) + 1;
                    await freshBorrower.save({ session });
                }

                await Transaction.create([{
                    senderId: borrower._id,
                    senderName: borrower.name || borrower.username,
                    senderUpiId: borrower.username,
                    receiverId: lender._id,
                    receiverName: lender.name || lender.username,
                    receiverUpiId: lender.username,
                    amount: foreclosureAmount,
                    type: 'LOAN_FORECLOSURE',
                    category: 'Foreclosure',
                    description: `Full prepayment and closure of Loan #${loan._id.toString().slice(-6)} (0 closure fees)`,
                    status: 'SUCCESS',
                    mode: loan.mode || borrower.walletMode || 'DEMO',
                    senderBalanceBefore: Number((updatedBorrower.bankbalance + foreclosureAmount).toFixed(2)),
                    senderBalanceAfter: updatedBorrower.bankbalance,
                    receiverBalanceBefore: Number((updatedLender.bankbalance - foreclosureAmount).toFixed(2)),
                    receiverBalanceAfter: updatedLender.bankbalance,
                    referenceId: refId
                }], { session });

                await Notification.create([
                    {
                        userId: borrower._id,
                        title: "🎉 Loan Foreclosed Successfully!",
                        message: `You paid the complete remaining balance of ₹${foreclosureAmount.toFixed(2)} for Loan #${loan._id.toString().slice(-6)}. All future EMIs are terminated.`,
                        type: "GENERAL"
                    },
                    {
                        userId: lender._id,
                        title: "💵 Loan Settled & Foreclosed",
                        message: `${borrower.name} has settled and foreclosed their loan completely by paying ₹${foreclosureAmount.toFixed(2)}.`,
                        type: "GENERAL"
                    }
                ], { session, ordered: true });

                return claimedLoan;
            });
        } catch (err) {
            if (err instanceof StateConflictError) {
                return res.status(400).json({ success: false, message: err.message });
            }
            if (err instanceof InsufficientFundsError) {
                return res.status(400).json({ success: false, message: err.message });
            }
            throw err;
        }

        res.json({ success: true, message: 'Loan foreclosed successfully with zero additional fees!', loan: foreclosedLoan });
    } catch (err) {
        console.error("Foreclosure error:", err);
        res.status(500).json({ success: false, message: "Foreclosure transaction failed due to server error." });
    }
});

// DEMONSTRATION & TESTING ENDPOINT: Disabled in production (Item 7)
router.post('/trigger-cron', authMiddleware, async (req, res) => {
    try {
        if (process.env.NODE_ENV === 'production') {
            return res.status(403).json({ success: false, message: "Manual triggering of automated platform EMI scheduler is restricted in production environments." });
        }
        console.log("⚡ Manual Trigger of Auto EMI Deduction Engine requested in test environment.");
        const result = await runEmiDeductionEngine();
        res.json({ success: true, message: "Automated EMI Cron Engine executed successfully!", result });
    } catch (err) {
        console.error("Cron trigger error:", err);
        res.status(500).json({ success: false, message: "Cron execution simulation failed." });
    }
});

module.exports = router;
