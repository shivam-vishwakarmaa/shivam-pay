const mongoose = require('mongoose');

/**
 * Thrown when a money-moving operation cannot proceed because the paying
 * account's balance is insufficient. Aborts the enclosing transaction
 * (nothing is written) and is translated to a 400 by the calling route.
 */
class InsufficientFundsError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InsufficientFundsError';
  }
}

/**
 * Thrown when a compare-and-swap guard on a state machine field (e.g.
 * Loan.status PENDING -> ACTIVE) fails because another request already
 * moved the document out of the expected state. Aborts the transaction.
 */
class StateConflictError extends Error {
  constructor(message) {
    super(message);
    this.name = 'StateConflictError';
  }
}

/**
 * Runs `work(session)` inside a MongoDB multi-document ACID transaction.
 *
 * All money movement in this app touches at least two documents (debit one
 * account, credit another, write a ledger row). A single findOneAndUpdate
 * is atomic only for the document it targets — if the process dies between
 * the debit and the credit, the debit is durable and the credit never
 * happens. Wrapping both writes in one transaction makes them all-or-
 * nothing: either every write commits, or none of them do.
 *
 * session.withTransaction() already implements the driver's documented
 * retry contract for TransientTransactionError / UnknownTransactionCommitResult
 * (write conflicts under contention, transient network blips) by re-running
 * `work` — so `work` must be a pure function of its reads plus whatever it
 * writes, safe to execute more than once with no side effects outside the
 * session (do not send emails or call third-party APIs inside it).
 */
async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(
      async () => {
        result = await work(session);
      },
      {
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
        readPreference: 'primary',
      }
    );
    return result;
  } finally {
    await session.endSession();
  }
}

const DUPLICATE_KEY_ERROR_CODE = 11000;

function isDuplicateKeyError(err) {
  return err && err.code === DUPLICATE_KEY_ERROR_CODE;
}

module.exports = {
  runInTransaction,
  InsufficientFundsError,
  StateConflictError,
  isDuplicateKeyError,
};
