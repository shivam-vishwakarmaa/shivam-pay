import { useNavigate } from "react-router-dom";
import { PrismaticFlutedBg, ShivamPayLogo } from "../components/AuthVisuals";

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div
      style={{
        position: "relative",
        minHeight: "100dvh",
        width: "100%",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "clamp(20px, 4vw, 40px) clamp(20px, 5vw, 56px)",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        background: "#ffffff",
      }}
    >
      {/* Full-Screen Animated Prismatic Fluted Blue Glass Background */}
      <PrismaticFlutedBg />

      {/* Top Bar: New ShivamPay Logo Only */}
      <header
        className="tab-enter"
        style={{
          position: "relative",
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <ShivamPayLogo size={40} showWordmark={true} wordmarkSize={22} />
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            type="button"
            onClick={() => navigate("/login")}
            style={{
              background: "rgba(255, 255, 255, 0.78)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              border: "1px solid rgba(15, 23, 42, 0.14)",
              color: "#0f172a",
              padding: "9px 20px",
              borderRadius: 9999,
              cursor: "pointer",
              fontSize: 13.5,
              fontWeight: 700,
              transition: "all 0.2s ease",
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => navigate("/register")}
            className="btn-razor"
            style={{
              width: "auto",
              padding: "9.5px 22px",
              borderRadius: 9999,
              fontSize: 13.5,
              fontWeight: 700,
            }}
          >
            Create Account →
          </button>
        </div>
      </header>

      {/* Center / Bottom Hero Directly Over the Animated Canvas */}
      <main
        className="anim-card"
        style={{
          position: "relative",
          zIndex: 2,
          maxWidth: 660,
          margin: "auto 0",
          paddingTop: 32,
          paddingBottom: 24,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 14px",
            borderRadius: 9999,
            background: "rgba(255, 255, 255, 0.76)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            border: "1px solid rgba(255, 255, 255, 0.9)",
            fontSize: 12.5,
            fontWeight: 700,
            color: "#1e3a8a",
            marginBottom: 22,
            boxShadow: "0 4px 16px rgba(15, 23, 42, 0.06)",
          }}
        >
          <span className="pulse-dot" /> Next-Gen Student P2P Wallet &amp; Smart Lending
        </div>

        <h1
          style={{
            fontSize: "clamp(32px, 5.4vw, 52px)",
            fontWeight: 800,
            lineHeight: 1.14,
            letterSpacing: "-0.03em",
            color: "#0f2e3a",
            margin: "0 0 18px",
          }}
        >
          Lend, Borrow &amp; Settle with{" "}
          <span className="text-gradient-anim">Friends You Trust.</span>
        </h1>

        <p
          style={{
            fontSize: "clamp(14.5px, 2vw, 17px)",
            lineHeight: 1.65,
            color: "#1e4252",
            fontWeight: 500,
            margin: "0 0 28px",
            maxWidth: 540,
          }}
        >
          Instant PIN-secured peer transfers, Razorpay wallet top-ups, and automated Day, Week, or Month EMI loans with zero foreclosure fees.
        </p>

        {/* Two Simple, Premium CTA Buttons */}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginBottom: 28 }}>
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="btn-razor"
            style={{
              width: "auto",
              minWidth: 160,
              padding: "13px 30px",
              borderRadius: 9999,
              fontSize: 15,
              fontWeight: 700,
            }}
          >
            Sign In →
          </button>
          <button
            type="button"
            onClick={() => navigate("/register")}
            style={{
              minWidth: 170,
              padding: "13px 28px",
              borderRadius: 9999,
              background: "rgba(255, 255, 255, 0.84)",
              backdropFilter: "blur(14px)",
              WebkitBackdropFilter: "blur(14px)",
              border: "1.5px solid rgba(255, 255, 255, 0.95)",
              color: "#0f172a",
              fontSize: 15,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)",
              transition: "all 0.2s ease",
            }}
          >
            Create Account
          </button>
        </div>

        <div className="auth-hero-points">
          <div className="auth-hero-point"><span className="auth-hero-plus">+</span> Razorpay Top-Ups</div>
          <div className="auth-hero-point"><span className="auth-hero-plus">+</span> Days / Weeks / Months Loans</div>
          <div className="auth-hero-point"><span className="auth-hero-plus">+</span> ₹0 Foreclosure Fee</div>
        </div>
      </main>

      <footer
        style={{
          position: "relative",
          zIndex: 2,
          fontSize: 12.5,
          fontWeight: 600,
          color: "#1e4252",
          opacity: 0.85,
        }}
      >
        © {new Date().getFullYear()} ShivamPay · Atomic P2P Ledger
      </footer>
    </div>
  );
}
