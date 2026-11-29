import React from "react";

export default function WalletSummary({ user, userId, transactions, open, setTopup, setTab, fmt, Icon, ic }) {
  return (
    <div style={{ maxWidth: 860, margin: "0 auto" }}>
      {/* Balance & Add Money Banner */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginBottom: 24 }}>
        <div className="stat-card hero-balance-card anim-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, position: "relative", zIndex: 1 }}>
            <div className="stat-label" style={{ color: "#bfdbfe", fontSize: 11, margin: 0 }}>Available Ledger Balance</div>
            <span style={{
              fontSize: 10.5,
              fontWeight: 700,
              padding: "3px 9px",
              borderRadius: 9999,
              background: user.walletMode === "REAL" ? "rgba(16, 185, 129, 0.22)" : "rgba(251, 191, 36, 0.22)",
              color: user.walletMode === "REAL" ? "#6ee7b7" : "#fde68a",
              border: `1px solid ${user.walletMode === "REAL" ? "rgba(110, 231, 183, 0.4)" : "rgba(253, 230, 138, 0.4)"}`,
            }}>
              {user.walletMode === "REAL" ? "✓ Real Money Mode" : "🧪 Demo / Fake Money"}
            </span>
          </div>
          <div className="stat-value" style={{ color: "#ffffff", fontSize: 32, margin: "8px 0 6px", fontFamily: "'JetBrains Mono', monospace", position: "relative", zIndex: 1 }}>
            {fmt(user.bankbalance)}
          </div>
          <div style={{ fontSize: 12.5, color: "#cbd5e1", display: "flex", alignItems: "center", gap: 8, position: "relative", zIndex: 1 }}>
            <span>@{user.username}</span> • <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#6ee7b7", fontWeight: 600 }}><span className="pulse-dot" /> Active &amp; Secure</span>
          </div>
        </div>

        <div className="stat-card card-interactive anim-card" style={{ animationDelay: "60ms", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 8, background: "linear-gradient(135deg, #ffffff 0%, #f8faff 100%)", border: "1.5px dashed #93c5fd" }}
          onClick={() => { setTopup(""); open("topup"); }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)", border: "1px solid #bfdbfe", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon d={ic.plus} size={20} stroke="#1d4ed8" sw="2.5" />
          </div>
          <div style={{ fontSize: 14.5, fontWeight: 700, color: "#0f172a" }}>Add Money to Wallet</div>
          <div style={{ fontSize: 12, color: "#64748b", textAlign: "center" }}>
            {user.walletMode === "REAL" ? "Instant Top-up via Razorpay Gateway" : "Test with Fake Money or Upgrade to Real ₹"}
          </div>
        </div>
      </div>

      {/* Quick Action Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginBottom: 28 }}>
        <div className="card card-interactive anim-card" style={{ animationDelay: "120ms", padding: 18, display: "flex", alignItems: "center", gap: 16 }}
          onClick={() => setTab("SEND")}>
          <div style={{ width: 46, height: 46, borderRadius: 12, background: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)", border: "1px solid #bfdbfe", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Icon d={ic.send} size={20} stroke="#1d4ed8" />
          </div>
          <div>
            <div style={{ fontSize: 14.5, fontWeight: 700, color: "#0f172a" }}>Send Money →</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>Transfer directly to any peer instantly</div>
          </div>
        </div>

        <div className="card card-interactive anim-card" style={{ animationDelay: "180ms", padding: 18, display: "flex", alignItems: "center", gap: 16 }}
          onClick={() => open("loan")}>
          <div style={{ width: 46, height: 46, borderRadius: 12, background: "linear-gradient(135deg, #ecfeff 0%, #cffafe 100%)", border: "1px solid #a5f3fc", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Icon d={ic.loan} size={20} stroke="#0e7490" />
          </div>
          <div>
            <div style={{ fontSize: 14.5, fontWeight: 700, color: "#0f172a" }}>Smart EMI Credit →</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>Lend for days, weeks, or months with auto EMI</div>
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid #ebebeb", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#171717" }}>Recent Ledger Activity</h3>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#667085" }}>Real-time money transfers and loan disbursements</p>
          </div>
          <button className="btn btn-ghost btn-sm" style={{ border: "1px solid #ebebeb", borderRadius: 9999, fontSize: 12 }} onClick={() => setTab("HISTORY")}>View All →</button>
        </div>

        <div className="table-container">
          {transactions.length === 0 ? (
            <div style={{ padding: "48px 20px", textAlign: "center", color: "#888888", fontSize: 13.5 }}>
              No transactions yet. Top up your account or receive money to begin!
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Transaction Details</th>
                  <th>Date</th>
                  <th style={{ textAlign: "right" }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {transactions.slice(0, 6).map(t => {
                  const out = userId && t.senderId
                    ? String(t.senderId) === String(userId)
                    : (t.senderName === user.name || t.senderName === user.username);
                  const balBefore = out ? t.senderBalanceBefore : t.receiverBalanceBefore;
                  const balAfter = out ? t.senderBalanceAfter : t.receiverBalanceAfter;
                  const hasBalSnapshot = typeof balBefore === "number" && typeof balAfter === "number";

                  return (
                    <tr key={t._id} onClick={() => open("receipt", t)} style={{ cursor: "pointer" }}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <div style={{ width: 34, height: 34, borderRadius: 10, background: out ? "#fff5f5" : "#ebfbee", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            <Icon d={out ? ic.up : ic.down} size={15} stroke={out ? "#c50000" : "#2b8a3e"} sw="2.5" />
                          </div>
                          <div>
                            <div style={{ fontSize: 13.5, fontWeight: 600, color: "#171717" }}>{t.description || t.type}</div>
                            <div style={{ fontSize: 11.5, color: "#667085" }}>{out ? `Transferred to @${t.receiverName}` : `Received from @${t.senderName || "Razorpay"}`}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ fontSize: 12.5, color: "#667085" }}>{new Date(t.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ fontWeight: 700, fontFamily: "JetBrains Mono, monospace", fontSize: 14, color: out ? "#c50000" : "#2b8a3e" }}>
                          {out ? "-" : "+"}{fmt(t.amount)}
                        </div>
                        {hasBalSnapshot && (
                          <div style={{ fontSize: 11, color: "#64748b", fontFamily: "JetBrains Mono, monospace", marginTop: 2 }}>
                            {fmt(balBefore)} → <b style={{ color: "#0f172a" }}>{fmt(balAfter)}</b>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
