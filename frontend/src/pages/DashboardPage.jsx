import { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import confetti from "canvas-confetti";
import { API } from "../config/api";
import ScreenLockModal from "../components/ScreenLockModal";
import WalletSummary from "../components/dashboard/WalletSummary";
import SendMoneyForm from "../components/dashboard/SendMoneyForm";
import LoansSection from "../components/dashboard/LoansSection";
import HistorySection from "../components/dashboard/HistorySection";
import NotificationsSection from "../components/dashboard/NotificationsSection";
import SettingsSection from "../components/dashboard/SettingsSection";
import DashboardModals from "../components/dashboard/DashboardModals";
import { ShivamPayLogo } from "../components/AuthVisuals";

const Icon = ({ d, size = 18, stroke = "currentColor", fill = "none", sw = "1.8" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
    {Array.isArray(d) ? d.map((p, i) => <path key={i} d={p} />) : <path d={d} />}
  </svg>
);

const ic = {
  home: "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10",
  send: "M22 2L11 13 M22 2L15 22 8 13 2 9z",
  loan: ["M12 2v20","M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"],
  history: ["M3 3h18v4H3z","M3 10h18v4H3z","M3 17h18v4H3z"],
  bell: ["M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9","M13.73 21a2 2 0 0 1-3.46 0"],
  settings: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z", "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1Z"],
  logout: ["M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4","M16 17l5-5-5-5","M21 12H9"],
  lock: ["M19 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2z", "M7 11V7a5 5 0 0 1 10 0v4"],
  plus: "M12 5v14M5 12h14",
  check: "M20 6L9 17l-5-5",
  x: "M18 6L6 18M6 6l12 12",
  up: "M12 19V5M5 12l7-7 7 7",
  down: "M12 5v14M5 12l7 7 7-7",
  search: ["M21 21l-4.35-4.35","M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0"],
};

export default function DashboardPage() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const auth = { headers: { Authorization: `Bearer ${token}` } };

  const [tab, setTab] = useState("HOME");
  const [user, setUser] = useState({ bankbalance: 0, name: "", username: "", email: "" });
  const [users, setUsers] = useState([]);
  const [transactions, setTxns] = useState([]);
  const [loans, setLoans] = useState([]);
  const [notifications, setNotifs] = useState([]);
  const [rzpCfg, setRzpCfg] = useState({ isConfigured: false, keyId: null });
  const [loading, setLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);

  // Generates a fresh idempotency key per transfer attempt. If a submit is
  // retried (dropped connection, accidental double-click) with the SAME key,
  // the backend recognizes it as a replay of the same transfer instead of a
  // new one and returns the original result rather than moving money twice.
  const newIdempotencyKey = () =>
    (window.crypto && window.crypto.randomUUID) ? window.crypto.randomUUID() : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  const [modal, setModal] = useState(null);
  const [modalData, setModalData] = useState(null);
  const [sendForm, setSend] = useState({ receiverIdentifier: "", amount: "", pin: "", description: "", idempotencyKey: newIdempotencyKey() });
  const [loanForm, setLoan] = useState({ partnerUsername: "", role: "LENDER", principalAmount: "", interestRate: "5", durationUnit: "MONTHS", durationValue: "6", durationMonths: "6", deductionDayOfMonth: "5", remarks: "" });
  const [negotiateForm, setNegotiate] = useState({ principalAmount: "", interestRate: "0", durationUnit: "DAYS", durationValue: "7", durationMonths: "1", deductionDayOfMonth: "5", negotiationNote: "" });
  const [topupAmt, setTopup] = useState("");
  const [pinInput, setPin] = useState("");
  const [txnState, setTxn] = useState({ s: "idle", m: "" });
  const [searchQ, setSearch] = useState("");

  const fire = () => confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 }, colors: ["#171717","#0070f3","#50e3c2"] });

  const [myUserId, setMyUserId] = useState("");
  const [liveToast, setLiveToast] = useState(null);
  const [popupsEnabled, setPopupsEnabled] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("user") || "{}");
      const key = saved?.username ? `shivampay_popups_${saved.username}` : "shivampay_popups_default";
      const val = localStorage.getItem(key);
      return val === null ? true : val === "true";
    } catch {
      return true;
    }
  });
  const popupsEnabledRef = useRef(popupsEnabled);
  useEffect(() => { popupsEnabledRef.current = popupsEnabled; }, [popupsEnabled]);

  const togglePopups = useCallback((nextVal) => {
    setPopupsEnabled(nextVal);
    if (!nextVal) setLiveToast(null);
    try {
      const saved = JSON.parse(localStorage.getItem("user") || "{}");
      const key = saved?.username ? `shivampay_popups_${saved.username}` : "shivampay_popups_default";
      localStorage.setItem(key, String(nextVal));
    } catch {}
  }, []);

  const hasLoadedOnceRef = useRef(false);
  const knownNotifIdsRef = useRef(new Set());
  const prevBalanceRef = useRef(null);
  const inFlightRef = useRef(false);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((toast, { force = false } = {}) => {
    if (!force && !popupsEnabledRef.current) return;
    setLiveToast(toast);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setLiveToast(null), 5000);
  }, []);

  const loadAll = useCallback(async ({ silent = false } = {}) => {
    if (!token) { navigate("/login"); return; }
    if (inFlightRef.current && silent) return;
    inFlightRef.current = true;
    try {
      const [b, u, t, l, n, r] = await Promise.allSettled([
        axios.get(`${API}/balance`, auth),
        axios.get(`${API}/allusers`, auth),
        axios.get(`${API}/transaction/history`, auth),
        axios.get(`${API}/loans/my-loans`, auth),
        axios.get(`${API}/notifications/my-notifications`, auth),
        axios.get(`${API}/razorpay/config`, auth),
      ]);
      if (b.status === "fulfilled") {
        const nextBal = Number(b.value.data?.bankbalance || 0);
        if (hasLoadedOnceRef.current && prevBalanceRef.current !== null && nextBal > prevBalanceRef.current) {
          const delta = nextBal - prevBalanceRef.current;
          showToast({ title: "💰 Balance Credited", message: `+₹${delta.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} received in your wallet!`, targetTab: "HISTORY" });
        }
        prevBalanceRef.current = nextBal;
        setUser(b.value.data);
        localStorage.setItem("user", JSON.stringify(b.value.data));
      } else if (b.status === "rejected" && b.reason?.response?.status === 401) {
        localStorage.clear();
        navigate("/login");
        return;
      }
      if (u.status === "fulfilled") setUsers((u.value.data || []).filter(x => x.username !== b.value?.data?.username));
      if (t.status === "fulfilled") setTxns(t.value.data.transactions || []);
      if (l.status === "fulfilled") {
        setLoans(l.value.data.loans || []);
        if (l.value.data.userId) setMyUserId(l.value.data.userId);
      }
      if (n.status === "fulfilled") {
        const incomingNotifs = n.value.data.notifications || [];
        if (hasLoadedOnceRef.current) {
          const freshUnread = incomingNotifs.find(item => !item.isRead && !knownNotifIdsRef.current.has(item._id));
          if (freshUnread) {
            showToast({
              title: freshUnread.title || "🔔 New Notification",
              message: freshUnread.message,
              targetTab: freshUnread.type === "LOAN_REQUEST" ? "LOANS" : "NOTIFS",
            });
          }
        }
        knownNotifIdsRef.current = new Set(incomingNotifs.map(item => item._id));
        setNotifs(incomingNotifs);
      }
      if (r.status === "fulfilled") setRzpCfg(r.value.data);
      hasLoadedOnceRef.current = true;
    } catch (e) { console.error(e); }
    finally {
      inFlightRef.current = false;
      if (!silent) setLoading(false);
    }
  }, [token, navigate, showToast]);

  useEffect(() => {
    loadAll({ silent: false });
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadAll({ silent: true });
      }
    }, 4000);
    const onVisibleOrFocus = () => {
      if (document.visibilityState === "visible") {
        loadAll({ silent: true });
      }
    };
    window.addEventListener("focus", onVisibleOrFocus);
    document.addEventListener("visibilitychange", onVisibleOrFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onVisibleOrFocus);
      document.removeEventListener("visibilitychange", onVisibleOrFocus);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [loadAll]);

  const close = () => { setModal(null); setModalData(null); setTxn({ s: "idle", m: "" }); setPin(""); };
  const open = (name, data) => {
    if (name === "negotiate" && data) {
      setNegotiate({
        principalAmount: String(data.principalAmount || ""),
        interestRate: String(data.interestRate ?? 0),
        durationUnit: data.durationUnit || "MONTHS",
        durationValue: String(data.durationValue || data.durationMonths || 1),
        durationMonths: String(data.durationMonths || 1),
        deductionDayOfMonth: String(data.deductionDayOfMonth || 5),
        negotiationNote: "",
      });
    }
    setModal(name);
    setModalData(data || null);
    setTxn({ s: "idle", m: "" });
    setPin("");
  };
  const fmt = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleSend = async (e) => {
    e.preventDefault();
    setTxn({ s: "loading", m: "Processing secure transfer..." });
    try {
      await axios.post(`${API}/transaction/payment`, sendForm, auth);
      setTxn({ s: "ok", m: `${fmt(sendForm.amount)} transferred successfully!` });
      fire(); loadAll();
      setTimeout(() => { close(); setSend({ receiverIdentifier: "", amount: "", pin: "", description: "", idempotencyKey: newIdempotencyKey() }); }, 1500);
    } catch (err) { setTxn({ s: "err", m: err.response?.data?.message || "Transfer failed." }); }
  };

  const handleLoan = async (e) => {
    e.preventDefault();
    setTxn({ s: "loading", m: "Submitting credit proposal..." });
    try {
      await axios.post(`${API}/loans/propose`, loanForm, auth);
      setTxn({ s: "ok", m: "Loan proposal sent successfully!" });
      loadAll(); setTimeout(close, 1200);
    } catch (err) { setTxn({ s: "err", m: err.response?.data?.message || "Failed to submit loan." }); }
  };

  const handleAccept = async () => {
    setTxn({ s: "loading", m: "Verifying security PIN..." });
    try {
      const res = await axios.post(`${API}/loans/accept/${modalData._id}`, { pin: pinInput }, auth);
      if (res.data?.stage === "BORROWER_AGREED") {
        setTxn({ s: "ok", m: res.data.message || "Terms agreed! Lender has been notified to approve & send funds." });
        loadAll({ silent: true });
        setTimeout(close, 1700);
      } else {
        setTxn({ s: "ok", m: res.data?.message || "Loan activated! Funds transferred atomically." });
        fire(); loadAll({ silent: true }); setTimeout(close, 1500);
      }
    } catch (err) { setTxn({ s: "err", m: err.response?.data?.message || "PIN verification or loan action failed." }); }
  };

  const handleNegotiate = async (e) => {
    e.preventDefault();
    setTxn({ s: "loading", m: "Sending counter-offer terms..." });
    try {
      const res = await axios.post(`${API}/loans/negotiate/${modalData._id}`, negotiateForm, auth);
      setTxn({ s: "ok", m: res.data?.message || "Counter-offer sent!" });
      loadAll({ silent: true });
      setTimeout(close, 1300);
    } catch (err) { setTxn({ s: "err", m: err.response?.data?.message || "Could not send counter-offer." }); }
  };

  const handleForeclose = async () => {
    setTxn({ s: "loading", m: "Settling outstanding loan..." });
    try {
      await axios.post(`${API}/loans/foreclose/${modalData._id}`, { pin: pinInput }, auth);
      setTxn({ s: "ok", m: "Loan closed cleanly — ₹0 closure fee!" });
      fire(); loadAll(); setTimeout(close, 1500);
    } catch (err) { setTxn({ s: "err", m: err.response?.data?.message || "Failed to foreclose loan." }); }
  };

  const handleRejectLoan = async (loanId) => {
    try {
      const res = await axios.post(`${API}/loans/reject/${loanId}`, {}, auth);
      showToast({ title: "Loan Updated", message: res.data?.message || "Proposal updated.", targetTab: "LOANS" });
      loadAll({ silent: true });
    } catch (err) {
      showToast({ title: "Could not update", message: err.response?.data?.message || "Failed to decline/cancel proposal.", targetTab: "LOANS" });
    }
  };

  const handleDemoTopup = async () => {
    const amount = Number(topupAmt);
    if (!amount || amount < 1 || amount > 50000) {
      setTxn({ s: "err", m: "Enter a fake-money test amount between ₹1 and ₹50,000." });
      return;
    }
    setTxn({ s: "loading", m: "Adding Demo / Fake Money for testing..." });
    try {
      const v = await axios.post(`${API}/razorpay/demo-topup`, { amount }, auth);
      setTxn({ s: "ok", m: v.data.message });
      loadAll({ silent: true });
      setTimeout(close, 1500);
    } catch (err) {
      setTxn({ s: "err", m: err.response?.data?.message || "Could not add demo money." });
    }
  };

  const handleTopup = async () => {
    const amount = Number(topupAmt);
    if (!amount || amount < 1) { setTxn({ s: "err", m: "Please enter a valid deposit amount (minimum ₹1)." }); return; }
    if (!rzpCfg.isConfigured) { setTxn({ s: "err", m: "Razorpay keys are currently initializing in backend .env. You can still use Demo Fake Money to test every feature!" }); return; }
    setTxn({ s: "loading", m: "Preparing secure Razorpay checkout..." });
    try {
      const r = await axios.post(`${API}/razorpay/create-order`, { amount }, auth);
      const { orderId, amount: amt, currency } = r.data;
      const options = {
        key: rzpCfg.keyId, amount: amt, currency, name: "ShivamPay Wallet", description: user.walletMode === "REAL" ? "Deposit Real Money to Account" : "Upgrade to Real Money (Resets Demo Data)",
        order_id: orderId,
        handler: async (res) => {
          setTxn({ s: "loading", m: "Verifying encrypted payment signature..." });
          try {
            const v = await axios.post(`${API}/razorpay/verify`, { razorpay_order_id: res.razorpay_order_id, razorpay_payment_id: res.razorpay_payment_id, razorpay_signature: res.razorpay_signature, amount: amt }, auth);
            if (v.data?.upgradedFromDemo) {
              prevBalanceRef.current = Number(v.data.newBalance || 0);
              knownNotifIdsRef.current = new Set();
            }
            setTxn({ s: "ok", m: v.data.message });
            fire(); loadAll({ silent: true }); setTimeout(close, 2000);
          } catch (err) { setTxn({ s: "err", m: err.response?.data?.message || "Verification failed." }); }
        },
        prefill: { name: user.name, email: user.email },
        theme: { color: "#1d4ed8" },
        modal: { ondismiss: () => setTxn({ s: "idle", m: "" }) },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
      setTxn({ s: "idle", m: "" });
    } catch (err) { setTxn({ s: "err", m: err.response?.data?.message || "Could not initialize Razorpay checkout." }); }
  };

  const unreadN = notifications.filter(n => !n.isRead).length;
  const activeLoans = loans.filter(l => ["ACTIVE","OVERDUE","PENDING"].includes(l.status));

  const computeLoanSummary = (form) => {
    const p = Math.max(0, Number(form.principalAmount) || 0);
    const r = Math.max(0, Number(form.interestRate) || 0);
    const u = form.durationUnit || "MONTHS";
    const tv = Math.max(1, Number(form.durationValue || form.durationMonths || 1));
    const total = p * (1 + r / 100);
    const interestAmount = total - p;
    const installments = u === "DAYS" ? 1 : tv;
    const emi = total / installments;
    const monthsEquiv = u === "DAYS" ? tv / 30 : u === "WEEKS" ? tv / 4.333 : tv;
    const monthlyEquivalent = monthsEquiv > 0 ? total / monthsEquiv : total;
    const recommendedRate =
      u === "DAYS" ? (tv <= 7 ? 1.5 : tv <= 15 ? 2.5 : 4)
      : u === "WEEKS" ? (tv <= 2 ? 2 : tv <= 6 ? 3.5 : 5)
      : (tv <= 3 ? 3 : tv <= 6 ? 5 : 8);
    return { total, rate: r, interestAmount, emi, installments, monthlyEquivalent, recommendedRate, unit: u, termVal: tv };
  };

  const loanCalc = computeLoanSummary(loanForm);
  const negotiateCalc = computeLoanSummary(negotiateForm);

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", gap: 12, background: "#f8fafc", fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <ShivamPayLogo size={36} showWordmark={false} />
      <p style={{ color: "#475569", fontSize: 14, fontWeight: 600 }}>Connecting to secure ledger...</p>
    </div>
  );

  const StatusBar = () => txnState.s !== "idle" ? (
    <div className={`alert alert-${txnState.s === "err" ? "error" : txnState.s === "ok" ? "success" : "info"}`} style={{ marginTop: 14 }}>
      <div style={{ flex: 1 }}>{txnState.m}</div>
    </div>
  ) : null;

  const navItems = [
    { id: "HOME", label: "Home", icon: "home" },
    { id: "SEND", label: "Send Money", icon: "send" },
    { id: "LOANS", label: "Loans & EMI", icon: "loan", badge: activeLoans.length || null },
    { id: "HISTORY", label: "History", icon: "history" },
    { id: "NOTIFS", label: "Notifications", icon: "bell", badge: unreadN || null },
    { id: "SETTINGS", label: "Settings", icon: "settings" },
  ];

  return (
    <>
      <ScreenLockModal
        isLocked={isLocked}
        onUnlock={() => setIsLocked(false)}
        onSignOut={() => { localStorage.clear(); navigate("/login"); }}
      />

      <div className="app-shell" style={{ fontFamily: "'Inter', -apple-system, sans-serif" }}>
        {/* Desktop Sidebar */}
        <aside className="sidebar">
          <div style={{ padding: "18px 18px", display: "flex", alignItems: "center", borderBottom: "1px solid #ebebeb" }}>
            <ShivamPayLogo size={32} showWordmark={true} wordmarkSize={18} />
          </div>

          {/* User Profile Mini Badge */}
          <div style={{ margin: "14px 12px 10px", background: "#ffffff", borderRadius: 12, padding: "12px 14px", border: "1px solid #ebebeb", boxShadow: "0 2px 6px rgba(0,0,0,0.02)" }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: "#171717", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              {user.name || user.username}
              {user.authProvider === "google" && <span title="Verified by Google" style={{ fontSize: 10.5, background: "#d3e5ff", color: "#0761d1", padding: "1.5px 6px", borderRadius: 9999, fontWeight: 700 }}>SSO</span>}
              <span style={{ fontSize: 10, background: user.walletMode === "REAL" ? "#d1fae5" : "#fef3c7", color: user.walletMode === "REAL" ? "#047857" : "#b45309", padding: "1.5px 7px", borderRadius: 9999, fontWeight: 700 }}>
                {user.walletMode === "REAL" ? "REAL ₹" : "DEMO"}
              </span>
            </div>
            <div style={{ fontSize: 11.5, color: "#888888", fontFamily: "'JetBrains Mono', monospace", marginTop: 2 }}>@{user.username}</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#171717", marginTop: 8, fontFamily: "'JetBrains Mono', monospace" }}>{fmt(user.bankbalance)}</div>
          </div>

          <nav style={{ flex: 1, padding: "8px 0" }}>
            {navItems.map(n => (
              <div key={n.id} className={`nav-item ${tab === n.id ? "active" : ""}`} onClick={() => setTab(n.id)}>
                <Icon d={ic[n.icon]} size={17} />
                <span style={{ flex: 1 }}>{n.label}</span>
                {n.badge ? <span style={{ background: tab === n.id ? "#000000" : "#f5f5f5", color: tab === n.id ? "#ffffff" : "#4d4d4d", borderRadius: 9999, padding: "1px 8px", fontSize: 11, fontWeight: 700 }}>{n.badge}</span> : null}
              </div>
            ))}
          </nav>

          <div style={{ padding: "12px", borderTop: "1px solid #ebebeb", display: "flex", flexDirection: "column", gap: 4 }}>
            <div className="nav-item" onClick={() => setIsLocked(true)} style={{ color: "#171717", fontWeight: 600 }}>
              <Icon d={ic.lock} size={16} /><span>Lock Wallet 🔒</span>
            </div>
            <div className="nav-item" onClick={() => { localStorage.clear(); navigate("/login"); }} style={{ color: "#ee0000", fontWeight: 600 }}>
              <Icon d={ic.logout} size={16} /><span>Sign Out</span>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="main-area">
          <header className="top-bar">
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#171717", flex: 1, letterSpacing: "-0.3px" }}>
              {navItems.find(n => n.id === tab)?.label || "Home"}
            </h2>
            
            {/* Mobile Balance Quick Display */}
            <div className="md:hidden" style={{ display: "flex", alignItems: "center", background: "#f5f5f5", padding: "4px 10px", borderRadius: 9999, fontSize: 13, fontWeight: 700, color: "#171717", fontFamily: "'JetBrains Mono', monospace", marginRight: 6 }}>
              {fmt(user.bankbalance)}
            </div>

            <button className="btn btn-outline btn-sm" style={{ padding: "7px 10px", borderRadius: 10 }} title="Lock Wallet" onClick={() => setIsLocked(true)}>
              <Icon d={ic.lock} size={15} />
            </button>
            <button className="btn btn-outline btn-sm" style={{ padding: "7px 10px", borderRadius: 10 }} title="Refresh Data" onClick={loadAll}>
              <Icon d="M23 4v6h-6 M1 20v-6h6 M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" size={14} />
            </button>
            <button className="btn btn-outline btn-sm" style={{ padding: "7px 10px", borderRadius: 10, position: "relative" }} onClick={() => setTab("NOTIFS")}>
              <Icon d={ic.bell} size={15} />
              {unreadN > 0 && <span style={{ position: "absolute", top: 4, right: 4, width: 8, height: 8, background: "#ee0000", borderRadius: "50%", border: "2px solid #fff" }} />}
            </button>
          </header>

          <main className="page-content">
            {liveToast && (
              <div
                className="anim-card"
                onClick={() => { if (liveToast.targetTab) setTab(liveToast.targetTab); setLiveToast(null); }}
                style={{
                  position: "fixed",
                  top: 72,
                  right: 20,
                  zIndex: 90,
                  maxWidth: 360,
                  background: "rgba(15, 23, 42, 0.94)",
                  backdropFilter: "blur(12px)",
                  color: "#ffffff",
                  border: "1px solid rgba(59, 130, 246, 0.45)",
                  borderRadius: 14,
                  padding: "12px 16px",
                  boxShadow: "0 14px 36px rgba(15, 23, 42, 0.25)",
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 4 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#93c5fd" }}>{liveToast.title}</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <button type="button" onClick={e => { e.stopPropagation(); togglePopups(false); }} title="Mute notification popups" style={{ background: "rgba(255,255,255,0.1)", border: "none", color: "#cbd5e1", cursor: "pointer", fontSize: 10.5, padding: "2px 7px", borderRadius: 9999, fontWeight: 600 }}>Mute</button>
                    <button type="button" onClick={e => { e.stopPropagation(); setLiveToast(null); }} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: 13, padding: 0 }}>✕</button>
                  </div>
                </div>
                <div style={{ fontSize: 12.5, color: "#e2e8f0", lineHeight: 1.45 }}>{liveToast.message}</div>
              </div>
            )}
            <div key={tab} className="tab-enter">
              {tab === "HOME" && <WalletSummary user={user} userId={myUserId} transactions={transactions} open={open} setTopup={setTopup} setTab={setTab} fmt={fmt} Icon={Icon} ic={ic} />}
              {tab === "SEND" && <SendMoneyForm sendForm={sendForm} setSend={setSend} handleSend={handleSend} txnState={txnState} StatusBar={StatusBar} users={users} searchQ={searchQ} setSearch={setSearch} />}
              {tab === "LOANS" && <LoansSection loans={loans} user={user} userId={myUserId} open={open} handleReject={handleRejectLoan} fmt={fmt} Icon={Icon} ic={ic} />}
              {tab === "HISTORY" && <HistorySection transactions={transactions} user={user} userId={myUserId} open={open} fmt={fmt} />}
              {tab === "NOTIFS" && <NotificationsSection notifications={notifications} unreadN={unreadN} auth={auth} loadAll={loadAll} Icon={Icon} ic={ic} />}
              {tab === "SETTINGS" && <SettingsSection user={user} auth={auth} loadAll={loadAll} popupsEnabled={popupsEnabled} togglePopups={togglePopups} />}
            </div>
          </main>

          {/* Mobile Bottom Navigation Bar (<768px) */}
          <nav className="mobile-bottom-nav">
            {navItems.map(n => (
              <button
                key={n.id}
                type="button"
                className={`mobile-nav-btn ${tab === n.id ? "active" : ""}`}
                onClick={() => setTab(n.id)}
              >
                <div style={{ position: "relative" }}>
                  <Icon d={ic[n.icon]} size={20} />
                  {n.badge ? <span style={{ position: "absolute", top: -4, right: -8, background: "#ee0000", color: "#fff", borderRadius: "50%", width: 15, height: 15, fontSize: 9, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>{n.badge}</span> : null}
                </div>
                <span>{n.id === "NOTIFS" ? "Alerts" : n.id === "LOANS" ? "Loans" : n.label.split(" ")[0]}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      <DashboardModals
        modal={modal} modalData={modalData} close={close} rzpCfg={rzpCfg} user={user} userId={myUserId}
        topupAmt={topupAmt} setTopup={setTopup} handleTopup={handleTopup} handleDemoTopup={handleDemoTopup}
        handleLoan={handleLoan} handleAccept={handleAccept} handleForeclose={handleForeclose}
        handleNegotiate={handleNegotiate}
        loanForm={loanForm} setLoan={setLoan} loanCalc={loanCalc}
        negotiateForm={negotiateForm} setNegotiate={setNegotiate} negotiateCalc={negotiateCalc}
        pinInput={pinInput} setPin={setPin}
        txnState={txnState} StatusBar={StatusBar} fmt={fmt} Icon={Icon} ic={ic}
      />
    </>
  );
}
