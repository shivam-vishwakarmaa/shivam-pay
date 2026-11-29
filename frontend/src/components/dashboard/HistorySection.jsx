import React from "react";

export default function HistorySection({ transactions, user, userId, open, fmt }) {
  return (
    <div style={{ maxWidth: 860, margin: "0 auto" }}>
      <div style={{ marginBottom: 18 }}>
        <h3 style={{ fontSize: 18, fontWeight: 700, color: "#171717", margin: "0 0 2px", letterSpacing: "-0.3px" }}>Complete Transaction History</h3>
        <p style={{ margin: 0, fontSize: 13.5, color: "#667085" }}>Audit log of all deposits, peer transfers, and loan EMI settlements</p>
      </div>

      <div className="card anim-card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid #ebebeb", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: "#171717" }}>All Ledger Records</span>
          <span className="badge badge-gray">{transactions.length} total entries</span>
        </div>

        <div className="table-container">
          {transactions.length === 0 ? (
            <div style={{ padding: "50px 20px", textAlign: "center", color: "#888888", fontSize: 13.5 }}>
              No transactions recorded yet in your digital ledger.
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Transaction Details</th>
                  <th>Type</th>
                  <th>Reference ID</th>
                  <th>Timestamp</th>
                  <th style={{ textAlign: "right" }}>Amount</th>
                  <th>Balance (Before → After)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map(t => {
                  const out = userId && t.senderId
                    ? String(t.senderId) === String(userId)
                    : (t.senderName === user.name || t.senderName === user.username);
                  const balBefore = out ? t.senderBalanceBefore : t.receiverBalanceBefore;
                  const balAfter = out ? t.senderBalanceAfter : t.receiverBalanceAfter;
                  const hasBalSnapshot = typeof balBefore === "number" && typeof balAfter === "number";

                  return (
                    <tr key={t._id} onClick={() => open("receipt", t)} style={{ cursor: "pointer" }}>
                      <td>
                        <div style={{ fontSize: 13.5, fontWeight: 600, color: "#171717" }}>{t.description || t.type}</div>
                        <div style={{ fontSize: 11.5, color: "#667085" }}>{out ? `To @${t.receiverName}` : `From @${t.senderName || "Razorpay"}`}</div>
                      </td>
                      <td><span className="badge badge-gray" style={{ fontSize: 11, fontWeight: 600 }}>{t.type}</span></td>
                      <td style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11.5, color: "#667085" }}>{t.referenceId}</td>
                      <td style={{ fontSize: 12.5, color: "#667085", whiteSpace: "nowrap" }}>{new Date(t.createdAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                      <td style={{ textAlign: "right", fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, fontSize: 14, color: out ? "#c50000" : "#2b8a3e", whiteSpace: "nowrap" }}>
                        {out ? "-" : "+"}{fmt(t.amount)}
                      </td>
                      <td style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, whiteSpace: "nowrap" }}>
                        {hasBalSnapshot ? (
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "4px 8px" }}>
                            <span style={{ color: "#64748b" }}>{fmt(balBefore)}</span>
                            <span style={{ color: "#2563eb", fontWeight: 700 }}>→</span>
                            <span style={{ color: "#0f172a", fontWeight: 700 }}>{fmt(balAfter)}</span>
                          </div>
                        ) : (
                          <span style={{ color: "#94a3b8" }}>—</span>
                        )}
                      </td>
                      <td><span className={`badge badge-${t.status === "SUCCESS" ? "green" : "red"}`}>{t.status}</span></td>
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
