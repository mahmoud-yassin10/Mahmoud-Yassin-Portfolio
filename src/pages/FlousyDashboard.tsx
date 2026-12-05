import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Check,
  ChevronDown,
  CircleAlert,
  Download,
  Eye,
  Flag,
  GraduationCap,
  Inbox,
  LogIn,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Coins,
  MousePointerClick,
  Smartphone,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { flousyAuth, isFlousyFirebaseConfigured } from "@/lib/flousyFirebase";
import { FUNNEL_EVENTS, isFlousyAdmin, loadAiGatewayControls, loadAiGatewayStatus, loadBillingControls, loadDailyTotals, loadLiveDashboardData, loadPlatformStats, recountPlatformStats, resolveSmsFalseDetections, reviewSmsFalseDetection, reviewStudentVerification, saveAiGatewayControls, saveBillingControls, type AiGatewayControls, type AiGatewayStatus, type AnalyticsEvent, type BillingControls, type ChatTierControls, type DailyTotals, type PlatformStats, type DashboardData, type FeedbackItem, type SmsFalseDetectionItem, type StudentVerificationItem } from "@/lib/flousyAnalytics";
import { buildFunnel, changeText, errorRows, featureRows, flowRows, northStar, readable, retention, screenRows, splitPeriods, total } from "@/lib/flousyMetrics";
import FlousyCreatorsPanel from "@/components/FlousyCreatorsPanel";
import AnimatedBackground from "@/components/AnimatedBackground";
import ThemeToggle from "@/components/ThemeToggle";

const accent = "#a4f26d";
const violet = "#9a8cff";
const orange = "#ffb86b";
const cyan = "#67d5ff";

/** A short, non-reversible label for the event stream. Full ids stay out of the overview. */
function shortPerson(uid?: string) {
  if (!uid || uid === "anonymous") return "Visitor";
  return `Person ${uid.slice(0, 5)}`;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatCompact(value: number) {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
}

function viewLabel(view: string) {
  if (view === "overview") return "Control room";
  if (view === "funnel") return "Funnel & retention";
  if (view === "students") return "Student verification";
  if (view === "sms") return "False SMS detections";
  if (view === "plans") return "Plans & trials";
  if (view === "creators") return "Creators & campaigns";
  if (view === "money") return "Usage & money";
  if (view === "friction") return "Where people struggle";
  return "Feedback inbox";
}

function viewTitle(view: string) {
  if (view === "overview") return "What is Flousy learning?";
  if (view === "funnel") return "The journey, end to end.";
  if (view === "students") return "Student pricing gate.";
  if (view === "sms") return "Parser misses.";
  if (view === "plans") return "What Free includes.";
  if (view === "creators") return "Who brings people in.";
  if (view === "money") return "What people track.";
  if (view === "friction") return "Slow screens, steps people leave.";
  return "Listen closely.";
}

function viewSubtitle(view: string) {
  if (view === "overview") return "A decision-ready view of acquisition, activation, and product health.";
  if (view === "funnel") return "See where people make it through—and where the product asks too much.";
  if (view === "students") return "Approve university emails and ID uploads that unlock student SKUs.";
  if (view === "sms") return "SMS text plus what Flousy captured when someone taps Not an expense or Report.";
  if (view === "plans") return "Change the monthly Free caps, or turn on Pro for everyone until a date.";
  if (view === "creators") return "Create invite codes for creators and campaigns, and see who joined and who got started.";
  if (view === "money") return "Transactions and money tracked across everyone, by currency, counted live as people use the app.";
  if (view === "friction") return "Which screens people stay on, and which step of setup they give up at.";
  return "Every note is a signal. Keep the useful ones close.";
}

function makeDemoData(): DashboardData {
  const now = new Date();
  const events: AnalyticsEvent[] = [];
  const sessions = Array.from({ length: 76 }, (_, index) => `demo-session-${index}`);
  sessions.forEach((sessionId, index) => {
    const day = new Date(now.getTime() - (index % 30) * 86400000 - (index % 8) * 3600000);
    const userEvents = ["store_visit"];
    if (index < 60) userEvents.push("install");
    if (index < 50) userEvents.push("sign_up_started");
    if (index < 43) userEvents.push("sign_up_completed");
    if (index < 37) userEvents.push("money_setup_started");
    if (index < 32) userEvents.push("money_setup_completed");
    if (index < 27) userEvents.push("first_transaction_added");
    if (index < 21) userEvents.push("first_plan_generated");
    if (index % 2 === 0) userEvents.push("sms_permission_viewed");
    if (index % 3 === 0) userEvents.push("sms_permission_accepted");
    if (index % 5 === 0) userEvents.push("day_1_return");
    if (index % 9 === 0) userEvents.push("day_7_return");
    userEvents.forEach((name, eventIndex) => events.push({
      id: `${sessionId}-${name}`,
      name,
      createdAt: new Date(day.getTime() + eventIndex * 900000),
      uid: `demo-user-${index}`,
      platform: index % 5 === 0 ? "web" : "android",
      appVersion: index % 4 === 0 ? "0.8.0 (testing)" : "0.7.4",
      locale: index % 3 === 0 ? "ar" : "en",
      sessionId,
    }));
  });
  const feedback: FeedbackItem[] = [
    { id: "f1", message: "The setup flow is clear, but I was unsure whether the reserve amount was saved.", category: "UX / confusing", createdAt: new Date(now.getTime() - 2 * 3600000), uid: "demo-user-11", status: "new" },
    { id: "f2", message: "SMS permission opens, then returns to the same screen on my Samsung device.", category: "Bug", createdAt: new Date(now.getTime() - 26 * 3600000), uid: "demo-user-22", hasPhotos: true, status: "reviewing" },
    { id: "f3", message: "Please add a way to quickly duplicate last month’s transactions.", category: "Idea", createdAt: new Date(now.getTime() - 4 * 86400000), uid: "demo-user-31", status: "resolved" },
  ];
  const studentVerifications: StudentVerificationItem[] = [
    { id: "s1", uid: "demo-user-11", status: "pending", method: "document", email: "student@example.edu", universityHint: "AUC", documentDownloadUrl: "https://placehold.co/600x400", createdAt: new Date(now.getTime() - 3 * 3600000) },
    { id: "s2", uid: "demo-user-22", status: "verified", method: "email", email: "name@guc.edu.eg", createdAt: new Date(now.getTime() - 2 * 86400000) },
  ];
  const smsFalseDetections: SmsFalseDetectionItem[] = [
    { id: "sms1", message: "False SMS detection (notification)", reportType: "not_an_expense", smsBody: "EGP 120.00 paid at STARBUCKS.", smsSender: "CIB", amount: 120, isExpense: true, merchant: "Starbucks", categoryId: "misc", correctedCategoryId: "", txnId: "demo-txn", origin: "notification", createdAt: new Date(now.getTime() - 5 * 3600000), uid: "demo-user-11", status: "new" },
    { id: "sms2", message: "SMS wrong category (edit_sheet)", reportType: "wrong_category", smsBody: "EGP 340.00 paid at TALABAT EGYPT.", smsSender: "NBE", amount: 340, isExpense: true, merchant: "Talabat", categoryId: "misc", correctedCategoryId: "food_delivery", txnId: "demo-txn-2", origin: "edit_sheet", createdAt: new Date(now.getTime() - 20 * 3600000), uid: "demo-user-22", status: "reviewing" },
  ];
  return { events, feedback, studentVerifications, smsFalseDetections, live: false };
}

function StatCard({ label, value, change, icon: Icon, tone = "green" }: { label: string; value: string; change: string; icon: typeof Users; tone?: string }) {
  return <div className="dashboard-stat">
    <div className={`dashboard-stat-icon ${tone}`}><Icon size={18} /></div>
    <div className="dashboard-stat-label">{label}</div>
    <div className="dashboard-stat-value">{value}</div>
    <div className="dashboard-stat-change">{change}</div>
  </div>;
}

function ChartCard({ title, eyebrow, children, className = "" }: { title: string; eyebrow?: string; children: React.ReactNode; className?: string }) {
  return <section className={`dashboard-card ${className}`}>
    <div className="dashboard-card-head"><div><div className="dashboard-eyebrow">{eyebrow}</div><h2>{title}</h2></div><ChevronDown size={16} className="text-slate-500" /></div>
    {children}
  </section>;
}

function LoginGate({ onLogin }: { onLogin: (user: User) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!flousyAuth) return;
    setLoading(true); setError("");
    try { const result = await signInWithEmailAndPassword(flousyAuth, email.trim(), password); onLogin(result.user); }
    catch { setError("That sign-in did not work. Check the account and try again."); }
    finally { setLoading(false); }
  };
  return <div className="dashboard-login"><AnimatedBackground /><div className="dashboard-login-orbit" />
    <div className="dashboard-login-panel"><div className="dashboard-login-head"><div className="dashboard-brand-mark"><Sparkles size={17} /> FLOUSY / PRIVATE</div><ThemeToggle /></div>
      <h1>Your operating picture.</h1><p>Owner analytics, feedback, and release signals in one quiet room.</p>
      <form onSubmit={submit} className="dashboard-login-form"><label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label><label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required /></label>{error && <div className="dashboard-error"><CircleAlert size={15} />{error}</div>}<button className="dashboard-primary-button" disabled={loading}>{loading ? "Checking access…" : "Enter dashboard"}<LogIn size={16} /></button></form>
      <div className="dashboard-login-foot"><ShieldCheck size={14} /> Access is restricted to approved Firebase accounts.</div>
    </div>
  </div>;
}

function exportCsv(events: AnalyticsEvent[]) {
  const rows = [["event", "created_at", "uid", "platform", "version", "locale"], ...events.map(e => [e.name, e.createdAt.toISOString(), e.uid ?? "", e.platform ?? "", e.appVersion ?? "", e.locale ?? ""])];
  const blob = new Blob([rows.map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "flousy-analytics.csv"; anchor.click(); URL.revokeObjectURL(url);
}

function exportSmsCsv(items: SmsFalseDetectionItem[], unresolvedOnly: boolean) {
  const filtered = unresolvedOnly ? items.filter(item => item.status !== "resolved") : items;
  const rows = [
    ["created_at", "report_type", "status", "uid", "merchant", "sender", "amount", "category", "corrected_category", "sms_body", "undone_by_user"],
    ...filtered.map(item => [
      item.createdAt.toISOString(),
      item.reportType,
      item.status ?? "new",
      item.uid ?? "",
      item.merchant,
      item.smsSender,
      item.amount != null ? String(item.amount) : "",
      item.categoryId,
      item.correctedCategoryId,
      item.smsBody,
      item.undone ? "yes" : "",
    ]),
  ];
  const blob = new Blob([rows.map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `flousy-sms-reports-${unresolvedOnly ? "unfinished" : "all"}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

// "legacy" means the report predates the reportType field (added with the
// wrong-category flow) — it's not known to be either kind, so it gets its
// own neutral label instead of defaulting into "Not an expense".
function smsReportTag(reportType: SmsFalseDetectionItem["reportType"]): { label: string; tone: "idea" | "bug" | "ux" } {
  if (reportType === "wrong_category") return { label: "Wrong category", tone: "idea" };
  if (reportType === "not_an_expense") return { label: "Not an expense", tone: "bug" };
  return { label: "Legacy report", tone: "ux" };
}

function BillingPanel({ live }: { live: boolean }) {
  const [form, setForm] = useState<BillingControls | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState("");

  useEffect(() => {
    let cancelled = false;
    void loadBillingControls().then((value) => {
      if (!cancelled) setForm(value);
    }).catch(() => {
      if (!cancelled) setSaved("Could not load the current caps.");
    });
    return () => { cancelled = true; };
  }, []);

  const setNumber = (key: keyof BillingControls, raw: string) => {
    const n = Math.max(0, Math.floor(Number(raw) || 0));
    setForm((current) => current ? { ...current, [key]: n } : current);
  };

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setSaved("");
    try {
      if (live) await saveBillingControls(form);
      setSaved(live ? "Saved. The app picks this up on the next plan or voice check." : "Preview only — connect Firebase to save.");
    } catch {
      setSaved("Save failed. Your account needs the owner role, and Firestore rules must allow it.");
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <ChartCard title="Free plan" eyebrow="Loading"><p>Loading current caps…</p></ChartCard>;

  const fields: Array<[keyof BillingControls, string, string]> = [
    ["planGenerate", "Plan generations / month", "How many AI plans a Free account can create."],
    ["planReevaluate", "Plan re-checks / month", "How many times a Free account can re-check an existing plan."],
    ["canISpend", "Can I Spend / month", "Asks against the month before it stops."],
    ["voiceCloud", "Cloud voice / month", "After this, voice stays on the phone."],
  ];

  return <div className="dashboard-grid dashboard-grid-main">
    <ChartCard title="Monthly Free caps" eyebrow="app_config / billing" className="dashboard-chart-large">
      <div className="dashboard-feedback-list">
        {fields.map(([key, label, hint]) => <label key={key} className="dashboard-feedback-item" style={{ display: "grid", gap: 6 }}>
          <strong>{label}</strong>
          <span>{hint}</span>
          <input type="number" min={0} value={String(form[key])} onChange={(event) => setNumber(key, event.target.value)} />
        </label>)}
        <button className="dashboard-primary-button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save caps"}</button>
        {saved && <p>{saved}</p>}
      </div>
    </ChartCard>
    <ChartCard title="Free trial of Pro" eyebrow="Everyone, until a date">
      <div className="dashboard-feedback-list">
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={form.launchProEnabled} onChange={(event) => setForm({ ...form, launchProEnabled: event.target.checked })} />
          Pro for everyone until the end date
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          <span>Ends on</span>
          <input type="date" value={form.launchProEndsAt} onChange={(event) => setForm({ ...form, launchProEndsAt: event.target.value })} />
        </label>
        <p>While this is on, Free limits are skipped and the profile chip says Free trial. Turn it off, or let the date pass, and people go back to Free.</p>
        <button className="dashboard-primary-button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save trial"}</button>
      </div>
    </ChartCard>
  </div>;
}

function AiGatewayPanel({ live }: { live: boolean }) {
  const [form, setForm] = useState<AiGatewayControls | null>(null);
  const [status, setStatus] = useState<AiGatewayStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState("");

  useEffect(() => {
    let cancelled = false;
    void loadAiGatewayControls().then((value) => { if (!cancelled) setForm(value); }).catch(() => { if (!cancelled) setSaved("Could not load the AI limits."); });
    void loadAiGatewayStatus().then((value) => { if (!cancelled) setStatus(value); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const num = (raw: string) => Math.max(0, Number(raw) || 0);
  const setTop = (key: keyof AiGatewayControls, raw: string) => setForm((c) => c ? { ...c, [key]: num(raw) } : c);
  const setTier = (tier: "chatFree" | "chatPro", key: keyof ChatTierControls, raw: string) =>
    setForm((c) => c ? { ...c, [tier]: { ...c[tier], [key]: num(raw) } } : c);
  const setFair = (key: keyof AiGatewayControls["proFairUse"], raw: string) =>
    setForm((c) => c ? { ...c, proFairUse: { ...c.proFairUse, [key]: Math.floor(num(raw)) } } : c);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setSaved("");
    try {
      if (live) await saveAiGatewayControls(form);
      setSaved(live ? "Saved. The AI picks this up within a minute." : "Preview only. Connect Firebase to save.");
    } catch {
      setSaved("Save failed. Your account needs the owner role, and Firestore rules must allow it.");
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <ChartCard title="AI limits" eyebrow="Loading"><p>Loading the current AI limits…</p></ChartCard>;

  const spent = status?.paidSpentUsd ?? 0;
  const ceiling = form.paidMonthlyCeilingUsd;
  const pct = ceiling > 0 ? Math.min(100, Math.round((spent / ceiling) * 100)) : 100;
  const field = (label: string, hint: string, value: number, onChange: (raw: string) => void, step = 1) => (
    <label key={label} className="dashboard-feedback-item" style={{ display: "grid", gap: 6 }}>
      <strong>{label}</strong>
      <span>{hint}</span>
      <input type="number" min={0} step={step} value={String(value)} onChange={(event) => onChange(event.target.value)} />
    </label>
  );

  return <div className="dashboard-grid dashboard-grid-main" style={{ marginTop: 18 }}>
    <ChartCard title="Paid key spending" eyebrow="Gemini, this month" className="dashboard-chart-large">
      <div className="dashboard-feedback-list">
        <div className="dashboard-feedback-item" style={{ display: "grid", gap: 8 }}>
          <strong>${spent.toFixed(2)} of ${ceiling.toFixed(2)} estimated</strong>
          <div className="dashboard-funnel-track"><div style={{ width: `${pct}%` }} /></div>
          <span>{status ? `${status.paidCalls} paid calls in ${status.month}. This is an estimate; Google Cloud billing is the source of truth.` : "No paid calls recorded yet."}</span>
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={form.paidEnabled} onChange={(event) => setForm({ ...form, paidEnabled: event.target.checked })} />
          Allow the paid key (Pro requests only, when both free keys are busy)
        </label>
        {field("Monthly ceiling (USD)", "Once the estimate reaches this, the paid key stops for the month and requests wait or fail politely.", form.paidMonthlyCeilingUsd, (raw) => setTop("paidMonthlyCeilingUsd", raw), 0.5)}
        {status && status.keys.length > 0 && <div className="dashboard-feedback-item">
          <strong>Keys right now</strong>
          {status.keys.map((k) => <p key={k.id} style={{ margin: "6px 0 0" }}>{k.id}: {k.restingUntil ? `resting until ${k.restingUntil.toLocaleTimeString()}` : "ready"} · {k.minuteCount} this minute · {k.dayCount} today</p>)}
        </div>}
      </div>
    </ChartCard>
    <ChartCard title="Free keys and the waiting line" eyebrow="Keep under Google's limits">
      <div className="dashboard-feedback-list">
        {field("Requests per minute, per free key", "Google's free allowance is the ceiling. Stay below it.", form.freeKeyRpm, (raw) => setTop("freeKeyRpm", raw))}
        {field("Requests per day, per free key", "Resets at midnight Pacific time.", form.freeKeyRpd, (raw) => setTop("freeKeyRpd", raw))}
        {field("Rest after a rate-limit error (seconds)", "How long a key is skipped after Google refuses it.", form.keyCooldownSec, (raw) => setTop("keyCooldownSec", raw))}
        {field("Chat waits up to (ms)", "When every free key is busy, chat waits this long before saying it is busy.", form.maxWaitInteractiveMs, (raw) => setTop("maxWaitInteractiveMs", raw))}
        {field("Plans and voice wait up to (ms)", "The same, for plan generation and voice.", form.maxWaitBackgroundMs, (raw) => setTop("maxWaitBackgroundMs", raw))}
      </div>
    </ChartCard>
    <ChartCard title="Free chat" eyebrow="Cooldown and daily cap">
      <div className="dashboard-feedback-list">
        {field("Seconds between messages", "A free user must wait this long between two messages.", form.chatFree.cooldownSec, (raw) => setTier("chatFree", "cooldownSec", raw))}
        {field("Messages per day", "Counted per Cairo day.", form.chatFree.dailyCap, (raw) => setTier("chatFree", "dailyCap", raw))}
        {field("Longest reply (tokens)", "Caps how long a free reply can be.", form.chatFree.maxOutputTokens, (raw) => setTier("chatFree", "maxOutputTokens", raw))}
      </div>
    </ChartCard>
    <ChartCard title="Pro fair use" eyebrow="What unlimited means">
      <div className="dashboard-feedback-list">
        {field("Chat: seconds between messages", "A short gap, so a stuck button cannot flood the AI.", form.chatPro.cooldownSec, (raw) => setTier("chatPro", "cooldownSec", raw))}
        {field("Chat: messages per minute", "0 turns this limit off.", form.chatPro.perMinute, (raw) => setTier("chatPro", "perMinute", raw))}
        {field("Chat: messages per day", "Far above normal use.", form.chatPro.dailyCap, (raw) => setTier("chatPro", "dailyCap", raw))}
        {field("Chat: longest reply (tokens)", "Caps how long a Pro reply can be.", form.chatPro.maxOutputTokens, (raw) => setTier("chatPro", "maxOutputTokens", raw))}
        {field("Plan generations / month", "Pro fair-use ceiling.", form.proFairUse.planGenerate, (raw) => setFair("planGenerate", raw))}
        {field("Plan re-checks / month", "Pro fair-use ceiling.", form.proFairUse.planReevaluate, (raw) => setFair("planReevaluate", raw))}
        {field("Can I Spend / month", "Pro fair-use ceiling.", form.proFairUse.canISpend, (raw) => setFair("canISpend", raw))}
        {field("Cloud voice / month", "After this, voice stays on the phone.", form.proFairUse.voiceCloud, (raw) => setFair("voiceCloud", raw))}
        <button className="dashboard-primary-button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save AI limits"}</button>
        {saved && <p>{saved}</p>}
      </div>
    </ChartCard>
  </div>;
}

const fmtMoney = (value: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(Math.round(value));
const fmtUsd = (value: number) => new Intl.NumberFormat("en", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);

function MoneyPanel({ live, daily, days }: { live: boolean; daily: DailyTotals[]; days: number }) {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!live) return;
    try { setStats(await loadPlatformStats()); setLoadError(""); }
    catch { setLoadError("Could not read the totals. Your account needs the owner role."); }
  }, [live]);
  useEffect(() => { void load(); }, [load]);

  const recount = async () => {
    setBusy(true); setMessage("");
    try { await recountPlatformStats(); await load(); setMessage("Recounted from the real data."); }
    catch { setMessage("Recount failed. It can take several minutes on a large database; try again."); }
    finally { setBusy(false); }
  };

  const periods = splitPeriods(daily, days);
  const dau = periods.current.length ? periods.current.reduce((n, d) => n + d.activeUsers, 0) / periods.current.length : 0;
  const features = featureRows(periods.current);
  const currencies = stats ? Object.entries(stats.byCurrency).sort((a, b) => b[1].count - a[1].count) : [];

  if (!live) return <ChartCard title="Usage & money" eyebrow="Preview"><p>Connect Firebase to see the real totals.</p></ChartCard>;

  return <>
    <div className="dashboard-feedback-summary">
      <StatCard label="Transactions tracked" value={stats ? formatCompact(stats.transactionCount) : "—"} change={stats ? `${formatCompact(stats.transferLegCount)} are legs of moves between a person's own accounts` : loadError || "Loading"} icon={Coins} tone="violet" />
      <StatCard label="Money tracked (US dollars)" value={stats ? fmtUsd(stats.moneyTrackedUsdEst) : "—"} change={stats ? `${fmtUsd(stats.expenseTrackedUsdEst)} spent · ${fmtUsd(stats.incomeTrackedUsdEst)} earned` : "Estimate at the rate when recorded"} icon={Coins} tone="cyan" />
      <StatCard label="Active people per day" value={dau ? dau.toFixed(1) : "—"} change={periods.current.length ? `Average over ${periods.current.length} days of data` : "Counted from the next app update"} icon={Users} />
    </div>
    <ChartCard title="By currency" eyebrow="Counted in each person's own currency">
      {currencies.length === 0 ? <div className="dashboard-empty"><Coins size={24}/><strong>No totals yet.</strong><span>Press Recount once to build them from existing data. They then update on their own as people use the app.</span></div> : <div className="dashboard-event-table">
        <div className="dashboard-event-row dashboard-event-head" style={{ gridTemplateColumns: "1fr 1fr 1.2fr 1.2fr" }}><span>Currency</span><span>Transactions</span><span>Spent</span><span>Earned</span></div>
        {currencies.map(([code, c]) => <div className="dashboard-event-row" style={{ gridTemplateColumns: "1fr 1fr 1.2fr 1.2fr" }} key={code}><span>{code}</span><span>{fmtMoney(c.count)}</span><span>{fmtMoney(c.expense)} {code}</span><span>{fmtMoney(c.income)} {code}</span></div>)}
      </div>}
      <p style={{ marginTop: 12, opacity: .75 }}>Moves between a person's own accounts are left out of spent and earned. The dollar figure converts each amount at the rate when it was recorded, so it is an estimate{stats && stats.unconvertedTxnCount > 0 ? `; ${fmtMoney(stats.unconvertedTxnCount)} transactions in a currency with no rate are not in it` : ""}.</p>
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8 }}>
        <button className="dashboard-secondary-button" disabled={busy} onClick={() => void recount()}>{busy ? "Recounting…" : "Recount from real data"}</button>
        {stats?.backfilledAt && <span style={{ opacity: .7 }}>Last recount {stats.backfilledAt.toLocaleDateString()}</span>}
        {message && <span>{message}</span>}
      </div>
    </ChartCard>
    <div className="dashboard-grid dashboard-grid-main" style={{ marginTop: 18 }}>
      <ChartCard title="Also tracked" eyebrow="Across everyone">
        <div className="dashboard-signal-stack">
          <div><span>Plans</span><strong>{stats ? formatCompact(stats.planCount) : "—"}</strong></div>
          <div><span>Goals</span><strong>{stats ? formatCompact(stats.goalCount) : "—"}</strong></div>
          <div><span>Subscriptions</span><strong>{stats ? formatCompact(stats.subscriptionCount) : "—"}</strong></div>
          <div><span>Installment plans</span><strong>{stats ? formatCompact(stats.installmentCount) : "—"}</strong></div>
          <div><span>Debts</span><strong>{stats ? formatCompact(stats.debtInstrumentCount) : "—"}</strong></div>
          <div><span>People counted</span><strong>{stats ? formatCompact(stats.usersScanned) : "—"}</strong></div>
        </div>
      </ChartCard>
      <ChartCard title="Features used" eyebrow={`Last ${days} days`}>
        {features.length === 0 ? <div className="dashboard-empty"><MousePointerClick size={24}/><strong>Nothing yet.</strong><span>Feature use is counted from the next app update.</span></div> : <div className="dashboard-signal-stack">
          {features.slice(0, 10).map((f) => <div key={f.feature}><span>{f.label}</span><strong>{formatCompact(f.count)}</strong></div>)}
        </div>}
      </ChartCard>
    </div>
  </>;
}

const fmtSec = (value: number | null) => value === null ? "—" : value < 60 ? `${value.toFixed(0)}s` : `${(value / 60).toFixed(1)}m`;

function FrictionPanel({ live, daily, days }: { live: boolean; daily: DailyTotals[]; days: number }) {
  const periods = splitPeriods(daily, days);
  const screens = screenRows(periods.current);
  const flows = flowRows(periods.current);
  const errors = errorRows(periods.current);
  const since = daily.length ? daily[0].day : null;

  if (!live) return <ChartCard title="Where people struggle" eyebrow="Preview"><p>Connect Firebase to see the real numbers.</p></ChartCard>;
  if (!daily.length) return <ChartCard title="Where people struggle" eyebrow="Waiting for data"><div className="dashboard-empty"><MousePointerClick size={24}/><strong>No screen data yet.</strong><span>Screen and step tracking ships in the next app update. Numbers appear here as people use it.</span></div></ChartCard>;

  return <>
    {since && <p style={{ margin: "0 0 14px", opacity: .75 }}>Counting since {since}. A step with fewer than 5 visits is not rated yet.</p>}
    {flows.length === 0 ? null : flows.map((flow) => <ChartCard key={flow.flow} title={flow.label} eyebrow={`${flow.started} started · ${flow.finished} finished${flow.started ? ` · ${Math.round((flow.finished / flow.started) * 100)}% finish` : ""}`}>
      {flow.worst && <p style={{ margin: "0 0 12px" }}><strong>Hardest step:</strong> {flow.worst.label}, where {Math.round((flow.worst.dropRate ?? 0) * 100)}% of the people who reach it leave ({flow.worst.abandoned} of {flow.worst.views}).</p>}
      <div className="dashboard-event-table">
        <div className="dashboard-event-row dashboard-event-head" style={{ gridTemplateColumns: "1.6fr .7fr .8fr .8fr .8fr .8fr" }}><span>Step</span><span>Reached</span><span>Left here</span><span>Skipped</span><span>Errors</span><span>Avg time</span></div>
        {flow.steps.map((row) => <div className="dashboard-event-row" style={{ gridTemplateColumns: "1.6fr .7fr .8fr .8fr .8fr .8fr" }} key={row.step}>
          <span>{row.label}</span><span>{row.views}</span>
          <span style={{ color: row.dropRate !== null && row.dropRate >= 0.25 ? "#ff9d91" : undefined }}>{row.abandoned}{row.dropRate !== null ? ` (${Math.round(row.dropRate * 100)}%)` : ""}</span>
          <span>{row.skipped}</span><span>{row.errors}</span><span style={{ color: row.avgSec !== null && row.avgSec > 90 ? "#f5cc91" : undefined }}>{fmtSec(row.avgSec)}</span>
        </div>)}
      </div>
    </ChartCard>)}
    <ChartCard title="Screens" eyebrow="Visits and how long people stay">
      {screens.length === 0 ? <div className="dashboard-empty"><MousePointerClick size={24}/><strong>No screens counted yet.</strong></div> : <div className="dashboard-event-table">
        <div className="dashboard-event-row dashboard-event-head" style={{ gridTemplateColumns: "2fr 1fr 1fr" }}><span>Screen</span><span>Visits</span><span>Average time</span></div>
        {screens.map((row) => <div className="dashboard-event-row" style={{ gridTemplateColumns: "2fr 1fr 1fr" }} key={row.screen}><span>{row.label}</span><span>{formatCompact(row.views)}</span><span>{fmtSec(row.avgSec)}</span></div>)}
      </div>}
    </ChartCard>
    {errors.length > 0 && <ChartCard title="Errors people hit" eyebrow="By screen">
      <div className="dashboard-event-table">
        <div className="dashboard-event-row dashboard-event-head" style={{ gridTemplateColumns: "1.4fr 1.6fr .6fr" }}><span>Screen</span><span>What went wrong</span><span>Times</span></div>
        {errors.map((row) => <div className="dashboard-event-row" style={{ gridTemplateColumns: "1.4fr 1.6fr .6fr" }} key={`${row.screen}-${row.code}`}><span>{row.label}</span><span>{readable(row.code)}</span><span>{row.count}</span></div>)}
      </div>
    </ChartCard>}
  </>;
}

const FlousyDashboard = () => {
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<DashboardData>(() => makeDemoData());
  const [days, setDays] = useState(30);
  const [activeView, setActiveView] = useState<"overview" | "funnel" | "feedback" | "students" | "sms" | "plans" | "creators" | "money" | "friction">("overview");
  const [selectedEvent, setSelectedEvent] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [students, setStudents] = useState<StudentVerificationItem[]>([]);
  const [daily, setDaily] = useState<DailyTotals[]>([]);
  const [smsReports, setSmsReports] = useState<SmsFalseDetectionItem[]>([]);
  const [studentBusyId, setStudentBusyId] = useState("");
  // Defaults to unfinished-only so an export doesn't re-surface reports
  // already dealt with.
  const [smsExportUnresolvedOnly, setSmsExportUnresolvedOnly] = useState(true);
  // Open by default: reports already dealt with stay out of the way.
  const [smsFilter, setSmsFilter] = useState<"open" | "resolved" | "all">("open");
  const [smsNotes, setSmsNotes] = useState<Record<string, string>>({});
  const [smsBusyId, setSmsBusyId] = useState("");

  useEffect(() => {
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    const icon = document.createElement("link");
    icon.rel = "icon"; icon.type = "image/png"; icon.href = "/images/flousy/logo.png";
    links.forEach((link) => link.remove());
    document.head.appendChild(icon);
    return () => { icon.remove(); links.forEach((link) => document.head.appendChild(link)); };
  }, []);

  useEffect(() => { if (flousyAuth) return onAuthStateChanged(flousyAuth, setUser); return undefined; }, []);
  useEffect(() => { setFeedback(data.feedback); }, [data.feedback]);
  useEffect(() => { setStudents(data.studentVerifications); }, [data.studentVerifications]);
  useEffect(() => { setSmsReports(data.smsFalseDetections); }, [data.smsFalseDetections]);

  const refresh = useCallback(async () => {
    if (!isFlousyFirebaseConfigured || !user) return;
    setLoading(true); setNotice("");
    try {
      if (!(await isFlousyAdmin(user.uid))) { setAccessDenied(true); return; }
      setData(await loadLiveDashboardData(days));
      // Running totals for twice the window, so each period can be compared with the one before.
      try { setDaily(await loadDailyTotals(days * 2)); } catch { setDaily([]); }
    }
    catch { setNotice("Live data could not be loaded. Check Firestore indexes, rules, and the Firebase connection, then refresh."); setData({ events: [], feedback: [], studentVerifications: [], smsFalseDetections: [], live: true }); }
    finally { setLoading(false); }
  }, [days, user]);
  useEffect(() => { if (user) void refresh(); }, [user, refresh]);

  const events = useMemo(() => data.events.filter(event => selectedEvent === "all" || event.name === selectedEvent), [data.events, selectedEvent]);
  // People, not events, and never the shared "anonymous" bucket that site visits use.
  const uniqueUsers = useMemo(() => new Set(data.events.map(e => e.uid).filter(uid => uid && uid !== "anonymous")).size, [data.events]);
  const periods = useMemo(() => splitPeriods(daily, days), [daily, days]);
  // Running totals when they exist for the window, otherwise the loaded events.
  const counted = (names: string[]) => periods.current.length ? total(periods.current, names) : data.events.filter(e => names.includes(e.name)).length;
  const avgDaily = periods.current.length ? periods.current.reduce((n, d) => n + d.activeUsers, 0) / periods.current.length : null;
  const installs = data.events.filter(e => e.name === "install").length;
  const completed = data.events.filter(e => e.name === "sign_up_completed").length;
  const plans = useMemo(() => buildFunnel(data.events).find(s => s.name === "first_plan")?.count ?? 0, [data.events]);
  const portfolioVisits = data.events.filter(e => e.name === "portfolio_visit").length;
  const portfolioSessions = new Set(data.events.filter(e => e.name === "portfolio_visit").map(e => e.sessionId).filter(Boolean)).size;
  const trend = useMemo(() => Array.from({ length: 14 }, (_, index) => { const date = new Date(Date.now() - (13 - index) * 86400000); const key = dateKey(date); const dayEvents = data.events.filter(e => dateKey(e.createdAt) === key); return { date: date.toLocaleDateString("en", { weekday: "short" }), visits: dayEvents.filter(e => e.name === "store_visit").length, installs: dayEvents.filter(e => e.name === "install").length, active: new Set(dayEvents.map(e => e.uid).filter(Boolean)).size }; }), [data.events]);
  const funnel = useMemo(() => buildFunnel(data.events), [data.events]);
  const star = useMemo(() => northStar(data.events), [data.events]);
  const returns = useMemo(() => retention(data.events, days), [data.events, days]);
  const pct = (value: number | null) => value == null ? "—" : `${Math.round(value * 100)}%`;
  const platforms = useMemo(() => ["android", "web", "ios"].map(name => ({ name, value: Math.round((data.events.filter(e => e.platform === name).length / Math.max(1, data.events.length)) * 100) })).filter(item => item.value), [data.events]);
  const platformData = useMemo(() => platforms.length ? platforms : data.live ? [] : [{ name: "android", value: 68 }, { name: "web", value: 25 }, { name: "ios", value: 7 }], [data.live, platforms]);
  const eventRows = useMemo(() => [...events].sort((a, b) => b.createdAt.valueOf() - a.createdAt.valueOf()).slice(0, 12), [events]);
  const filteredFeedback = feedback.filter(item => `${item.message} ${item.category ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  const filteredStudents = students.filter(item => `${item.uid} ${item.email ?? ""} ${item.universityHint ?? ""} ${item.status}`.toLowerCase().includes(search.toLowerCase()));
  const pendingStudents = students.filter(item => item.status === "pending").length;
  const filteredSms = smsReports
    .filter(item => smsFilter === "all" ? true : smsFilter === "resolved" ? item.status === "resolved" : item.status !== "resolved")
    .filter(item => `${item.smsBody} ${item.smsSender} ${item.merchant} ${item.origin} ${item.uid ?? ""} ${item.message}`.toLowerCase().includes(search.toLowerCase()));
  const newSmsCount = smsReports.filter(item => item.status !== "resolved").length;
  const resolvedSmsCount = smsReports.length - newSmsCount;

  const resolveAllOpenSms = async () => {
    const open = smsReports.filter(item => item.status !== "resolved");
    if (!open.length) return;
    if (!window.confirm(`Mark ${open.length} open report${open.length === 1 ? "" : "s"} as resolved? Each reporter will be told in the app.`)) return;
    const note = (window.prompt("Optional note shown to the users (leave empty to skip):") ?? "").trim();
    setSmsBusyId("all");
    try {
      await resolveSmsFalseDetections(open.map(item => item.id), note);
      const ids = new Set(open.map(item => item.id));
      setSmsReports(current => current.map(row => ids.has(row.id) ? { ...row, status: "resolved", resolutionNote: note || undefined } : row));
    } catch {
      setNotice("Could not resolve all reports. Refresh and try again.");
    } finally {
      setSmsBusyId("");
    }
  };

  const markSms = async (item: SmsFalseDetectionItem, status: SmsFalseDetectionItem["status"], note?: string) => {
    const next = status ?? "new";
    setSmsReports(current => current.map(row => row.id === item.id ? { ...row, status: next, resolutionNote: next === "resolved" ? (note?.trim() || undefined) : undefined } : row));
    if (!data.live) return;
    try {
      await reviewSmsFalseDetection({ inboxId: item.id, status: next, note });
    } catch {
      setNotice("Could not update the SMS report status.");
    }
  };

  const reviewStudent = async (item: StudentVerificationItem, status: "verified" | "rejected") => {
    if (!user) return;
    let rejectionReason: string | undefined;
    if (status === "rejected") {
      rejectionReason = window.prompt("Rejection reason (optional)") ?? undefined;
    }
    setStudentBusyId(item.id);
    try {
      if (data.live) {
        await reviewStudentVerification({
          inboxId: item.id,
          uid: item.uid,
          status,
          rejectionReason,
          reviewerUid: user.uid,
        });
      }
      setStudents(current => current.map(row => row.id === item.id ? {
        ...row,
        status,
        rejectionReason: status === "rejected" ? (rejectionReason ?? "") : undefined,
        reviewedAt: new Date(),
        reviewedBy: user.uid,
      } : row));
    } catch {
      setNotice("Could not update student verification. Check Firestore rules and try again.");
    } finally {
      setStudentBusyId("");
    }
  };

  if (isFlousyFirebaseConfigured && !user) return <LoginGate onLogin={setUser} />;
  if (accessDenied) return <div className="dashboard-login"><AnimatedBackground /><div className="dashboard-login-panel"><div className="dashboard-login-head"><div className="dashboard-brand-mark"><ShieldCheck size={17} /> FLOUSY / PRIVATE</div><ThemeToggle /></div><h1>Access denied.</h1><p>This account is authenticated but is not provisioned as a Flousy owner. Add its UID to <code>admin_users</code> in Firestore.</p><button className="dashboard-primary-button" onClick={() => flousyAuth && signOut(flousyAuth)}>Sign out <LogOut size={16} /></button></div></div>;
  return <div className="dashboard-shell"><AnimatedBackground />
    <aside className={`dashboard-sidebar ${mobileNav ? "open" : ""}`}><div className="dashboard-sidebar-brand"><div className="dashboard-logo"><Sparkles size={18} /></div><div><strong>FLOUSY</strong><span>owner console</span></div><button className="dashboard-mobile-close" onClick={() => setMobileNav(false)}><X size={17} /></button></div>
      <div className="dashboard-sidebar-section">Workspace</div>
      {[["overview", BarChart3, "Overview"], ["funnel", Users, "Funnel & retention"], ["plans", SlidersHorizontal, "Plans & trials"], ["creators", Sparkles, "Creators & campaigns"], ["money", Coins, "Usage & money"], ["friction", MousePointerClick, "Where people struggle"], ["feedback", Inbox, "Feedback inbox"], ["sms", Flag, "False SMS detections"], ["students", GraduationCap, "Student verification"]].map(([view, Icon, label]) => <button key={view as string} className={`dashboard-nav-item ${activeView === view ? "active" : ""}`} onClick={() => { setActiveView(view as typeof activeView); setMobileNav(false); }}><Icon size={17} />{label as string}{view === "feedback" && feedback.filter(item => item.status === "new").length > 0 && <span className="dashboard-nav-count">{feedback.filter(item => item.status === "new").length}</span>}{view === "sms" && newSmsCount > 0 && <span className="dashboard-nav-count">{newSmsCount}</span>}{view === "students" && pendingStudents > 0 && <span className="dashboard-nav-count">{pendingStudents}</span>}</button>)}
      <div className="dashboard-sidebar-section">Signals</div><div className="dashboard-signal"><span className="dashboard-live-dot" />{data.live ? "Live connection" : "Preview dataset"}<small>{data.live ? "Firestore synced" : "No Firebase env yet"}</small></div>
      <div className="dashboard-sidebar-bottom"><div className="dashboard-sidebar-section">Owner</div><div className="dashboard-owner"><div className="dashboard-owner-avatar">M</div><div><strong>{user?.email?.split("@")[0] ?? "Mahmoud"}</strong><span>product owner</span></div></div>{user && <button className="dashboard-nav-item" onClick={() => flousyAuth && signOut(flousyAuth)}><LogOut size={16} />Sign out</button>}</div>
    </aside>
    {mobileNav && <button className="dashboard-backdrop" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    <main className="dashboard-main"><header className="dashboard-topbar"><button className="dashboard-menu-button" onClick={() => setMobileNav(true)}><Menu size={19} /></button><div className="dashboard-breadcrumb"><span>Flousy</span><b>/</b><strong>{viewLabel(activeView)}</strong></div><div className="dashboard-top-actions"><ThemeToggle /><div className="dashboard-status"><span className="dashboard-live-dot" /> {data.live ? "Live" : "Preview"}</div><button className="dashboard-icon-button" onClick={() => void refresh()} disabled={loading} title="Refresh"><RefreshCw size={16} className={loading ? "animate-spin" : ""} /></button></div></header>
      <div className="dashboard-content"><div className="dashboard-heading"><div><div className="dashboard-kicker">Preproduction / testing period</div><h1>{viewTitle(activeView)}</h1><p>{viewSubtitle(activeView)}</p></div><div className="dashboard-heading-actions"><select value={days} onChange={e => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select><button className="dashboard-secondary-button" onClick={() => exportCsv(data.events)}><Download size={15} />Export</button></div></div>
      {notice && <div className="dashboard-notice"><CircleAlert size={16} />{notice}<button onClick={() => setNotice("")}><X size={14} /></button></div>}
      {activeView === "money" && <MoneyPanel live={data.live} daily={daily} days={days} />}
      {activeView === "friction" && <FrictionPanel live={data.live} daily={daily} days={days} />}
      {activeView === "plans" && <><BillingPanel live={data.live} /><AiGatewayPanel live={data.live} /></>}
      {activeView === "creators" && <FlousyCreatorsPanel live={data.live} />}
      {activeView === "overview" && <><div className="dashboard-stat-grid"><StatCard label="Active people" value={formatCompact(uniqueUsers)} change={avgDaily !== null ? `About ${avgDaily.toFixed(1)} a day` : `Signed-in people in the last ${days} days`} icon={Users} /><StatCard label="Store visits" value={formatCompact(counted(["store_visit"]))} change={periods.previous.length ? changeText(total(periods.current, ["store_visit"]), total(periods.previous, ["store_visit"]), `Last ${days} days`) : `Last ${days} days`} icon={Eye} tone="violet" /><StatCard label="Installs and sign-ups" value={`${formatCompact(counted(["install"]))} → ${formatCompact(counted(["sign_up_completed"]))}`} change={installs || periods.current.length ? "Installs, then completed sign-ups" : "No installs recorded yet"} icon={Smartphone} tone="orange" /><StatCard label="People with a first plan" value={formatCompact(plans)} change="The value moment" icon={Sparkles} tone="cyan" /><StatCard label="Insight viewers (7 days)" value={pct(star.active ? star.rate : null)} change={`${star.viewers} of ${star.active} active · AI only ${pct(star.active ? star.aiRate : null)}`} icon={Eye} tone="violet" /></div><div className="dashboard-grid dashboard-grid-main"><ChartCard title="Acquisition pulse" eyebrow="Daily movement" className="dashboard-chart-large"><ResponsiveContainer width="100%" height={250}><AreaChart data={trend}><defs><linearGradient id="visits" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={accent} stopOpacity={.3}/><stop offset="100%" stopColor={accent} stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#25303a" vertical={false}/><XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: "#75818c", fontSize: 11 }}/><YAxis axisLine={false} tickLine={false} tick={{ fill: "#75818c", fontSize: 11 }}/><Tooltip contentStyle={{ background: "#10161c", border: "1px solid #2b3740", borderRadius: 8, color: "#f4f7f6" }}/><Area type="monotone" dataKey="visits" stroke={accent} fill="url(#visits)" strokeWidth={2}/><Area type="monotone" dataKey="installs" stroke={violet} fill="none" strokeWidth={2}/></AreaChart></ResponsiveContainer><div className="dashboard-chart-legend"><span><i style={{ background: accent }} />Store visits</span><span><i style={{ background: violet }} />Installs</span></div></ChartCard><ChartCard title="Where it runs" eyebrow="Platform mix" className="dashboard-chart-small"><div className="dashboard-donut-wrap"><ResponsiveContainer width="100%" height={190}><PieChart><Pie data={platformData} innerRadius={57} outerRadius={78} paddingAngle={4} dataKey="value"><Cell fill={accent}/><Cell fill={violet}/><Cell fill={orange}/></Pie><Tooltip contentStyle={{ background: "#10161c", border: "1px solid #2b3740", borderRadius: 8 }}/></PieChart></ResponsiveContainer><div className="dashboard-donut-center"><strong>{formatCompact(data.events.length)}</strong><span>events</span></div></div><div className="dashboard-platform-list">{platformData.map((item, index) => <div key={item.name}><span><i style={{ background: [accent, violet, orange][index] }} />{item.name}</span><b>{item.value}%</b></div>)}</div></ChartCard></div><div className="dashboard-grid dashboard-grid-bottom"><ChartCard title="Event stream" eyebrow="Latest product signals" className="dashboard-table-card"><EventTable events={eventRows} /></ChartCard><ChartCard title="At a glance" eyebrow="Quality of signal"><div className="dashboard-signal-stack"><div><span>Portfolio visits</span><strong>{formatCompact(portfolioVisits)}</strong></div><div><span>Portfolio sessions</span><strong>{formatCompact(portfolioSessions)}</strong></div><div><span>Feedback waiting</span><strong>{feedback.filter(item => item.status === "new").length}</strong></div><div><span>Returning on day 1</span><strong>{pct(returns.d1.rate)}</strong></div><div><span>Arabic audience</span><strong>{data.events.length ? Math.round((data.events.filter(e => e.locale === "ar").length / data.events.length) * 100) : 0}%</strong></div><div><span>Data freshness</span><strong>{data.live ? "Live" : "Preview"}</strong></div></div></ChartCard></div></>}
      {activeView === "funnel" && <><div className="dashboard-grid dashboard-grid-funnel"><ChartCard title="Activation funnel" eyebrow="The first successful loop" className="dashboard-chart-large"><div className="dashboard-funnel">{funnel.map((step, index) => <div className="dashboard-funnel-row" key={step.name}><div className="dashboard-funnel-label"><span>{String(index + 1).padStart(2, "0")}</span><b>{step.label}</b><small>{step.rate}% of visits</small></div><div className="dashboard-funnel-track"><div style={{ width: `${Math.max(7, step.rate)}%` }} /></div><strong>{step.count}</strong></div>)}</div></ChartCard><ChartCard title="Return behavior" eyebrow="Retention moments"><ResponsiveContainer width="100%" height={300}><LineChart data={trend}><CartesianGrid stroke="#25303a" vertical={false}/><XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: "#75818c", fontSize: 11 }}/><YAxis axisLine={false} tickLine={false} tick={{ fill: "#75818c", fontSize: 11 }}/><Tooltip contentStyle={{ background: "#10161c", border: "1px solid #2b3740", borderRadius: 8 }}/><Line type="monotone" dataKey="active" stroke={cyan} strokeWidth={2} dot={false}/></LineChart></ResponsiveContainer><div className="dashboard-retention-callout"><span className="dashboard-live-dot" /><div><strong>{pct(returns.d7.rate)} week-one return</strong><small>Keep watching this as onboarding changes ship.</small></div></div></ChartCard></div><ChartCard title="Event conversion map" eyebrow="Compare any event"><div className="dashboard-event-controls"><div className="dashboard-search"><Search size={15}/><select value={selectedEvent} onChange={e => setSelectedEvent(e.target.value)}><option value="all">All events</option><option value="portfolio_visit">Website visit</option>{FUNNEL_EVENTS.map(name => <option key={name} value={name}>{readable(name)}</option>)}</select></div><span>{events.length} matching events</span></div><EventTable events={eventRows} /></ChartCard></>}
      {activeView === "feedback" && <><div className="dashboard-feedback-summary"><StatCard label="All feedback" value={String(feedback.length)} change="Captured in-app" icon={Inbox} tone="violet" /><StatCard label="New to review" value={String(feedback.filter(item => item.status === "new").length)} change="Needs your attention" icon={CircleAlert} tone="orange" /><StatCard label="With media" value={String(feedback.filter(item => item.hasPhotos || item.hasAudio).length)} change="Screenshots or audio" icon={Eye} /></div><ChartCard title="Feedback inbox" eyebrow="From the app"><div className="dashboard-feedback-tools"><div className="dashboard-search"><Search size={15}/><input placeholder="Search feedback" value={search} onChange={e => setSearch(e.target.value)} /></div><span>{filteredFeedback.length} notes</span></div><div className="dashboard-feedback-list">{filteredFeedback.map(item => <article className="dashboard-feedback-item" key={item.id}><div className="dashboard-feedback-item-top"><span className={`dashboard-feedback-tag ${item.category === "Bug" ? "bug" : item.category === "Idea" ? "idea" : "ux"}`}>{item.category ?? "Other"}</span><time>{formatDate(item.createdAt)}</time></div><p>{item.message}</p><div className="dashboard-feedback-item-bottom"><span>{item.uid ?? "anonymous"}</span><div>{(item.hasPhotos || item.hasAudio) && <span className="dashboard-media-chip"><Eye size={13}/>media attached</span>}<select value={item.status ?? "new"} onChange={e => setFeedback(current => current.map(feedbackItem => feedbackItem.id === item.id ? { ...feedbackItem, status: e.target.value as FeedbackItem["status"] } : feedbackItem))}><option value="new">New</option><option value="reviewing">Reviewing</option><option value="resolved">Resolved</option></select></div></div></article>)}{!filteredFeedback.length && <div className="dashboard-empty"><Inbox size={24}/><strong>No feedback matches.</strong><span>New in-app feedback will appear here.</span></div>}</div></ChartCard></>}
      {activeView === "students" && <><div className="dashboard-feedback-summary"><StatCard label="All requests" value={String(students.length)} change="Email + document" icon={GraduationCap} tone="violet" /><StatCard label="Pending review" value={String(pendingStudents)} change="Needs your decision" icon={CircleAlert} tone="orange" /><StatCard label="Verified" value={String(students.filter(item => item.status === "verified").length)} change="Student pricing unlocked" icon={Check} tone="cyan" /></div><ChartCard title="Student verification" eyebrow="Inbox"><div className="dashboard-feedback-tools"><div className="dashboard-search"><Search size={15}/><input placeholder="Search students" value={search} onChange={e => setSearch(e.target.value)} /></div><span>{filteredStudents.length} requests</span></div><div className="dashboard-feedback-list">{filteredStudents.map(item => <article className="dashboard-feedback-item" key={item.id}><div className="dashboard-feedback-item-top"><span className={`dashboard-feedback-tag ${item.status === "pending" ? "bug" : item.status === "verified" ? "idea" : "ux"}`}>{item.status}</span><time>{formatDate(item.createdAt)}</time></div><p><strong>{item.uid}</strong>{item.email ? ` · ${item.email}` : ""}{item.universityHint ? ` · ${item.universityHint}` : ""}{item.method ? ` · via ${item.method}` : ""}</p>{item.documentDownloadUrl && <div style={{ margin: "10px 0" }}><a href={item.documentDownloadUrl} target="_blank" rel="noreferrer"><img src={item.documentDownloadUrl} alt="Student ID" style={{ maxWidth: "100%", maxHeight: 220, borderRadius: 10, objectFit: "cover" }} /></a></div>}{item.rejectionReason && <p style={{ opacity: .75 }}>Reason: {item.rejectionReason}</p>}<div className="dashboard-feedback-item-bottom"><span>{item.reviewedBy ? `Reviewed by ${item.reviewedBy}` : "Awaiting review"}</span><div style={{ display: "flex", gap: 8 }}><button className="dashboard-secondary-button" disabled={studentBusyId === item.id || item.status === "verified"} onClick={() => void reviewStudent(item, "verified")}><Check size={14}/>Approve</button><button className="dashboard-secondary-button" disabled={studentBusyId === item.id || item.status === "rejected"} onClick={() => void reviewStudent(item, "rejected")}><X size={14}/>Reject</button></div></div></article>)}{!filteredStudents.length && <div className="dashboard-empty"><GraduationCap size={24}/><strong>No student requests.</strong><span>Email and ID submissions will appear here.</span></div>}</div></ChartCard></>}
      {activeView === "sms" && <><div className="dashboard-feedback-summary"><StatCard label="All reports" value={String(smsReports.length)} change="Not an expense + Report" icon={Flag} tone="violet" /><StatCard label="Open" value={String(newSmsCount)} change="Needs a look" icon={CircleAlert} tone="orange" /><StatCard label="Resolved" value={String(resolvedSmsCount)} change="Reporters were told in the app" icon={Check} tone="cyan" /></div><ChartCard title="False SMS detections" eyebrow="Parser training set"><div className="dashboard-feedback-tools"><div className="dashboard-search"><Search size={15}/><input placeholder="Search sender, merchant, SMS" value={search} onChange={e => setSearch(e.target.value)} /></div><div className="dashboard-segmented" role="tablist" aria-label="Report status">{([["open", `Open · ${newSmsCount}`], ["resolved", `Resolved · ${resolvedSmsCount}`], ["all", `All · ${smsReports.length}`]] as const).map(([value, label]) => <button key={value} role="tab" aria-selected={smsFilter === value} className={smsFilter === value ? "active" : ""} onClick={() => setSmsFilter(value)}>{label}</button>)}</div><span>{filteredSms.length} shown</span><div style={{ display: "flex", gap: 8, alignItems: "center" }}><button className="dashboard-secondary-button" disabled={!newSmsCount || smsBusyId === "all"} onClick={() => void resolveAllOpenSms()}><Check size={15} />Resolve all open</button><label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13 }}><input type="checkbox" checked={smsExportUnresolvedOnly} onChange={e => setSmsExportUnresolvedOnly(e.target.checked)} />Unfinished only</label><button className="dashboard-secondary-button" onClick={() => exportSmsCsv(smsReports, smsExportUnresolvedOnly)}><Download size={15} />Export</button></div></div><div className="dashboard-feedback-list">{filteredSms.map(item => { const tag = smsReportTag(item.reportType); return <article className="dashboard-feedback-item" key={item.id}><div className="dashboard-feedback-item-top"><span className={`dashboard-feedback-tag ${tag.tone}`}>{tag.label}</span>{item.undone && <span className="dashboard-feedback-tag ux" style={{ marginInlineStart: 8 }}>Undone by user{item.undoneAt ? ` · ${formatDate(item.undoneAt)}` : ""}</span>}<time>{formatDate(item.createdAt)}</time></div><p><strong>{item.isExpense ? "Expense" : "Income"}</strong>{item.amount != null ? ` · ${item.amount}` : ""}{item.merchant ? ` · ${item.merchant}` : ""}{item.smsSender ? ` · from ${item.smsSender}` : ""}</p><p style={{ fontWeight: 600 }}>{item.reportType === "wrong_category" && item.correctedCategoryId ? <>Category: {item.categoryId || "uncategorized"} → {item.correctedCategoryId}</> : item.categoryId ? <>Category: {item.categoryId}</> : null}</p>{item.smsBody ? <pre className="dashboard-sms-body">{item.smsBody}</pre> : <p style={{ opacity: .7 }}>No SMS body stored — captured from an edited transaction.</p>}<div className="dashboard-feedback-item-bottom"><span>{item.uid ?? "anonymous"}{item.txnId ? ` · ${item.txnId}` : ""}</span>{item.status === "resolved" ? <div className="dashboard-resolve-actions"><span className="dashboard-resolved-chip"><Check size={13} />Resolved{item.resolvedAt ? ` · ${formatDate(item.resolvedAt)}` : ""}</span><button className="dashboard-undo-button" disabled={smsBusyId === item.id} onClick={() => void markSms(item, "new")}>Undo</button></div> : <div className="dashboard-resolve-actions"><input className="dashboard-note-input" placeholder="Note for the user (optional)" maxLength={500} value={smsNotes[item.id] ?? ""} onChange={e => setSmsNotes(current => ({ ...current, [item.id]: e.target.value }))} /><button className="dashboard-resolve-button" disabled={smsBusyId === item.id} onClick={() => void markSms(item, "resolved", smsNotes[item.id])}><Check size={14} />Mark resolved</button></div>}</div>{item.status === "resolved" && item.resolutionNote && <p className="dashboard-resolution-note">Note to user: {item.resolutionNote}</p>}</article>; })}{!filteredSms.length && <div className="dashboard-empty"><Flag size={24}/><strong>{smsFilter === "open" && smsReports.length ? "All caught up." : "No false SMS reports."}</strong><span>{smsFilter === "open" && smsReports.length ? "Nothing open. Switch to Resolved or All to look back." : "They appear when someone taps Not an expense or Report on an SMS transaction."}</span></div>}</div></ChartCard></>}
      </div></main>
  </div>;
};

function EventTable({ events }: { events: AnalyticsEvent[] }) {
  return <div className="dashboard-event-table"><div className="dashboard-event-row dashboard-event-head"><span>Event</span><span>When</span><span>Platform</span><span>User</span></div>{events.map(event => <div className="dashboard-event-row" key={event.id}><span><i className="dashboard-event-dot" />{readable(event.name)}</span><span>{formatDate(event.createdAt)}</span><span>{event.platform ?? "—"}</span><span className="dashboard-user-cell">{shortPerson(event.uid)}</span></div>)}</div>;
}

export default FlousyDashboard;
