import { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { API } from "../config/api";
import GoogleSignInModal from "../components/GoogleSignInModal";
import ForgotSecurityModal from "../components/ForgotSecurityModal";

export default function LoginPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", password: "" });
  const [status, setStatus] = useState({ type: "", msg: "" });
  const [loading, setLoading] = useState(false);
  const [showGoogle, setShowGoogle] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus({ type: "", msg: "" });
    try {
      const res = await axios.put(`${API}/login/enter`, form);
      localStorage.setItem("token", res.data.token);
      if (res.data.user) localStorage.setItem("user", JSON.stringify(res.data.user));
      setStatus({ type: "success", msg: "Signed in successfully! Launching your dashboard..." });
      setTimeout(() => navigate("/dashboard"), 500);
    } catch (err) {
      setLoading(false);
      setStatus({ type: "error", msg: err.response?.data?.message || "Invalid account credentials." });
    }
  };

  const handleGoogleSuccess = (user) => {
    setStatus({ type: "success", msg: `Authenticated as ${user.name}! Opening dashboard...` });
    setTimeout(() => navigate("/dashboard"), 500);
  };

  return (
    <div className="auth-split">
      {/* Left Animated Prismatic Hero */}
      <section className="auth-hero">
        <div className="auth-prism-bg" />
        <div className="auth-prism-beams" />
        <div className="auth-prism-sheen" />

        <div className="auth-hero-brand">
          <button
            type="button"
            onClick={() => navigate("/")}
            style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 10 }}
          >
            <div className="auth-logo-mark" style={{ width: 32, height: 32, fontSize: 13, borderRadius: 8 }}>SP</div>
            <span style={{ fontSize: 20, fontWeight: 800, fontStyle: "italic", color: "#0c2d6b", letterSpacing: -0.5 }}>ShivamPay</span>
          </button>
        </div>

        <div className="auth-hero-copy">
          <h2 className="auth-hero-title">
            Smart P2P Wallet &amp; Lending Built for Friends You Trust
          </h2>
          <div className="auth-hero-points">
            <span className="auth-hero-point"><span className="auth-hero-plus">+</span> Instant P2P Transfers</span>
            <span className="auth-hero-point"><span className="auth-hero-plus">+</span> Automated EMI &amp; Trust Score</span>
            <span className="auth-hero-point"><span className="auth-hero-plus">+</span> ACID Ledger &amp; PIN Lock</span>
          </div>
        </div>
      </section>

      {/* Right Clean Auth Form Panel */}
      <main className="auth-panel">
        <div className="auth-ribbon">0% Foreclosure Fee</div>

        <div className="auth-panel-inner">
          <div className="auth-logo-mark" style={{ marginBottom: 18 }}>SP</div>
          <p style={{ fontSize: 13, color: "#64748b", margin: "0 0 6px", fontWeight: 500 }}>Welcome to ShivamPay</p>
          <h1 style={{ fontSize: 24, fontWeight: 700, color: "#0f172a", margin: "0 0 22px", letterSpacing: -0.5, lineHeight: 1.25 }}>
            Get started with your wallet or account
          </h1>

          <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label className="label" style={{ fontSize: 12.5, fontWeight: 600, color: "#334155", marginBottom: 5 }}>Username or Email</label>
              <input
                className="auth-input"
                type="text"
                placeholder="Enter username or email"
                required
                value={form.username}
                onChange={e => setForm({ ...form, username: e.target.value })}
              />
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                <label className="label" style={{ fontSize: 12.5, fontWeight: 600, color: "#334155", margin: 0 }}>Password</label>
                <button
                  type="button"
                  onClick={() => setShowForgot(true)}
                  style={{ background: "none", border: "none", color: "#2563eb", fontSize: 12, fontWeight: 600, cursor: "pointer", padding: 0 }}
                >
                  Forgot Password / PIN?
                </button>
              </div>
              <input
                className="auth-input"
                type="password"
                placeholder="••••••••"
                required
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
              />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "#64748b" }}>
              <input type="checkbox" id="remember" defaultChecked style={{ width: 15, height: 15, accentColor: "#2563eb", cursor: "pointer" }} />
              <label htmlFor="remember" style={{ cursor: "pointer", userSelect: "none" }}>Stay logged in for 30 days (with PIN lock)</label>
            </div>

            {status.msg && (
              <div className={`alert ${status.type === "error" ? "alert-error" : "alert-success"}`} style={{ fontSize: 12.5, padding: "10px 12px" }}>
                {status.msg}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-razor" style={{ marginTop: 2 }}>
              {loading ? "Signing in..." : "Continue"}
            </button>
          </form>

          {/* Divider */}
          <div style={{ display: "flex", alignItems: "center", margin: "18px 0" }}>
            <div style={{ flex: 1, height: 1, background: "#e2e8f0" }} />
            <span style={{ padding: "0 12px", fontSize: 11.5, color: "#94a3b8", fontWeight: 500 }}>or</span>
            <div style={{ flex: 1, height: 1, background: "#e2e8f0" }} />
          </div>

          {/* Google SSO Button */}
          <button type="button" onClick={() => setShowGoogle(true)} className="auth-google-btn">
            <svg width="18" height="18" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            Continue with Google
          </button>

          <p style={{ fontSize: 11.5, color: "#94a3b8", lineHeight: 1.5, margin: "18px 0 0" }}>
            Protected by 4-digit PIN authorization, JWT sessions, and ACID transactions.
          </p>

          <div className="auth-switch-box">
            <div style={{ marginBottom: 4 }}>New to ShivamPay?</div>
            <button
              type="button"
              onClick={() => navigate("/register")}
              style={{ color: "#2563eb", fontWeight: 600, fontSize: 13, background: "none", border: "none", cursor: "pointer", padding: 0 }}
            >
              Create a ShivamPay Account →
            </button>
          </div>
        </div>
      </main>

      <GoogleSignInModal
        isOpen={showGoogle}
        onClose={() => setShowGoogle(false)}
        onSuccess={handleGoogleSuccess}
      />

      <ForgotSecurityModal
        isOpen={showForgot}
        onClose={() => setShowForgot(false)}
      />
    </div>
  );
}
