import { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { API } from "../config/api";
import GoogleSignInModal from "../components/GoogleSignInModal";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", username: "", email: "", password: "", upiPin: "" });
  const [status, setStatus] = useState({ type: "", msg: "" });
  const [loading, setLoading] = useState(false);
  const [showGoogle, setShowGoogle] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!form.email) { setStatus({ type: "error", msg: "Email is required for loan alerts and PIN/password recovery." }); return; }
    if (!/^\d{4}$/.test(form.upiPin)) { setStatus({ type: "error", msg: "Security PIN must be exactly 4 digits." }); return; }

    setLoading(true);
    setStatus({ type: "", msg: "" });
    try {
      const res = await axios.post(`${API}/register/enter`, form, { timeout: 15000 });
      localStorage.setItem("token", res.data.token);
      if (res.data.user) localStorage.setItem("user", JSON.stringify(res.data.user));
      setStatus({ type: "success", msg: "Account created! Initializing digital ledger..." });
      setTimeout(() => navigate("/dashboard"), 700);
    } catch (err) {
      setLoading(false);
      if (err.code === 'ECONNABORTED' || err.message.includes('timeout')) {
        setStatus({ type: "error", msg: "Connection timed out. Your backend is offline or cannot connect to MongoDB." });
      } else {
        setStatus({ type: "error", msg: err.response?.data?.message || "Registration failed. Please check backend connection." });
      }
    }
  };

  const handleGoogleSuccess = (user) => {
    setStatus({ type: "success", msg: `Welcome, ${user.name}! Opening your wallet...` });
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
            Lend, Borrow &amp; Settle with Friends Without the Awkward Reminders
          </h2>
          <div className="auth-hero-points">
            <span className="auth-hero-point"><span className="auth-hero-plus">+</span> Razorpay Wallet Top-Up</span>
            <span className="auth-hero-point"><span className="auth-hero-plus">+</span> Promissory Note &amp; Auto EMI</span>
            <span className="auth-hero-point"><span className="auth-hero-plus">+</span> 0% Foreclosure Fee</span>
          </div>
        </div>
      </section>

      {/* Right Clean Auth Form Panel */}
      <main className="auth-panel" style={{ paddingTop: 32, paddingBottom: 32 }}>
        <div className="auth-ribbon">0% Foreclosure Fee</div>

        <div className="auth-panel-inner">
          <div className="auth-logo-mark" style={{ marginBottom: 14 }}>SP</div>
          <p style={{ fontSize: 13, color: "#64748b", margin: "0 0 4px", fontWeight: 500 }}>Welcome to ShivamPay</p>
          <h1 style={{ fontSize: 23, fontWeight: 700, color: "#0f172a", margin: "0 0 18px", letterSpacing: -0.5, lineHeight: 1.25 }}>
            Create your digital wallet account
          </h1>

          <form onSubmit={handleRegister} style={{ display: "flex", flexDirection: "column", gap: 11 }}>
            <div>
              <label className="label" style={{ fontSize: 12.5, fontWeight: 600, color: "#334155", marginBottom: 4 }}>Full Name</label>
              <input
                className="auth-input"
                type="text"
                placeholder="Your full name"
                required
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div>
              <label className="label" style={{ fontSize: 12.5, fontWeight: 600, color: "#334155", marginBottom: 4 }}>Username</label>
              <input
                className="auth-input"
                type="text"
                minLength={3}
                placeholder="Choose a unique username (min 3 chars)"
                required
                value={form.username}
                onChange={e => setForm({ ...form, username: e.target.value.toLowerCase().replace(/[^a-z0-9]/g, "") })}
              />
            </div>

            <div>
              <label className="label" style={{ fontSize: 12.5, fontWeight: 600, color: "#334155", marginBottom: 4 }}>Email Address</label>
              <input
                className="auth-input"
                type="email"
                placeholder="you@example.com"
                required
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
              />
              <p style={{ fontSize: 11, color: "#94a3b8", margin: "3px 0 0" }}>Used for OTP recovery &amp; EMI receipt notices</p>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <label className="label" style={{ fontSize: 12.5, fontWeight: 600, color: "#334155", marginBottom: 4 }}>Password</label>
                <input
                  className="auth-input"
                  type="password"
                  placeholder="Min 6 chars"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                />
              </div>
              <div>
                <label className="label" style={{ fontSize: 12.5, fontWeight: 600, color: "#334155", marginBottom: 4 }}>Security PIN</label>
                <input
                  className="auth-input"
                  type="password"
                  maxLength={4}
                  placeholder="••••"
                  required
                  style={{ textAlign: "center", fontSize: 16, fontFamily: "JetBrains Mono, monospace", letterSpacing: 4, fontWeight: 700 }}
                  value={form.upiPin}
                  onChange={e => setForm({ ...form, upiPin: e.target.value.replace(/\D/g, "") })}
                />
              </div>
            </div>

            {status.msg && (
              <div className={`alert ${status.type === "error" ? "alert-error" : "alert-success"}`} style={{ fontSize: 12.5, padding: "9px 12px" }}>
                {status.msg}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-razor" style={{ marginTop: 4 }}>
              {loading ? "Creating account..." : "Continue"}
            </button>
          </form>

          {/* Divider */}
          <div style={{ display: "flex", alignItems: "center", margin: "14px 0" }}>
            <div style={{ flex: 1, height: 1, background: "#e2e8f0" }} />
            <span style={{ padding: "0 12px", fontSize: 11.5, color: "#94a3b8", fontWeight: 500 }}>or</span>
            <div style={{ flex: 1, height: 1, background: "#e2e8f0" }} />
          </div>

          <button type="button" onClick={() => setShowGoogle(true)} className="auth-google-btn">
            <svg width="18" height="18" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            Sign up in 1 second with Google
          </button>

          <div className="auth-switch-box" style={{ marginTop: 16 }}>
            <div style={{ marginBottom: 4 }}>Already have a ShivamPay wallet?</div>
            <button
              type="button"
              onClick={() => navigate("/login")}
              style={{ color: "#2563eb", fontWeight: 600, fontSize: 13, background: "none", border: "none", cursor: "pointer", padding: 0 }}
            >
              Sign in to your account →
            </button>
          </div>
        </div>
      </main>

      <GoogleSignInModal
        isOpen={showGoogle}
        onClose={() => setShowGoogle(false)}
        onSuccess={handleGoogleSuccess}
      />
    </div>
  );
}
