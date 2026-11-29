import React, { useState, useEffect } from "react";
import axios from "axios";
import { API } from "../../config/api";
function LoanTermsEditor({ form, setForm, calc, fmt, roleMode }) {
  const unit = form.durationUnit || "MONTHS";
  const presets = unit === "DAYS" ? [3, 7, 14, 21, 30] : unit === "WEEKS" ? [1, 2, 4, 8, 12] : [1, 3, 6, 12, 24];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <label className="label">Principal Amount (₹)</label>
        <input className="input" type="number" min="1" required placeholder="5000" style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, fontSize: 18 }} value={form.principalAmount} onChange={e => setForm({ ...form, principalAmount: e.target.value })} />
      </div>

      {/* Flexible Loan Duration Unit: Days / Weeks / Months */}
      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 14, padding: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 8, flexWrap: "wrap" }}>
          <label className="label" style={{ margin: 0 }}>Loan Tenure</label>
          <div style={{ display: "flex", gap: 4, background: "#e2e8f0", padding: 3, borderRadius: 9999 }}>
            {[
              { u: "DAYS", lbl: "Days", defVal: "7", defRate: roleMode === "BORROWER" ? "0" : "1.5" },
              { u: "WEEKS", lbl: "Weeks", defVal: "4", defRate: roleMode === "BORROWER" ? "0" : "3.5" },
              { u: "MONTHS", lbl: "Months", defVal: "6", defRate: roleMode === "BORROWER" ? "0" : "5" },
            ].map(opt => {
              const active = unit === opt.u;
              return (
                <button
                  key={opt.u}
                  type="button"
                  onClick={() => setForm({ ...form, durationUnit: opt.u, durationValue: opt.defVal, durationMonths: opt.u === "MONTHS" ? opt.defVal : String(Math.max(1, Math.round(Number(opt.defVal) / (opt.u === "DAYS" ? 30 : 4.33)))), interestRate: roleMode === "NEGOTIATE" ? form.interestRate : opt.defRate })}
                  style={{ padding: "5px 12px", borderRadius: 9999, border: "none", fontSize: 12, fontWeight: 700, cursor: "pointer", background: active ? "#1d4ed8" : "transparent", color: active ? "#ffffff" : "#475569", transition: "all 0.15s" }}
                >
                  {opt.lbl}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {presets.map(v => {
            const active = Number(form.durationValue || form.durationMonths) === v;
            const autoRate = unit === "DAYS" ? (v <= 7 ? 1.5 : v <= 15 ? 2.5 : 4) : unit === "WEEKS" ? (v <= 2 ? 2 : v <= 6 ? 3.5 : 5) : (v <= 3 ? 3 : v <= 6 ? 5 : 8);
            return (
              <button
                key={v}
                type="button"
                onClick={() => setForm({ ...form, durationValue: String(v), durationMonths: unit === "MONTHS" ? String(v) : form.durationMonths, ...(roleMode === "LENDER" ? { interestRate: String(autoRate) } : {}) })}
                style={{ padding: "4px 10px", borderRadius: 9999, border: `1px solid ${active ? "#2563eb" : "#cbd5e1"}`, background: active ? "#eff6ff" : "#ffffff", color: active ? "#1d4ed8" : "#475569", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
              >
                {v} {unit === "DAYS" ? (v === 1 ? "Day" : "Days") : unit === "WEEKS" ? (v === 1 ? "Wk" : "Wks") : (v === 1 ? "Mo" : "Mos")}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <input
            className="calc-range"
            type="range"
            min="1"
            max={unit === "DAYS" ? 90 : unit === "WEEKS" ? 52 : 60}
            value={form.durationValue || form.durationMonths || 1}
            onChange={e => setForm({ ...form, durationValue: e.target.value, durationMonths: unit === "MONTHS" ? e.target.value : form.durationMonths })}
          />
          <input
            className="input"
            type="number"
            min="1"
            max={unit === "DAYS" ? 365 : unit === "WEEKS" ? 104 : 60}
            required
            style={{ width: 76, textAlign: "center", fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, padding: "7px 8px" }}
            value={form.durationValue || form.durationMonths}
            onChange={e => setForm({ ...form, durationValue: e.target.value, durationMonths: unit === "MONTHS" ? e.target.value : form.durationMonths })}
          />
        </div>
      </div>

      {/* Smart Interest Rate Slider + Live Auto-EMI Recommendation */}
      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 14, padding: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, gap: 8, flexWrap: "wrap" }}>
          <label className="label" style={{ margin: 0 }}>
            {roleMode === "BORROWER" ? "Optional Interest You Offer (%)" : "Interest Rate (%)"}
          </label>
          <button
            type="button"
            onClick={() => setForm({ ...form, interestRate: String(roleMode === "BORROWER" ? 0 : calc.recommendedRate) })}
            style={{ background: "#dbeafe", color: "#1e40af", border: "none", borderRadius: 9999, padding: "3px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
          >
            {roleMode === "BORROWER" ? "✨ Set 0% Interest-Free" : `✨ Use Recommended (${calc.recommendedRate}%)`}
          </button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <input
            className="calc-range"
            type="range"
            min="0"
            max="25"
            step="0.5"
            value={form.interestRate}
            onChange={e => setForm({ ...form, interestRate: e.target.value })}
          />
          <input
            className="input"
            type="number"
            step="0.1"
            min="0"
            max="100"
            required
            style={{ width: 76, textAlign: "center", fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, padding: "7px 8px" }}
            value={form.interestRate}
            onChange={e => setForm({ ...form, interestRate: e.target.value })}
          />
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {(roleMode === "BORROWER" ? [0, 1, 2, 5] : [0, 2, 5, 10]).map(r => (
            <button
              key={r}
              type="button"
              onClick={() => setForm({ ...form, interestRate: String(r) })}
              style={{ padding: "3px 9px", borderRadius: 9999, border: `1px solid ${Number(form.interestRate) === r ? "#2563eb" : "#cbd5e1"}`, background: Number(form.interestRate) === r ? "#eff6ff" : "#ffffff", color: Number(form.interestRate) === r ? "#1d4ed8" : "#475569", fontSize: 11, fontWeight: 600, cursor: "pointer" }}
            >
              {r === 0 ? "0% Interest-Free" : `${r}%`}
            </button>
          ))}
        </div>
      </div>

      {unit === "MONTHS" ? (
        <div>
          <label className="label">Monthly Auto-Debit Day</label>
          <select className="input" value={form.deductionDayOfMonth} onChange={e => setForm({ ...form, deductionDayOfMonth: e.target.value })}>
            {[1,5,10,15,20,25,28].map(d => <option key={d} value={d}>{d}th of every month</option>)}
          </select>
        </div>
      ) : (
        <div style={{ fontSize: 12, color: "#475569", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10, padding: "8px 12px", fontWeight: 500 }}>
          {unit === "DAYS"
            ? `⚡ Full maturity settlement auto-scheduled ${calc.termVal} day(s) after approval.`
            : `⚡ Weekly EMI installments auto-deducted every 7 days for ${calc.termVal} week(s).`}
        </div>
      )}

      {Number(form.principalAmount) > 0 && (
        <div style={{ background: "linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)", border: "1px solid #bfdbfe", borderRadius: 14, padding: "14px 16px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {[
            ["Total Payable", fmt(calc.total)],
            [calc.unit === "DAYS" ? "Single Due Settlement" : calc.unit === "WEEKS" ? "Weekly EMI" : "Monthly EMI", fmt(calc.emi)],
            [`Interest (${calc.rate ?? 0}%)`, `+${fmt(calc.interestAmount)}`],
            [calc.unit !== "MONTHS" ? "Equiv. Monthly EMI Pace" : "Repayment Schedule", calc.unit !== "MONTHS" ? `${fmt(calc.monthlyEquivalent)}/mo` : `${calc.termVal} monthly EMIs`],
          ].map(([l, v]) => (
            <div key={l}>
              <div style={{ fontSize: 10.5, color: "#1e40af", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.03em" }}>{l}</div>
              <div style={{ fontSize: 15.5, fontWeight: 800, color: "#0f172a", fontFamily: "'JetBrains Mono', monospace", marginTop: 2 }}>{v}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DashboardModals({
  modal, modalData, close, rzpCfg, user, userId, topupAmt, setTopup,
  handleTopup, handleDemoTopup, handleLoan, handleAccept, handleForeclose, handleNegotiate,
  loanForm, setLoan, loanCalc, negotiateForm, setNegotiate, negotiateCalc,
  pinInput, setPin, txnState, StatusBar, fmt, Icon, ic
}) {
  const [trustProfile, setTrustProfile] = useState(null);
  const [loadingTrust, setLoadingTrust] = useState(false);
  const [topupTab, setTopupTab] = useState("DEMO");

  useEffect(() => {
    if (modal === "topup") {
      setTopupTab(user?.walletMode === "REAL" ? "REAL" : "DEMO");
    }
  }, [modal, user?.walletMode]);

  useEffect(() => {
    if (modal !== "loan" || !loanForm?.partnerUsername) {
      setTrustProfile(null);
      return;
    }
    const timer = setTimeout(() => {
      setLoadingTrust(true);
      axios.get(`${API}/users/${loanForm.partnerUsername}/trust-summary`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      })
      .then(res => setTrustProfile(res.data))
      .catch(() => setTrustProfile(null))
      .finally(() => setLoadingTrust(false));
    }, 600);
    return () => clearTimeout(timer);
  }, [modal, loanForm?.partnerUsername]);

  return (
    <>
      {/* Add Money Modal */}
      {modal === "topup" && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="modal">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#0f172a", letterSpacing: "-0.3px" }}>Add Money to Wallet</h3>
              <button className="btn btn-ghost btn-sm" onClick={close} style={{ padding: 6, color: "#888888" }}><Icon d={ic.x} size={18} /></button>
            </div>

            {user?.walletMode !== "REAL" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, background: "#f1f5f9", border: "1px solid #e2e8f0", borderRadius: 12, padding: 5, marginBottom: 16 }}>
                <button
                  type="button"
                  onClick={() => setTopupTab("DEMO")}
                  style={{ padding: "8px 10px", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 12.5, background: topupTab === "DEMO" ? "#0f172a" : "transparent", color: topupTab === "DEMO" ? "#ffffff" : "#475569", transition: "all 0.15s" }}
                >
                  🧪 Fake Money (Test)
                </button>
                <button
                  type="button"
                  onClick={() => setTopupTab("REAL")}
                  style={{ padding: "8px 10px", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 12.5, background: topupTab === "REAL" ? "#1d4ed8" : "transparent", color: topupTab === "REAL" ? "#ffffff" : "#475569", transition: "all 0.15s" }}
                >
                  💳 Real Money (Razorpay)
                </button>
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {topupTab === "DEMO" && user?.walletMode !== "REAL" ? (
                <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 12, padding: "10px 14px", fontSize: 12.5, color: "#92400e", lineHeight: 1.5 }}>
                  <b>Sandbox Test Mode:</b> Add free fake money to test transfers, loans &amp; negotiation. Fake money can never affect any Real Money user&apos;s wallet.
                </div>
              ) : user?.walletMode !== "REAL" ? (
                <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 12, padding: "10px 14px", fontSize: 12.5, color: "#1e3a8a", lineHeight: 1.5 }}>
                  <b>Fresh Real-Money Upgrade:</b> Completing a Razorpay deposit will <b>reset your demo balance, fake loans &amp; test history to zero</b> and switch your account permanently to Real Money Mode.
                </div>
              ) : (
                <div style={{ background: "#ecfdf5", border: "1px solid #a7f3d0", borderRadius: 12, padding: "10px 14px", fontSize: 12.5, color: "#065f46", lineHeight: 1.5 }}>
                  <b>✓ Real Money Account Active:</b> Verified Razorpay deposits credit straight to your real ledger.
                </div>
              )}

              <div>
                <label className="label">Deposit Amount (₹)</label>
                <input className="input" type="number" min="1" placeholder="Enter amount"
                  autoFocus
                  style={{ fontSize: 24, fontWeight: 800, fontFamily: "'JetBrains Mono', monospace", padding: "12px 16px" }}
                  value={topupAmt} onChange={e => setTopup(e.target.value)} />
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginTop: 10 }}>
                  {[500, 1000, 2000, 5000].map(a => (
                    <button key={a} type="button" className="btn btn-outline btn-sm" style={{ padding: "8px 4px", fontSize: 13, fontWeight: 600, borderRadius: 10 }} onClick={() => setTopup(String(a))}>
                      ₹{a.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
              <StatusBar />

              {topupTab === "DEMO" && user?.walletMode !== "REAL" ? (
                <button className="btn btn-primary btn-lg" onClick={handleDemoTopup} disabled={txnState.s === "loading" || !topupAmt} style={{ width: "100%", borderRadius: 9999, marginTop: 2 }}>
                  {txnState.s === "loading" ? "Adding Fake Money..." : `Add ${topupAmt ? fmt(topupAmt) : "₹0"} Fake Money →`}
                </button>
              ) : !rzpCfg.isConfigured ? (
                <div className="alert alert-info" style={{ fontSize: 12.5 }}>
                  Razorpay keys are not configured yet on the backend. Use the <b>🧪 Fake Money (Test)</b> tab to test every feature right now!
                </div>
              ) : (
                <button className="btn-razor" onClick={handleTopup} disabled={txnState.s === "loading" || !topupAmt} style={{ width: "100%", borderRadius: 9999, padding: "12px 20px", fontSize: 14.5 }}>
                  {txnState.s === "loading" ? "Initializing Gateway..." : `Pay ${topupAmt ? fmt(topupAmt) : "₹0"} via Razorpay →`}
                </button>
              )}

              <p style={{ fontSize: 11.5, color: "#64748b", textAlign: "center", margin: 0 }}>
                {topupTab === "DEMO" && user?.walletMode !== "REAL"
                  ? "🧪 Sandbox rupees for feature testing only — zero real money charged."
                  : `🔒 Secured by Razorpay (${rzpCfg.isLiveKeys ? "Live Payments Active" : "Gateway Configured"}). Zero hidden fees.`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Loan proposal modal */}
      {modal === "loan" && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="modal" style={{ maxWidth: 500, maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#171717", letterSpacing: "-0.3px" }}>Propose P2P Smart Loan</h3>
              <button className="btn btn-ghost btn-sm" onClick={close} style={{ padding: 6, color: "#888888" }}><Icon d={ic.x} size={18} /></button>
            </div>
            <form onSubmit={handleLoan} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, background: "#f1f5f9", border: "1px solid #e2e8f0", borderRadius: 12, padding: 5 }}>
                {[
                  { id: "LENDER", label: "I want to Lend (Give)" },
                  { id: "BORROWER", label: "I want to Borrow (Ask)" },
                ].map(r => (
                  <button key={r.id} type="button" onClick={() => setLoan({ ...loanForm, role: r.id, interestRate: r.id === "BORROWER" ? "0" : String(loanCalc.recommendedRate || 5) })}
                    style={{ padding: "9px 10px", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 12.5, background: loanForm.role === r.id ? "#1d4ed8" : "transparent", color: loanForm.role === r.id ? "#ffffff" : "#475569", transition: "all 0.15s" }}>
                    {r.label}
                  </button>
                ))}
              </div>

              <div style={{ background: loanForm.role === "LENDER" ? "#eff6ff" : "#f0fdf4", border: `1px solid ${loanForm.role === "LENDER" ? "#bfdbfe" : "#bbf7d0"}`, borderRadius: 10, padding: "10px 12px", fontSize: 12, color: loanForm.role === "LENDER" ? "#1e3a8a" : "#166534", lineHeight: 1.5 }}>
                {loanForm.role === "LENDER"
                  ? "🤝 Lending Mode: You are offering money from your wallet. No money moves yet — the borrower must accept with their PIN first."
                  : "🙏 Borrowing Mode: You are requesting money from a friend. Your friend receives a notification and MUST approve with THEIR 4-digit PIN before any money transfers."}
              </div>

              <div>
                <label className="label">{loanForm.role === "LENDER" ? "Friend / Borrower's Username" : "Lender's Username (Who you're asking)"}</label>
                <input className="input" required placeholder="e.g. alex_kumar" value={loanForm.partnerUsername} onChange={e => setLoan({ ...loanForm, partnerUsername: e.target.value })} />
              </div>
              
              {loanForm.role === "LENDER" && loanForm.partnerUsername && (
                <div style={{ background: "#f8f9fa", border: "1px solid #ebebeb", borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#888888", marginBottom: 8, textTransform: "uppercase" }}>Borrower Trust Profile</div>
                  {loadingTrust ? (
                    <div style={{ fontSize: 13, color: "#667085" }}>Analyzing reputation...</div>
                  ) : trustProfile ? (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 11, color: "#888" }}>Trust Score</div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: trustProfile.trustScore >= 80 ? "#2b8a3e" : trustProfile.trustScore >= 50 ? "#e67700" : "#c50000" }}>{trustProfile.trustScore}/100</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "#888" }}>Completed</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#171717" }}>{trustProfile.completedLoansAsBorrower}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "#888" }}>Missed EMIs</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: trustProfile.missedEmiCount > 0 ? "#c50000" : "#171717" }}>{trustProfile.missedEmiCount}</div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: 13, color: "#c50000", fontWeight: 600 }}>User not found. Cannot proceed.</div>
                  )}
                </div>
              )}
              <LoanTermsEditor form={loanForm} setForm={setLoan} calc={loanCalc} fmt={fmt} roleMode={loanForm.role} />
              <div>
                <label className="label">Loan Title or Purpose (optional)</label>
                <input className="input" placeholder="e.g. Hostel fee / Emergency split" value={loanForm.remarks} onChange={e => setLoan({ ...loanForm, remarks: e.target.value })} />
              </div>
              <StatusBar />
              <button className="btn-razor" type="submit" disabled={txnState.s === "loading"} style={{ width: "100%", borderRadius: 9999, padding: "12px 20px", fontSize: 14.5, marginTop: 4 }}>
                {txnState.s === "loading" ? "Submitting Proposal..." : loanForm.role === "BORROWER" ? "Send Borrow Request →" : "Send Loan Offer →"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Negotiate / Counter-Offer Modal */}
      {modal === "negotiate" && modalData && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="modal" style={{ maxWidth: 500, maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#0f172a", letterSpacing: "-0.3px" }}>
                  Counter-Offer Terms (Round {(modalData.negotiationRound || 0) + 1})
                </h3>
                <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "#64748b" }}>
                  Adjust amount, duration, or interest rate. The other user will be notified to agree or respond.
                </p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={close} style={{ padding: 6, color: "#888888" }}><Icon d={ic.x} size={18} /></button>
            </div>
            <form onSubmit={handleNegotiate} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <LoanTermsEditor form={negotiateForm} setForm={setNegotiate} calc={negotiateCalc} fmt={fmt} roleMode="NEGOTIATE" />
              <div>
                <label className="label">Message / Reason for Changes (optional)</label>
                <input className="input" placeholder="e.g. Can do 3% interest over 14 days" value={negotiateForm.negotiationNote} onChange={e => setNegotiate({ ...negotiateForm, negotiationNote: e.target.value })} />
              </div>
              <StatusBar />
              <div style={{ display: "flex", gap: 10 }}>
                <button type="button" className="btn btn-outline" style={{ flex: 1, borderRadius: 9999 }} onClick={close}>Cancel</button>
                <button className="btn-razor" type="submit" disabled={txnState.s === "loading"} style={{ flex: 2, borderRadius: 9999, padding: "11px 18px" }}>
                  {txnState.s === "loading" ? "Sending Counter-Offer..." : "Send Counter-Offer →"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Accept / Approve Loan Modal */}
      {modal === "accept" && modalData && (() => {
        const isApprovingLender = userId ? String(modalData.lenderId) === String(userId) : false;
        return (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="modal">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#0f172a" }}>
                {isApprovingLender ? "Approve & Send Loan Funds" : "Review & Agree to Loan Terms"}
              </h3>
              <button className="btn btn-ghost btn-sm" onClick={close} style={{ padding: 6, color: "#888888" }}><Icon d={ic.x} size={18} /></button>
            </div>
            <div style={{ padding: "14px 16px", background: isApprovingLender ? "#fff7ed" : "#eff6ff", border: `1px solid ${isApprovingLender ? "#fed7aa" : "#bfdbfe"}`, borderRadius: 12, fontSize: 13.5, color: isApprovingLender ? "#9a3412" : "#1e3a8a", marginBottom: 18, lineHeight: 1.55 }}>
              {isApprovingLender ? (
                <>⚠️ <b>{fmt(modalData.principalAmount)}</b> will be deducted from <b>YOUR wallet</b> and transferred to <b>@{modalData.borrowerName}</b> at <b>{modalData.interestRate ?? 0}% interest</b> (Total repayable to you: <b>{fmt(modalData.totalPayableAmount)}</b>).</>
              ) : (
                <>⚡ Terms: Borrow <b>{fmt(modalData.principalAmount)}</b> from <b>@{modalData.lenderName}</b> at <b>{modalData.interestRate ?? 0}% interest</b>.{" "}
                {modalData.durationUnit === "DAYS"
                  ? <>Full settlement of <b>{fmt(modalData.totalPayableAmount)}</b> due in <b>{modalData.durationValue || 1} day(s)</b>.</>
                  : modalData.durationUnit === "WEEKS"
                    ? <>Weekly EMI of <b>{fmt(modalData.emiAmount)}</b> for <b>{modalData.durationValue} week(s)</b>.</>
                    : <>Monthly EMI of <b>{fmt(modalData.emiAmount)}</b> on day {modalData.deductionDayOfMonth} of each month.</>}{" "}
                After you agree with your PIN, <b>@{modalData.lenderName}</b> will be notified to give final PIN approval &amp; send funds.</>
              )}
            </div>
            <div>
              <label className="label">
                {isApprovingLender ? "Enter YOUR 4-Digit Security PIN to Send Funds" : "Enter YOUR 4-Digit Security PIN to Agree"}
              </label>
              <input className="input" type="password" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" readOnly onFocus={e => e.target.removeAttribute("readonly")} maxLength={4} placeholder="••••" autoFocus style={{ width: "100%", maxWidth: 160, textAlign: "center", fontSize: 22, fontFamily: "'JetBrains Mono', monospace", letterSpacing: 10, fontWeight: 700, margin: "0 auto", display: "block" }}
                value={pinInput} onChange={e => setPin(e.target.value.replace(/\D/g, ""))} />
            </div>
            <StatusBar />
            <div style={{ display: "flex", gap: 12, marginTop: 22 }}>
              <button type="button" className="btn btn-outline" style={{ flex: 1, borderRadius: 9999 }} onClick={close}>Cancel</button>
              <button type="button" className="btn-razor" style={{ flex: 2, borderRadius: 9999, padding: "10px 18px" }} onClick={handleAccept} disabled={txnState.s === "loading" || pinInput.length !== 4}>
                {txnState.s === "loading" ? "Processing..." : isApprovingLender ? `Send ${fmt(modalData.principalAmount)} →` : `Agree & Notify Lender →`}
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Foreclose */}
      {modal === "foreclose" && modalData && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="modal">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#171717" }}>Settle Loan Early</h3>
              <button className="btn btn-ghost btn-sm" onClick={close} style={{ padding: 6, color: "#888888" }}><Icon d={ic.x} size={18} /></button>
            </div>
            <div style={{ background: "#fafafa", border: "1px solid #ebebeb", borderRadius: 12, padding: "14px 18px", marginBottom: 18 }}>
              {[["Remaining Balance Due", fmt(modalData.remainingAmount)], ["Early Settle Penalty", "₹0.00 (Waived)"], ["Total Settle Payable", fmt(modalData.remainingAmount)]].map(([l, v], i) => (
                <div key={l} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: i < 2 ? "1px solid #ebebeb" : "none", fontWeight: i === 2 ? 800 : 500, color: i === 2 ? "#171717" : "#667085", fontSize: i === 2 ? 15 : 13.5 }}>
                  <span>{l}</span><span style={{ fontFamily: "'JetBrains Mono', monospace", color: i === 1 ? "#2b8a3e" : "inherit" }}>{v}</span>
                </div>
              ))}
            </div>
            <div>
              <label className="label">Enter Security PIN to Settle</label>
              <input className="input" type="password" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" readOnly onFocus={e => e.target.removeAttribute("readonly")} maxLength={4} placeholder="••••" autoFocus style={{ width: "100%", maxWidth: 160, textAlign: "center", fontSize: 22, fontFamily: "'JetBrains Mono', monospace", letterSpacing: 10, fontWeight: 700, margin: "0 auto", display: "block" }}
                value={pinInput} onChange={e => setPin(e.target.value.replace(/\D/g, ""))} />
            </div>
            <StatusBar />
            <div style={{ display: "flex", gap: 12, marginTop: 22 }}>
              <button type="button" className="btn btn-outline" style={{ flex: 1, borderRadius: 9999 }} onClick={close}>Cancel</button>
              <button type="button" className="btn btn-primary" style={{ flex: 2, borderRadius: 9999 }} onClick={handleForeclose} disabled={txnState.s === "loading" || pinInput.length !== 4}>
                {txnState.s === "loading" ? "Settling..." : "Confirm — ₹0 Fee →"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt */}
      {modal === "receipt" && modalData && (() => {
        const out = userId && modalData.senderId
          ? String(modalData.senderId) === String(userId)
          : (modalData.senderName === user?.name || modalData.senderName === user?.username);
        const balBefore = out ? modalData.senderBalanceBefore : modalData.receiverBalanceBefore;
        const balAfter = out ? modalData.senderBalanceAfter : modalData.receiverBalanceAfter;
        const hasBal = typeof balBefore === "number" && typeof balAfter === "number";
        const rows = [
          ["Reference ID", modalData.referenceId],
          ["Transaction Type", modalData.type],
          ["Sender Account", modalData.senderName || "Razorpay / Demo"],
          ["Receiver Account", modalData.receiverName],
          ...(hasBal ? [["Balance Before", fmt(balBefore)], ["Balance After", fmt(balAfter)]] : []),
          ["Date & Time", new Date(modalData.createdAt).toLocaleString("en-IN")],
          ["Transfer Note", modalData.description || "—"],
        ];
        return (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="modal" style={{ maxWidth: 420 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#171717" }}>Transaction Receipt</h3>
              <button className="btn btn-ghost btn-sm" onClick={close} style={{ padding: 6, color: "#888888" }}><Icon d={ic.x} size={18} /></button>
            </div>
            <div style={{ textAlign: "center", marginBottom: 20 }}>
              <div style={{ width: 48, height: 48, borderRadius: 14, background: modalData.status === "SUCCESS" ? "#ebfbee" : "#fff5f5", border: `1px solid ${modalData.status === "SUCCESS" ? "#b2f2bb" : "#ffc9c9"}`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 10px" }}>
                <Icon d={modalData.status === "SUCCESS" ? ic.check : ic.x} size={24} stroke={modalData.status === "SUCCESS" ? "#2b8a3e" : "#c50000"} sw="2.5" />
              </div>
              <div style={{ fontSize: 28, fontWeight: 900, fontFamily: "'JetBrains Mono', monospace", color: "#171717" }}>{fmt(modalData.amount)}</div>
              <span className={`badge badge-${modalData.status === "SUCCESS" ? "green" : "red"}`} style={{ marginTop: 6, fontWeight: 700 }}>{modalData.status}</span>
            </div>
            <div style={{ background: "#fafafa", border: "1px solid #ebebeb", borderRadius: 12, padding: "14px 18px", marginBottom: 20 }}>
              {rows.map(([l, v], i) => (
                <div key={l} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: i < rows.length - 1 ? "1px solid #ebebeb" : "none", fontSize: 13, gap: 12 }}>
                  <span style={{ color: "#888888", fontWeight: 600, flexShrink: 0 }}>{l}</span>
                  <span style={{ color: l === "Balance After" ? "#1d4ed8" : "#171717", fontWeight: l.includes("Balance") ? 700 : 600, textAlign: "right", wordBreak: "break-all", fontFamily: (l.includes("Reference") || l.includes("Balance")) ? "'JetBrains Mono', monospace" : "inherit" }}>{v}</span>
                </div>
              ))}
            </div>
            <button type="button" className="btn btn-outline" style={{ width: "100%", borderRadius: 9999, fontWeight: 600 }} onClick={close}>
              Done
            </button>
          </div>
        </div>
        );
      })()}
    </>
  );
}
