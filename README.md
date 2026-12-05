# ShivamPay 💳

A P2P fintech platform built on the MERN stack: a Razorpay-funded wallet, instant wallet-to-wallet transfers, and an automated peer-to-peer lending engine with trust-score-based credit limits and scheduled EMI collection.

This README documents what the system actually does, how money movement is made safe under concurrency and failure, how to run it, and — honestly — what stands between this codebase and a real production launch.

---

## Contents

- [Architecture](#architecture)
- [Financial Consistency & Concurrency Safety](#financial-consistency--concurrency-safety)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [API Overview](#api-overview)
- [Production Deployment](#production-deployment)
- [Production Readiness — What's Done, What's Not](#production-readiness--whats-done-whats-not)
- [Regulatory Note (India)](#regulatory-note-india)

---

## Architecture

![ShivamPay Architecture Diagram](docs/architecture.png)

```
frontend/   React 19 + Vite SPA — prismatic auth, wallet dashboard, send money, loans/EMI, alerts & settings
backend/    Node.js + Express 5 API, MongoDB (Mongoose 9)
  src/routes/        auth, user, transaction, loan, notification, razorpay
  src/models/        User, Transaction, Loan, Notification
  src/middlewares/   JWT auth, tiered rate limiting
  src/cron/          scheduled automated EMI deduction engine (node-cron)
  src/utils/         transactionRunner (ACID transaction helper), credit limit engine, email service
```

Every balance a user holds lives in `User.bankbalance` inside MongoDB — there is no external ledger or bank account backing it. Test/sandbox funds enter via either Instant Sandbox Top-Ups (`POST /razorpay/demo-topup`) or verified Razorpay Test Checkout (`POST /razorpay/verify`); from there funds move atomically between users' `bankbalance` fields with full before/after balance snapshots.

---

## Financial Consistency & Concurrency Safety

This is the part of the system actually worth reading closely if you're evaluating the engineering, not just the feature list.

**The problem.** Every money movement here touches at least two documents — debit one user, credit another, write a ledger row. A single `findOneAndUpdate` is atomic only for the one document it targets. Two independent writes for one transfer means a crash between them can debit a sender and never credit the receiver, and two concurrent identical requests can both pass a balance check and both execute.

**The fix — three layered guarantees, not one:**

1. **MongoDB multi-document ACID transactions** (`backend/src/utils/transactionRunner.js`) wrap every money-moving code path — peer transfers, loan disbursement, foreclosure, Razorpay top-up credit, and each loan's nightly EMI tick — so the debit, the credit, and the ledger write commit together or not at all. Read-only validation (does the user exist, is the PIN correct, is the balance nominally sufficient) happens *before* the transaction opens, keeping the transaction body — and its lock window — minimal.

   Transactions require a replica set (MongoDB Atlas gives you one by default, even on the free tier). The local in-memory dev fallback was switched from a standalone `MongoMemoryServer` to a single-node `MongoMemoryReplSet` specifically so transactional code behaves identically in local dev and in production.

2. **Idempotency keys** close the gap transactions don't cover: a *retried* request. `POST /transaction/payment` accepts a client-generated `idempotencyKey`, enforced unique at the schema level (`Transaction.idempotencyKey`, unique + sparse index) — not just checked with a `findOne` before insert, which would itself be a race. If two requests carrying the same key race each other, only one insert can win; the loser's entire transaction (including its balance debit) rolls back automatically, and the route returns the winner's result instead of a generic error.

3. **Compare-and-swap on state machines** protects loan lifecycle transitions (`PENDING → ACTIVE`, `ACTIVE/OVERDUE → FORECLOSED`) from double-submission — e.g. an accidental double-click on "Accept Loan." The status filter and the status update happen in one atomic `findOneAndUpdate`, so only one of any number of concurrent requests can ever match the expected starting state.

**Verified, not just reasoned about.** These guarantees were validated by booting the server against a live replica set and firing genuinely concurrent HTTP requests at it:

| Test | Result |
|---|---|
| 5 concurrent identical transfers, same idempotency key | 1 committed, 4 returned the replayed result. Balances moved exactly once. |
| 4 concurrent "accept loan" requests on one `PENDING` loan | 1 disbursed, 3 cleanly rejected as already-processed. Principal moved exactly once. |

That same exercise also caught a real pre-existing bug: `Transaction.model.js`'s `type` enum never included `TRANSFER` or `WALLET_TOPUP` — the two values the peer-transfer and wallet-top-up routes actually write — meaning both of the app's core money-movement flows failed Mongoose validation on every call before this was found and fixed. It surfaced only because the endpoints were exercised end-to-end against real validation rules, not by reading the code.

---

## Features

**Wallet, Transfers & Live Audit Trail**
- **Dual Test Top-Up Options:** Instant Sandbox Test Top-Ups (`POST /razorpay/demo-topup`) plus Razorpay Test Mode Checkout (`rzp_test_...`) with server-side HMAC-SHA256 signature verification and Razorpay-API payment fetch — the client never dictates the credited amount.
- **Instant P2P Transfers:** Wallet-to-wallet transfers by username (`POST /transaction/payment`) protected by 4-digit PIN verification and schema-enforced idempotency keys.
- **Before/After Balance Snapshots:** Every ledger entry atomically records `senderBalanceBefore`, `senderBalanceAfter`, `receiverBalanceBefore`, and `receiverBalanceAfter`, displayed across Home Recent Activity, Transaction History, and downloadable-style Receipt modals.
- **Live Auto-Sync & Notification Popups:** Dashboard silently refreshes every 4 seconds (and on window/tab focus) with clickable toast alerts and a per-user toggle in Settings (plus quick **Mute**) to turn popups on or off.

**Flexible P2P Lending, Negotiation & Automated EMI**
- **Days / Weeks / Months Tenures:** Propose loans as Lender or Borrower over **Days** (single maturity settlement), **Weeks** (recurring 7-day EMI), or **Months** (configurable deduction day `1`–`28`), backed by a real-time interactive EMI & recommended-interest calculator.
- **Two-Way Counter-Offer Negotiation (`POST /loans/negotiate/:id`):** Before acceptance, either party can counter-offer revised principal, duration unit/value, or interest rate (`negotiationRound` + optional `negotiationNote`) until both sides agree.
- **Two-Step Counterparty PIN Authorization:** Borrowers can never self-approve their own loan requests. When a borrower agrees to an offer or counter-offer (`POST /loans/accept/:id`), the lender is notified (`borrowerAgreed: true`) and **only the lender's 4-digit Security PIN** authorizes final disbursement.
- **Trust & Credit Limits:** Trust-score-driven borrowing limits (₹1,000–₹25,000 tiers) re-evaluated at proposal, negotiation, and disbursement.
- **Scheduled EMI Cron & ₹0 Foreclosure:** Automated `node-cron` engine deducts due installments across Day/Week/Month schedules, updates trust scores, dispatches promissory notes & insufficient-balance email alerts, and supports ₹0-fee early foreclosure (`POST /loans/foreclose/:id`).

**Security & Experience**
- Bcrypt-hashed passwords and 4-digit security PINs (10 salt rounds), plus autofill-hardened PIN inputs (`autoComplete="one-time-code"`).
- **Wallet Screen Lock:** One-click privacy lock overlay (`ScreenLockModal`) requiring your 4-digit PIN (`POST /auth/verify-pin`) without signing out.
- Real Google OAuth 2.0 via server-side ID token verification and Email OTP password/PIN recovery.
- Tiered rate limiting: auth (50/15min), payments (100/15min), PIN attempts (15/15min lockout).
- Fail-fast startup: the process refuses to boot without `JWT_SECRET` and `MONGODB_URI`.
- Responsive frosted-glass mobile auth views and custom animated `PrismaticFlutedBg` canvas on `/`, `/login`, and `/register`.

---

## Tech Stack

- **Frontend:** React 19, Vite 7, React Router 7, Tailwind CSS v4, `@react-oauth/google`, Razorpay Checkout SDK, Axios, `lucide-react`, `canvas-confetti`
- **Backend:** Node.js, Express 5, MongoDB + Mongoose 9, `google-auth-library`, `bcrypt`, `express-rate-limit`, `node-cron`, `nodemailer`, `jsonwebtoken`, `razorpay`, `zod`

---

## Getting Started

### 1. Clone & install

```bash
git clone https://github.com/shivam-vishwakarmaa/shivam-pay.git
cd shivam-pay/backend && npm install
cd ../frontend && npm install
```

### 2. Configure environment

Copy `backend/.env.example` → `backend/.env` and `frontend/.env.example` → `frontend/.env`, then fill in real values (see [Environment Variables](#environment-variables) below).

### 3. Run

```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm run dev
```

Visit `http://localhost:5173`. If `MONGODB_URI` is unreachable and `NODE_ENV` isn't `production`, the backend automatically falls back to an in-memory MongoDB **single-node replica set** — so transactional code paths (transfers, loans, EMIs) work identically with zero database setup. Data does not persist across restarts in this mode.

---

## Environment Variables

**`backend/.env`**

| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | Yes | Process exits on boot if missing. Atlas free tier (M0) works and is a replica set out of the box. |
| `JWT_SECRET` | Yes | Process exits on boot if missing. |
| `GOOGLE_CLIENT_ID` | For Google Sign-In | |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | For Razorpay Checkout (`rzp_test_...`) | Without these, Razorpay checkout returns 503 while Instant Test Money (`/razorpay/demo-topup`) keeps working. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | For real email delivery | Without these, OTPs log to the server console and EMI/loan emails go to a disposable Ethereal test inbox — nothing reaches real users. |
| `PORT` | No | Defaults to 3000. |
| `NODE_ENV` | Recommended | Set to `production` on any real deployment — disables the in-memory DB fallback and the `/loans/trigger-cron` manual test endpoint. |

**`frontend/.env`**

| Variable | Required | Notes |
|---|---|---|
| `VITE_GOOGLE_CLIENT_ID` | For Google Sign-In | |
| `VITE_API_URL` | For deployed environments | Defaults to `http://localhost:3000/pytm` locally. |

---

## API Overview

All routes are mounted under `/pytm`.

| Area | Routes |
|---|---|
| Auth | `POST /register/enter`, `PUT /login/enter`, `POST /auth/google-login`, `POST /auth/verify-pin`, `GET /auth/verify-session`, OTP-based password/PIN reset, `POST /auth/change-pin` |
| Users | `GET /balance`, `GET /allusers`, `GET /users/:username/trust-summary` |
| Wallet | `GET /razorpay/config`, `POST /razorpay/demo-topup`, `POST /razorpay/create-order`, `POST /razorpay/verify` |
| Transfers | `POST /transaction/payment`, `GET /transaction/history` |
| Loans | `GET /loans/my-loans`, `POST /loans/propose`, `POST /loans/negotiate/:id`, `POST /loans/accept/:id`, `POST /loans/reject/:id`, `POST /loans/foreclose/:id` |
| Notifications | `GET/PUT` under `/notifications` |
| Ops | `GET /health` |

---

## Production Deployment

Free-tier deploy: **Vercel** (frontend, auto-detects Vite) + **Render/Railway** (backend, root dir `backend`, start command `node server.js`, bind `0.0.0.0` — already handled in `server.js`).

Before pointing this at real users, at minimum:

1. Set `NODE_ENV=production` on the backend host.
2. Provision a real MongoDB Atlas cluster (replica set — required for the transactional code paths described above).
3. Set `SMTP_*` so OTPs and loan/EMI emails actually reach users.
4. Lock CORS down from `origin: "*"` (`backend/server.js`) to your actual deployed frontend origin.
5. Move JWTs out of `localStorage` (currently used in the frontend) toward a shorter-lived token + refresh flow, or at least add server-side revocation — a 30-day non-revocable token stored in `localStorage` means any XSS is a full wallet takeover.
6. Add structured logging and error tracking (e.g. Sentry) — right now failures only go to `console.error`.

---

## Production Readiness — What's Done, What's Not

**Done**
- Atomic, transactional money movement with idempotency and CAS-guarded state transitions (see above).
- Signature-verified, server-truth payment confirmation (Razorpay amount is fetched from Razorpay's API, never trusted from the client).
- Rate limiting on auth, payment, and PIN endpoints.
- Fail-fast on missing secrets; sanitized error responses (no raw exception leakage to clients).

**Not yet done**
- No automated test suite (despite `mongodb-memory-server` sitting in `devDependencies`) — the concurrency guarantees above were verified manually against a live server; that verification isn't repeatable in CI yet.
- No structured logging / error tracking / metrics.
- CORS is wide open (`origin: "*"`).
- JWTs live in `localStorage` with no revocation.
- No KYC, no AML/transaction-monitoring — see the regulatory note below, this isn't optional for a real launch.
- EMI schedule uses flat simple interest divided evenly across installments, not a reducing-balance amortization — fine for a demo, not standard consumer-lending math.

---

## Regulatory Note (India)

This app's core model — a custodial wallet plus interest-bearing peer-to-peer lending — sits inside two of the most heavily regulated categories in Indian fintech:

- **Holding user balances in a wallet** is a Prepaid Payment Instrument (PPI) activity under RBI rules, requiring a PPI license (non-bank issuers need ₹5 crore net worth to apply, rising to ₹15 crore by year three).
- **P2P lending with interest** requires NBFC-P2P registration under the RBI (NBFC – Peer to Peer Lending Platform) Directions, 2025 — minimum ₹2 crore net owned funds, mandatory escrow accounts that clear within one business day (T+1), a ban on marketing loans as assured-return investments, and a ₹50 lakh aggregate lender exposure cap. Even licensed incumbents (LenDenClub, LiquiLoans, Faircent) have been fined under this regime.

As built, this cannot legally operate with real users' money beyond a closed circle of friends/testers. Anyone taking this toward an actual product should look at a non-custodial pivot first — track obligations (who-owes-whom, trust score, EMI reminders) while letting settlement happen bank-to-bank via UPI deep links, rather than warehousing balances or moving loan principal through an in-app ledger. That removes the licensing requirement entirely, at the cost of losing atomic, guaranteed settlement.

---

Made by [Shivam Vishwakarma](https://github.com/shivam-vishwakarmaa)
