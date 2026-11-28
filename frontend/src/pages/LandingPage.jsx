import { useNavigate } from "react-router-dom";
import { PrismaticFlutedBg, ShivamPayLogo } from "../components/AuthVisuals";

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div style={{ position: "relative", minHeight: "100vh", background: "#ffffff", fontFamily: "'Inter', -apple-system, sans-serif", color: "#0f172a", overflowX: "hidden" }}>
      {/* Full-Screen Animated Prismatic Fluted Glass Backdrop (Mobile & Desktop) */}
      <div style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}>
        <PrismaticFlutedBg />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.58) 65%, rgba(248,250,252,0.92) 100%)" }} />
      </div>

      {/* Glassmorphic Navigation Bar */}
      <nav style={{ position: "relative", zIndex: 2, maxWidth: 1120, margin: "0 auto", padding: "18px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <ShivamPayLogo size={36} showWordmark={true} wordmarkSize={20} />
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            onClick={() => navigate("/login")}
            style={{ background: "rgba(255,255,255,0.85)", backdropFilter: "blur(10px)", border: "1px solid rgba(203,213,225,0.8)", color: "#0f172a", padding: "8px 18px", borderRadius: 9999, cursor: "pointer", fontSize: 13.5, fontWeight: 600, transition: "all 0.2s ease" }}
          >
            Sign In
          </button>
          <button
            onClick={() => navigate("/register")}
            className="btn-razor"
            style={{ width: "auto", padding: "8.5px 20px", borderRadius: 9999, fontSize: 13.5 }}
          >
            Get Started →
          </button>
        </div>
      </nav>

      {/* Luminous Hero Section */}
      <div className="tab-enter" style={{ position: "relative", zIndex: 2, maxWidth: 800, margin: "0 auto", textAlign: "center", padding: "48px 20px 44px" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 16px", borderRadius: 9999, background: "rgba(255,255,255,0.88)", backdropFilter: "blur(12px)", border: "1px solid rgba(191,219,254,0.9)", fontSize: 12.5, fontWeight: 700, color: "#1d4ed8", marginBottom: 22, boxShadow: "0 4px 16px rgba(37, 99, 235, 0.08)" }}>
          <span className="pulse-dot" /> Next-Gen Student P2P Wallet & Smart Lending
        </div>

        <h1 style={{ fontSize: "clamp(34px, 6vw, 56px)", fontWeight: 900, color: "#0f172a", lineHeight: 1.1, margin: "0 0 18px", letterSpacing: "-1.5px" }}>
          Send money &amp; lend to<br />
          <span className="text-gradient-anim">
            friends you trust.
          </span>
        </h1>

        <p style={{ fontSize: "clamp(14.5px, 2vw, 17px)", color: "#334155", lineHeight: 1.7, maxWidth: 560, margin: "0 auto 30px", fontWeight: 500 }}>
          Top up via Razorpay, transfer to friends in milliseconds with your 4-digit PIN, and create flexible Day, Week, or Month loans with automated EMI tracking.
        </p>

        {/* Primary Dual CTA Row (Super Crisp on Mobile & Desktop) */}
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", maxWidth: 440, margin: "0 auto" }}>
          <button
            onClick={() => navigate("/register")}
            className="btn-razor"
            style={{ flex: "1 1 190px", padding: "14px 28px", borderRadius: 9999, fontSize: 15, fontWeight: 700 }}
          >
            Create Free Account →
          </button>
          <button
            onClick={() => navigate("/login")}
            style={{ flex: "1 1 150px", background: "rgba(255,255,255,0.9)", backdropFilter: "blur(12px)", border: "1.5px solid #cbd5e1", color: "#0f172a", padding: "14px 28px", borderRadius: 9999, cursor: "pointer", fontSize: 15, fontWeight: 700, boxShadow: "0 4px 14px rgba(15,23,42,0.06)", transition: "all 0.2s ease" }}
          >
            Sign In
          </button>
        </div>

        {/* Live Telemetry Highlights */}
        <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "10px 22px", marginTop: 28, fontSize: 12.5, fontWeight: 600, color: "#1e3a8a" }}>
          <span>✦ ACID MongoDB Transactions</span>
          <span>✦ Days / Weeks / Months Loans</span>
          <span>✦ ₹0 Prepayment Foreclosure</span>
        </div>
      </div>

      {/* Animated Frosted Glass Features Grid */}
      <div style={{ position: "relative", zIndex: 2, maxWidth: 1060, margin: "0 auto", padding: "10px 20px 68px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 18 }}>
        {[
          { icon: "💳", title: "Real Razorpay Top-Ups", desc: "Deposit directly via UPI, cards, or net banking with HMAC-SHA256 signature verification." },
          { icon: "🤝", title: "Flexible Friend Loans", desc: "Lend for days, weeks, or months with auto-recommended EMI and custom interest rates." },
          { icon: "⚡", title: "₹0 Early Foreclosure", desc: "Friends can repay the full remaining loan any day with zero penalty or hidden charges." },
          { icon: "✉️", title: "Promissory Notes & Alerts", desc: "Automatic digital agreements and email reminders on due dates or low wallet balance." },
          { icon: "🔒", title: "4-Digit PIN & Screen Lock", desc: "Every peer payout and loan acceptance requires your private 4-digit wallet PIN." },
          { icon: "📊", title: "Immutable Ledger Receipts", desc: "Double-entry reference IDs, atomic rollbacks, and downloadable transaction receipts." },
        ].map((f, idx) => (
          <div
            key={f.title}
            className="card anim-card"
            style={{
              background: "rgba(255, 255, 255, 0.84)",
              backdropFilter: "blur(16px)",
              border: "1px solid rgba(255, 255, 255, 0.95)",
              borderRadius: 18,
              padding: 24,
              boxShadow: "0 10px 30px rgba(15, 23, 42, 0.05)",
              animationDelay: `${idx * 60}ms`,
            }}
          >
            <div style={{ width: 44, height: 44, borderRadius: 12, background: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)", border: "1px solid #bfdbfe", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 21, marginBottom: 14 }}>
              {f.icon}
            </div>
            <h3 style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 700, color: "#0f172a", letterSpacing: "-0.3px" }}>{f.title}</h3>
            <p style={{ margin: 0, fontSize: 13.5, color: "#475569", lineHeight: 1.6 }}>{f.desc}</p>
          </div>
        ))}
      </div>

      {/* Footer */}
      <footer style={{ position: "relative", zIndex: 2, borderTop: "1px solid rgba(226, 232, 240, 0.8)", background: "rgba(255,255,255,0.7)", backdropFilter: "blur(10px)", padding: "24px 20px", textAlign: "center", fontSize: 13, color: "#64748b" }}>
        © {new Date().getFullYear()} ShivamPay. Atomic Peer-to-Peer Payments &amp; Smart Lending Engine.
      </footer>
    </div>
  );
}
