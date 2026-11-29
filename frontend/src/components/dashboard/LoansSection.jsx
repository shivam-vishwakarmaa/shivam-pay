import React from "react";

export default function LoansSection({ loans, user, userId, open, handleReject, fmt, Icon, ic }) {
  return (
    <div style={{ maxWidth: 860, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div>
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", margin: "0 0 2px", letterSpacing: "-0.3px" }}>Smart EMI Credit &amp; Lending</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: "#64748b" }}>Flexible Days, Weeks &amp; Months P2P agreements with automated ledger deductions</p>
        </div>
        <button className="btn-razor" style={{ width: "auto", borderRadius: 9999, padding: "10px 20px", display: "inline-flex", alignItems: "center", gap: 8 }} onClick={() => open("loan")}>
          <Icon d={ic.plus} size={16} /> Propose New Loan
        </button>
      </div>

      {loans.length === 0 ? (
        <div className="card anim-card" style={{ textAlign: "center", padding: "60px 24px" }}>
          <div style={{ width: 54, height: 54, borderRadius: 14, background: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)", border: "1px solid #bfdbfe", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
            <Icon d={ic.loan} size={24} stroke="#1d4ed8" />
          </div>
          <h3 style={{ margin: "0 0 6px", color: "#0f172a", fontWeight: 700, fontSize: 16 }}>No active loan agreements</h3>
          <p style={{ color: "#64748b", fontSize: 13.5, margin: "0 0 20px", maxWidth: 420, marginLeft: "auto", marginRight: "auto" }}>
            Lend or borrow for days, weeks, or months with auto-recommended EMI calculations and ₹0 foreclosure penalty.
          </p>
          <button className="btn-razor" style={{ width: "auto", borderRadius: 9999, padding: "11px 24px" }} onClick={() => open("loan")}>Propose P2P Loan →</button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {loans.map((loan, idx) => {
            const isLender = userId && loan.lenderId
              ? String(loan.lenderId) === String(userId)
              : (loan.lenderName === user.name || loan.lenderName === user.username);
            const isMyTurn = loan.status === "PENDING" && (
              loan.proposedBy && userId
                ? String(loan.proposedBy) !== String(userId)
                : isLender
            );
            const pct = Math.min(100, Math.round(((loan.totalPayableAmount - loan.remainingAmount) / loan.totalPayableAmount) * 100));
            const unit = loan.durationUnit || "MONTHS";
            const termVal = loan.durationValue || loan.durationMonths || 1;
            const termLabel = `${termVal} ${unit === "DAYS" ? (termVal === 1 ? "Day" : "Days") : unit === "WEEKS" ? (termVal === 1 ? "Week" : "Weeks") : (termVal === 1 ? "Month" : "Months")}`;
            const emiTitle = unit === "DAYS" ? "Maturity Due" : unit === "WEEKS" ? "Weekly EMI" : "Monthly EMI";
            const interestAdded = Math.max(0, (loan.totalPayableAmount || 0) - (loan.principalAmount || 0));
            const sc = { 
              PENDING: {
                c: isMyTurn ? "#1d4ed8" : "#ab570a",
                b: isMyTurn ? "#dbeafe" : "#fff4e0",
                l: !isMyTurn
                  ? "⏳ Waiting for Partner"
                  : (isLender && loan.borrowerAgreed ? "✅ Borrower Agreed — Your PIN Needed" : "💬 Action Needed")
              }, 
              ACTIVE: { c: "#0761d1", b: "#d3e5ff", l: "🟢 Active Repayment" }, 
              OVERDUE: { c: "#c50000", b: "#f7d4d6", l: "⚠️ EMI Overdue" }, 
              COMPLETED: { c: "#047857", b: "#d1fae5", l: "✓ Fully Paid" }, 
              FORECLOSED: { c: "#047857", b: "#d1fae5", l: "✓ Early Settled" },
              REJECTED: { c: "#64748b", b: "#f1f5f9", l: "✕ Declined / Cancelled" }
            }[loan.status] || { c: "#4d4d4d", b: "#f5f5f5", l: loan.status };

            return (
              <div key={loan._id} className="card anim-card" style={{ padding: 22, animationDelay: `${idx * 55}ms` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                      <span className="badge" style={{ background: sc.b, color: sc.c, fontWeight: 700 }}>{sc.l}</span>
                      <span className="badge" style={{ background: "#eff6ff", color: "#1d4ed8", fontWeight: 700 }}>{termLabel}</span>
                      <span className="badge" style={{ background: "#f0fdf4", color: "#15803d", fontWeight: 700 }}>{loan.interestRate ?? 0}% Interest</span>
                      {loan.negotiationRound > 0 && (
                        <span className="badge" style={{ background: "#f5f3ff", color: "#6d28d9", fontWeight: 700 }}>
                          Negotiated ×{loan.negotiationRound}
                        </span>
                      )}
                      <span style={{ fontSize: 12.5, color: "#64748b", fontWeight: 500 }}>
                        {isLender ? `You are Lending to @${loan.borrowerName}` : `You Borrowed from @${loan.lenderName}`}
                      </span>
                    </div>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>{loan.remarks || "P2P Smart Loan Agreement"}</h3>
                    {loan.negotiationNote && (
                      <div style={{ marginTop: 6, fontSize: 12.5, color: "#475569", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "5px 10px", display: "inline-block" }}>
                        💬 Counter-offer note: &ldquo;{loan.negotiationNote}&rdquo;
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 11.5, color: "#64748b", fontWeight: 700, textTransform: "uppercase" }}>Total Payable</div>
                    <div style={{ fontSize: 22, fontWeight: 800, fontFamily: "'JetBrains Mono', monospace", color: "#0f172a" }}>{fmt(loan.totalPayableAmount)}</div>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: 16, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: "12px 16px" }}>
                  {[
                    ["Principal", fmt(loan.principalAmount)],
                    [`Interest (${loan.interestRate ?? 0}%)`, `+${fmt(interestAdded)}`],
                    [emiTitle, fmt(loan.emiAmount)],
                    ["Remaining Balance", fmt(loan.remainingAmount)],
                  ].map(([l, v]) => (
                    <div key={l}>
                      <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700, textTransform: "uppercase", marginBottom: 2 }}>{l}</div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", fontFamily: "'JetBrains Mono', monospace" }}>{v}</div>
                    </div>
                  ))}
                </div>

                {["ACTIVE","OVERDUE","COMPLETED","FORECLOSED"].includes(loan.status) && (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#64748b", marginBottom: 6 }}>
                      <span style={{ fontWeight: 600 }}>Repayment Progress</span>
                      <span style={{ fontWeight: 700, color: "#1d4ed8", fontFamily: "'JetBrains Mono', monospace" }}>{pct}% Repaid</span>
                    </div>
                    <div style={{ height: 7, background: "#e2e8f0", borderRadius: 9999, overflow: "hidden" }}>
                      <div className="progress-bar-fill" style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg, #2563eb 0%, #0ea5e9 100%)", borderRadius: 9999, transition: "width 0.6s ease" }} />
                    </div>
                  </div>
                )}

                <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap" }}>
                  {loan.status === "PENDING" && !isMyTurn && (
                    <>
                      <span className="badge badge-amber">
                        {isLender
                          ? `Counter/Offer sent — waiting for @${loan.borrowerName} to agree or counter`
                          : loan.borrowerAgreed
                            ? `Terms agreed — waiting for @${loan.lenderName}'s final PIN approval`
                            : `Request sent — waiting for @${loan.lenderName} to approve or counter`}
                      </span>
                      {handleReject && (
                        <button className="btn btn-sm btn-outline" style={{ borderColor: "#cbd5e1", color: "#64748b", fontWeight: 600 }} onClick={() => handleReject(loan._id)}>
                          Cancel
                        </button>
                      )}
                    </>
                  )}
                  {loan.status === "PENDING" && isMyTurn && (
                    <>
                      {handleReject && (
                        <button className="btn btn-sm btn-outline" style={{ borderColor: "#fecaca", color: "#dc2626", fontWeight: 600 }} onClick={() => handleReject(loan._id)}>
                          Decline
                        </button>
                      )}
                      <button className="btn btn-sm btn-outline" style={{ borderColor: "#93c5fd", color: "#1d4ed8", fontWeight: 700, background: "#eff6ff" }} onClick={() => open("negotiate", loan)}>
                        ✎ Counter-Offer (Duration / %)
                      </button>
                      <button className="btn-razor" style={{ width: "auto", borderRadius: 9999, padding: "8px 18px", fontSize: 13 }} onClick={() => open("accept", loan)}>
                        {isLender
                          ? `Approve & Send ${fmt(loan.principalAmount)} (Your PIN) →`
                          : `Agree to Terms →`}
                      </button>
                    </>
                  )}
                  {["ACTIVE","OVERDUE"].includes(loan.status) && !isLender && (
                    <button className="btn btn-sm btn-outline" style={{ borderColor: "#2563eb", color: "#1d4ed8", fontWeight: 700 }} onClick={() => open("foreclose", loan)}>
                      Foreclose &amp; Pay Full ({fmt(loan.remainingAmount)}) — ₹0 Fee
                    </button>
                  )}
                  {["COMPLETED","FORECLOSED"].includes(loan.status) && <span className="badge badge-gray">Closed &amp; Settled</span>}
                  {loan.status === "REJECTED" && <span className="badge badge-gray">Closed Without Disbursement</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
