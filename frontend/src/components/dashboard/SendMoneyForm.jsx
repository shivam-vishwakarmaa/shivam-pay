import React from "react";

export default function SendMoneyForm({ sendForm, setSend, handleSend, txnState, StatusBar, users, searchQ, setSearch }) {
  const fUsers = users.filter(u => !searchQ || u.name?.toLowerCase().includes(searchQ.toLowerCase()) || u.username?.toLowerCase().includes(searchQ.toLowerCase()));

  return (
    <div style={{ maxWidth: 860, margin: "0 auto" }}>
      <div className="card anim-card" style={{ marginBottom: 24, padding: 26 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 4 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.3px" }}>Send Money to Any Peer</h3>
          <span className="badge" style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe" }}>⚡ Instant ACID Settlement</span>
        </div>
        <p style={{ margin: "0 0 20px", fontSize: 13, color: "#64748b" }}>Transfer funds immediately to any ShivamPay user. Always verify your 4-digit security PIN manually.</p>

        <form onSubmit={handleSend} autoComplete="off" style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 440 }}>
          {/* Hidden dummy inputs absorb browser credential autofill so Recipient & Security PIN always stay blank */}
          <input type="text" name="fake_user" autoComplete="username" style={{ position: "absolute", opacity: 0, height: 0, width: 0, pointerEvents: "none" }} tabIndex={-1} aria-hidden="true" />
          <input type="password" name="fake_pass" autoComplete="current-password" style={{ position: "absolute", opacity: 0, height: 0, width: 0, pointerEvents: "none" }} tabIndex={-1} aria-hidden="true" />
          <div>
            <label className="label">Recipient Username</label>
            <input
              className="input"
              name="recipient_handle"
              autoComplete="off"
              spellCheck={false}
              required
              placeholder="Enter username (e.g. rahul_kumar)"
              value={sendForm.receiverIdentifier}
              onChange={e => setSend({ ...sendForm, receiverIdentifier: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Transfer Amount (₹)</label>
            <input
              className="input"
              name="transfer_amount"
              type="number"
              step="0.01"
              min="1"
              autoComplete="off"
              required
              placeholder="0.00"
              style={{ fontSize: 20, fontWeight: 700, fontFamily: "JetBrains Mono, monospace" }}
              value={sendForm.amount}
              onChange={e => setSend({ ...sendForm, amount: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Transfer Note (optional)</label>
            <input
              className="input"
              name="transfer_note"
              autoComplete="off"
              placeholder="What is this transfer for?"
              value={sendForm.description}
              onChange={e => setSend({ ...sendForm, description: e.target.value })}
            />
          </div>
          <div>
            <label className="label">4-Digit Security PIN</label>
            <input
              className="input"
              name="wallet_transfer_pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={4}
              readOnly
              onFocus={e => e.target.removeAttribute("readonly")}
              required
              placeholder="••••"
              style={{ maxWidth: 150, textAlign: "center", fontSize: 22, fontFamily: "JetBrains Mono, monospace", letterSpacing: 10, fontWeight: 700, background: "#f8faff" }}
              value={sendForm.pin}
              onChange={e => setSend({ ...sendForm, pin: e.target.value.replace(/\D/g, "") })}
            />
          </div>
          <StatusBar />
          <button className="btn-razor" type="submit" disabled={txnState.s === "loading"} style={{ marginTop: 4, borderRadius: 9999, padding: "12px 24px", fontSize: 14.5 }}>
            {txnState.s === "loading" ? "Processing Transfer..." : "Confirm & Send Money →"}
          </button>
        </form>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid #ebebeb", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#171717" }}>ShivamPay Network Directory</h3>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#667085" }}>Select any verified user below to prefill transfer details</p>
          </div>
          <input className="input" style={{ width: 220, fontSize: 13, padding: "8px 12px", borderRadius: 9999 }} placeholder="Search users by name..." value={searchQ} onChange={e => setSearch(e.target.value)} />
        </div>
        
        <div className="table-container">
          <table className="table">
            <thead><tr><th>Verified Account</th><th>Username</th><th style={{ textAlign: "right" }}>Quick Action</th></tr></thead>
            <tbody>
              {fUsers.length === 0 ? (
                <tr><td colSpan={3} style={{ textAlign: "center", color: "#888888", padding: 36, fontSize: 13.5 }}>{users.length === 0 ? "No other users currently registered in network." : "No matching users found."}</td></tr>
              ) : fUsers.map(u => (
                <tr key={u._id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 34, height: 34, borderRadius: 10, background: "#fafafa", border: "1px solid #ebebeb", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14, color: "#171717" }}>{u.name?.charAt(0) || "U"}</div>
                      <span style={{ fontSize: 14, fontWeight: 600, color: "#171717" }}>{u.name}</span>
                      <span style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: "2px 7px",
                        borderRadius: 9999,
                        background: u.walletMode === "REAL" ? "#d1fae5" : "#fef3c7",
                        color: u.walletMode === "REAL" ? "#047857" : "#b45309",
                      }}>
                        {u.walletMode === "REAL" ? "REAL" : "DEMO"}
                      </span>
                    </div>
                  </td>
                  <td style={{ fontSize: 13.5, color: "#667085", fontFamily: "'JetBrains Mono', monospace" }}>@{u.username}</td>
                  <td style={{ textAlign: "right" }}>
                    <button className="btn btn-sm btn-outline" style={{ borderRadius: 9999, fontWeight: 600 }} onClick={() => { setSend({ ...sendForm, receiverIdentifier: u.username }); window.scrollTo(0, 0); }}>Select & Pay</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
