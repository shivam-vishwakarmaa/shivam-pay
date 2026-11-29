const mongoose = require('mongoose');

const transactionSchema = mongoose.Schema({
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    senderName: String,
    senderUpiId: String,
    receiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    receiverName: String,
    receiverUpiId: String,
    amount: { type: Number, required: true },
    type: {
        type: String,
        // Must cover every value routes actually construct. TRANSFER (peer
        // wallet-to-wallet, transaction.routes.js) and WALLET_TOPUP (Razorpay
        // credit, razorpay.routes.js) were missing here, which meant Transaction
        // documents for the app's two most-used money-movement flows failed
        // Mongoose enum validation on every single call — this schema mismatch
        // predates the transaction-safety changes in this file and was only
        // caught by exercising the endpoints end-to-end.
        enum: ['UPI_SEND', 'UPI_RECEIVE', 'BILL_PAY', 'TRANSFER', 'WALLET_TOPUP', 'LOAN_DISBURSEMENT', 'EMI_DEDUCTION', 'LOAN_FORECLOSURE'],
        default: 'UPI_SEND'
    },
    category: { type: String, default: 'General' },
    description: String,
    status: { type: String, enum: ['SUCCESS', 'FAILED', 'PENDING'], default: 'SUCCESS' },
    mode: { type: String, enum: ['DEMO', 'REAL'], default: 'DEMO' },
    senderBalanceBefore: { type: Number },
    senderBalanceAfter: { type: Number },
    receiverBalanceBefore: { type: Number },
    receiverBalanceAfter: { type: Number },
    // Unique at the DB level (not just checked-then-inserted in app code) so that
    // two concurrent requests for the same gateway payment/EMI tick/client retry
    // can never both insert a ledger row — the second write fails with E11000
    // instead of racing past an application-level findOne() check.
    referenceId: { type: String, required: true, unique: true },
    // Client-supplied idempotency key for user-initiated transfers (e.g. a
    // double-tap or a retried request after a dropped connection). Sparse so
    // it doesn't apply to system-generated transactions (top-ups, EMIs) that
    // don't send one.
    idempotencyKey: { type: String, unique: true, sparse: true }
}, { timestamps: true });

module.exports = mongoose.model("Transaction", transactionSchema);
