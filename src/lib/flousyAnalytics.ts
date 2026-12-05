import { collection, doc, documentId, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch, type DocumentData, deleteField } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { flousyDb, flousyFunctions } from "./flousyFirebase";

export const FUNNEL_EVENTS = [
  "store_visit",
  "install",
  "sign_up_started",
  "sign_up_completed",
  "money_setup_started",
  "money_setup_completed",
  "first_transaction_added",
  "first_plan_generated",
  "sms_permission_viewed",
  "sms_permission_accepted",
  "referral_shared",
  "referral_activated",
  "day_1_return",
  "day_7_return",
  "app_open",
  "onboarding_started",
  "onboarding_completed",
  "transaction_created",
  "plan_generation_completed",
  "insight_viewed",
  "insight_shared",
  "can_i_spend_used",
] as const;

export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

export type AnalyticsEvent = {
  id: string;
  name: string;
  createdAt: Date;
  uid?: string;
  platform?: string;
  appVersion?: string;
  locale?: string;
  sessionId?: string;
  metadata?: Record<string, string | number | boolean | null>;
};

export type FeedbackItem = {
  id: string;
  message: string;
  category?: string;
  kind?: string;
  createdAt: Date;
  uid?: string;
  hasPhotos?: boolean;
  hasAudio?: boolean;
  status?: "new" | "reviewing" | "resolved";
};

export type SmsFalseDetectionItem = {
  id: string;
  message: string;
  reportType: "not_an_expense" | "wrong_category" | "legacy";
  smsBody: string;
  smsSender: string;
  amount: number | null;
  isExpense: boolean;
  merchant: string;
  categoryId: string;
  correctedCategoryId: string;
  txnId: string;
  origin: string;
  createdAt: Date;
  uid?: string;
  status?: "new" | "reviewing" | "resolved";
  resolutionNote?: string;
  resolvedAt?: Date;
  /** The user undid this report in the app; kept here for the record. */
  undone?: boolean;
  undoneAt?: Date;
};

export type StudentVerificationItem = {
  id: string;
  uid: string;
  status: "none" | "pending" | "verified" | "rejected";
  method?: "email" | "document" | null;
  email?: string;
  universityHint?: string;
  documentDownloadUrl?: string;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt?: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
};

export type DashboardData = {
  events: AnalyticsEvent[];
  feedback: FeedbackItem[];
  studentVerifications: StudentVerificationItem[];
  smsFalseDetections: SmsFalseDetectionItem[];
  live: boolean;
};

export async function trackPublicFlousyEvent(name: "store_visit" | "install") {
  if (!flousyFunctions) return;
  try {
    await httpsCallable(flousyFunctions, "trackAnalyticsEvent")({
      name,
      platform: "web",
      appVersion: "portfolio",
      locale: navigator.language.slice(0, 12),
    });
  } catch {
    // Public telemetry is best-effort and must never block the landing page.
  }
}

const PORTFOLIO_SESSION_KEY = "flousy_portfolio_session";

function getPortfolioSessionId() {
  try {
    const existing = sessionStorage.getItem(PORTFOLIO_SESSION_KEY);
    if (existing) return existing;
    const sessionId = typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem(PORTFOLIO_SESSION_KEY, sessionId);
    return sessionId;
  } catch {
    return undefined;
  }
}

export async function trackPortfolioVisit(_pathname: string) {
  if (!flousyFunctions) return;
  try {
    await httpsCallable(flousyFunctions, "trackAnalyticsEvent")({
      name: "portfolio_visit",
      platform: "web",
      appVersion: "portfolio",
      locale: navigator.language.slice(0, 12),
      sessionId: getPortfolioSessionId(),
    });
  } catch {
    // Portfolio telemetry is best-effort and must never block navigation.
  }
}

const toDate = (value: unknown) => {
  if (value && typeof (value as { toDate?: () => Date }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate();
  }
  if (value instanceof Date) return value;
  const date = new Date(String(value ?? ""));
  return Number.isNaN(date.valueOf()) ? new Date() : date;
};

const mapEvent = (id: string, data: DocumentData): AnalyticsEvent => ({
  id,
  name: String(data.name ?? "unknown"),
  createdAt: toDate(data.occurredAt ?? data.createdAt),
  uid: data.uid ? String(data.uid) : undefined,
  platform: data.platform ? String(data.platform) : undefined,
  appVersion: data.appVersion ? String(data.appVersion) : undefined,
  locale: data.locale ? String(data.locale) : undefined,
  sessionId: data.sessionId ? String(data.sessionId) : undefined,
  metadata: data.metadata ?? undefined,
});

const mapFeedback = (id: string, data: DocumentData): FeedbackItem => ({
  id,
  message: String(data.message ?? ""),
  category: data.category ? String(data.category) : undefined,
  kind: data.kind ? String(data.kind) : undefined,
  createdAt: toDate(data.createdAt),
  uid: data.uid ? String(data.uid) : undefined,
  hasPhotos: Boolean(data.hasPhotos),
  hasAudio: Boolean(data.hasAudio),
  status: data.status ?? "new",
});

const mapSmsFalseDetection = (id: string, data: DocumentData): SmsFalseDetectionItem => ({
  id,
  message: String(data.message ?? ""),
  // reportType/correctedCategoryId only exist on reports submitted after the
  // report-type schema shipped — older documents have neither field. Without
  // this branch they'd silently read as "not_an_expense", which is a guess
  // dressed up as data. "legacy" says plainly that we don't know which kind
  // this was.
  reportType:
    data.reportType === "wrong_category"
      ? "wrong_category"
      : data.reportType === "not_an_expense"
        ? "not_an_expense"
        : "legacy",
  smsBody: String(data.smsBody ?? ""),
  smsSender: String(data.smsSender ?? ""),
  amount: typeof data.amount === "number" ? data.amount : null,
  isExpense: Boolean(data.isExpense),
  merchant: String(data.merchant ?? ""),
  categoryId: String(data.categoryId ?? ""),
  correctedCategoryId: String(data.correctedCategoryId ?? ""),
  txnId: String(data.txnId ?? ""),
  origin: String(data.origin ?? ""),
  createdAt: toDate(data.createdAt),
  uid: data.uid ? String(data.uid) : undefined,
  status: data.status ?? "new",
  resolutionNote: data.resolutionNote ? String(data.resolutionNote) : undefined,
  resolvedAt: data.resolvedAt ? toDate(data.resolvedAt) : undefined,
  undone: data.undone === true,
  undoneAt: data.undoneAt ? toDate(data.undoneAt) : undefined,
});

const mapStudentVerification = (id: string, data: DocumentData): StudentVerificationItem => ({
  id,
  uid: String(data.uid ?? id),
  status: (data.status ?? "none") as StudentVerificationItem["status"],
  method: (data.method ?? null) as StudentVerificationItem["method"],
  email: data.email ? String(data.email) : undefined,
  universityHint: data.universityHint ? String(data.universityHint) : undefined,
  documentDownloadUrl: data.documentDownloadUrl ? String(data.documentDownloadUrl) : undefined,
  rejectionReason: data.rejectionReason ? String(data.rejectionReason) : undefined,
  createdAt: toDate(data.createdAt),
  updatedAt: data.updatedAt ? toDate(data.updatedAt) : undefined,
  reviewedAt: data.reviewedAt ? toDate(data.reviewedAt) : undefined,
  reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
});

export async function loadLiveDashboardData(days = 30): Promise<DashboardData> {
  if (!flousyDb) throw new Error("Firebase is not configured.");
  const since = new Date(Date.now() - days * 86400000);
  const eventCollection = collection(flousyDb, "analytics_events");
  const eventQuery = query(eventCollection, where("occurredAt", ">=", since), orderBy("occurredAt", "desc"), limit(5000));
  const eventSnapshot = await getDocs(eventQuery);
  const feedbackSnapshot = await getDocs(query(collection(flousyDb, "feedback_inbox"), orderBy("createdAt", "desc"), limit(100)));
  const allFeedback = feedbackSnapshot.docs.map((docSnap) => mapFeedback(docSnap.id, docSnap.data()));
  const feedback = allFeedback.filter((item) => item.kind !== "sms_false_detection");
  let smsFalseDetections: SmsFalseDetectionItem[] = [];
  try {
    const smsSnapshot = await getDocs(
      query(collection(flousyDb, "sms_false_detection_inbox"), orderBy("createdAt", "desc"), limit(100)),
    );
    smsFalseDetections = smsSnapshot.docs.map((docSnap) => mapSmsFalseDetection(docSnap.id, docSnap.data()));
  } catch {
    smsFalseDetections = allFeedback
      .filter((item) => item.kind === "sms_false_detection")
      .map((item) => mapSmsFalseDetection(item.id, {
        message: item.message,
        createdAt: item.createdAt,
        uid: item.uid,
        status: item.status,
      }));
  }
  let studentVerifications: StudentVerificationItem[] = [];
  try {
    const studentSnapshot = await getDocs(
      query(collection(flousyDb, "student_verification_inbox"), orderBy("updatedAt", "desc"), limit(100)),
    );
    studentVerifications = studentSnapshot.docs.map((docSnap) => mapStudentVerification(docSnap.id, docSnap.data()));
  } catch {
    try {
      const studentSnapshot = await getDocs(
        query(collection(flousyDb, "student_verification_inbox"), orderBy("createdAt", "desc"), limit(100)),
      );
      studentVerifications = studentSnapshot.docs.map((docSnap) => mapStudentVerification(docSnap.id, docSnap.data()));
    } catch {
      studentVerifications = [];
    }
  }
  return {
    live: true,
    events: eventSnapshot.docs.map((docSnap) => mapEvent(docSnap.id, docSnap.data())),
    feedback,
    studentVerifications,
    smsFalseDetections,
  };
}

export async function reviewStudentVerification(options: {
  inboxId: string;
  uid: string;
  status: "verified" | "rejected";
  rejectionReason?: string;
  reviewerUid: string;
}) {
  if (!flousyDb) throw new Error("Firebase is not configured.");
  const { inboxId, uid, status, rejectionReason, reviewerUid } = options;
  const patch = {
    status,
    rejectionReason: status === "rejected" ? (rejectionReason ?? "").slice(0, 500) : null,
    reviewedAt: serverTimestamp(),
    reviewedBy: reviewerUid,
    updatedAt: serverTimestamp(),
  };
  const batch = writeBatch(flousyDb);
  batch.update(doc(flousyDb, "student_verification_inbox", inboxId), patch);
  batch.update(doc(flousyDb, "users", uid, "student_verification", "current"), patch);
  await batch.commit();
}

/**
 * What a review writes. Resolving stamps the time and keeps the optional note
 * the user will read in the app; undoing clears both. A server function copies
 * this onto the reporter's own report, which is what the app shows.
 */
function smsReviewPatch(status: "new" | "reviewing" | "resolved", note?: string) {
  if (status === "resolved") {
    const trimmed = (note ?? "").trim().slice(0, 500);
    return {
      status,
      resolvedAt: serverTimestamp(),
      resolutionNote: trimmed ? trimmed : deleteField(),
    };
  }
  return { status, resolvedAt: deleteField(), resolutionNote: deleteField() };
}

export async function reviewSmsFalseDetection(options: {
  inboxId: string;
  status: "new" | "reviewing" | "resolved";
  note?: string;
}) {
  if (!flousyDb) throw new Error("Firebase is not configured.");
  const patch = smsReviewPatch(options.status, options.note);
  await updateDoc(doc(flousyDb, "sms_false_detection_inbox", options.inboxId), patch);
  try {
    await updateDoc(doc(flousyDb, "feedback_inbox", options.inboxId), patch);
  } catch {
    // Feedback copy is optional; dedicated inbox is the source of truth.
  }
}

/** Marks every given report resolved in as few writes as possible. */
export async function resolveSmsFalseDetections(inboxIds: string[], note?: string) {
  if (!flousyDb) throw new Error("Firebase is not configured.");
  for (let i = 0; i < inboxIds.length; i += 200) {
    const batch = writeBatch(flousyDb);
    for (const id of inboxIds.slice(i, i + 200)) {
      batch.update(doc(flousyDb, "sms_false_detection_inbox", id), smsReviewPatch("resolved", note));
    }
    await batch.commit();
  }
  // The feedback-inbox copy is optional, so a failure there is not fatal.
  for (let i = 0; i < inboxIds.length; i += 200) {
    try {
      const batch = writeBatch(flousyDb);
      for (const id of inboxIds.slice(i, i + 200)) {
        batch.update(doc(flousyDb, "feedback_inbox", id), smsReviewPatch("resolved", note));
      }
      await batch.commit();
    } catch {
      // ignore
    }
  }
}

export type BillingControls = {
  planGenerate: number;
  planReevaluate: number;
  canISpend: number;
  voiceCloud: number;
  launchProEnabled: boolean;
  launchProEndsAt: string;
};

const defaultBillingControls: BillingControls = {
  planGenerate: 2,
  planReevaluate: 5,
  canISpend: 5,
  voiceCloud: 10,
  launchProEnabled: false,
  launchProEndsAt: "",
};

function quotaNumber(value: unknown, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

export async function loadBillingControls(): Promise<BillingControls> {
  if (!flousyDb) return { ...defaultBillingControls };
  const snap = await getDoc(doc(flousyDb, "app_config", "billing"));
  const data = snap.data() ?? {};
  const quotas = (data.freeQuotas ?? {}) as Record<string, unknown>;
  let ends = "";
  const raw = data.launchProEndsAt;
  if (raw && typeof raw === "object" && "toDate" in raw) {
    ends = (raw as { toDate: () => Date }).toDate().toISOString().slice(0, 10);
  } else if (typeof raw === "string") {
    ends = raw.slice(0, 10);
  }
  return {
    planGenerate: quotaNumber(quotas.planGenerate, defaultBillingControls.planGenerate),
    planReevaluate: quotaNumber(quotas.planReevaluate, defaultBillingControls.planReevaluate),
    canISpend: quotaNumber(quotas.canISpend, defaultBillingControls.canISpend),
    voiceCloud: quotaNumber(quotas.voiceCloud, defaultBillingControls.voiceCloud),
    launchProEnabled: data.launchProEnabled === true,
    launchProEndsAt: ends,
  };
}

export async function saveBillingControls(value: BillingControls) {
  if (!flousyDb) throw new Error("Firebase is not configured.");
  const ends = value.launchProEndsAt
    ? Timestamp.fromDate(new Date(`${value.launchProEndsAt}T23:59:59.000Z`))
    : null;
  await setDoc(doc(flousyDb, "app_config", "billing"), {
    freeQuotas: {
      planGenerate: value.planGenerate,
      planReevaluate: value.planReevaluate,
      canISpend: value.canISpend,
      voiceCloud: value.voiceCloud,
    },
    launchProEnabled: value.launchProEnabled && ends != null,
    launchProEndsAt: ends,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export type ChatTierControls = {
  cooldownSec: number;
  perMinute: number;
  dailyCap: number;
  maxOutputTokens: number;
};

/** Everything that decides how Gemini is used. Mirrors the Cloud Functions defaults. */
export type AiGatewayControls = {
  paidEnabled: boolean;
  paidMonthlyCeilingUsd: number;
  freeKeyRpm: number;
  freeKeyRpd: number;
  keyCooldownSec: number;
  maxWaitInteractiveMs: number;
  maxWaitBackgroundMs: number;
  chatFree: ChatTierControls;
  chatPro: ChatTierControls;
  proFairUse: { planGenerate: number; planReevaluate: number; canISpend: number; voiceCloud: number };
};

export const defaultAiGatewayControls: AiGatewayControls = {
  paidEnabled: true,
  paidMonthlyCeilingUsd: 5,
  freeKeyRpm: 10,
  freeKeyRpd: 800,
  keyCooldownSec: 60,
  maxWaitInteractiveMs: 6000,
  maxWaitBackgroundMs: 15000,
  chatFree: { cooldownSec: 12, perMinute: 0, dailyCap: 15, maxOutputTokens: 900 },
  chatPro: { cooldownSec: 2, perMinute: 8, dailyCap: 150, maxOutputTokens: 2048 },
  proFairUse: { planGenerate: 60, planReevaluate: 120, canISpend: 600, voiceCloud: 300 },
};

function gwNumber(value: unknown, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function gwTier(raw: unknown, d: ChatTierControls): ChatTierControls {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    cooldownSec: gwNumber(r.cooldownSec, d.cooldownSec),
    perMinute: gwNumber(r.perMinute, d.perMinute),
    dailyCap: gwNumber(r.dailyCap, d.dailyCap),
    maxOutputTokens: gwNumber(r.maxOutputTokens, d.maxOutputTokens),
  };
}

export async function loadAiGatewayControls(): Promise<AiGatewayControls> {
  const d = defaultAiGatewayControls;
  if (!flousyDb) return { ...d };
  const snap = await getDoc(doc(flousyDb, "ai_gateway_config", "main"));
  const r = (snap.data() ?? {}) as Record<string, unknown>;
  const fair = (r.proFairUse ?? {}) as Record<string, unknown>;
  return {
    paidEnabled: typeof r.paidEnabled === "boolean" ? r.paidEnabled : d.paidEnabled,
    paidMonthlyCeilingUsd: gwNumber(r.paidMonthlyCeilingUsd, d.paidMonthlyCeilingUsd),
    freeKeyRpm: gwNumber(r.freeKeyRpm, d.freeKeyRpm),
    freeKeyRpd: gwNumber(r.freeKeyRpd, d.freeKeyRpd),
    keyCooldownSec: gwNumber(r.keyCooldownSec, d.keyCooldownSec),
    maxWaitInteractiveMs: gwNumber(r.maxWaitInteractiveMs, d.maxWaitInteractiveMs),
    maxWaitBackgroundMs: gwNumber(r.maxWaitBackgroundMs, d.maxWaitBackgroundMs),
    chatFree: gwTier(r.chatFree, d.chatFree),
    chatPro: gwTier(r.chatPro, d.chatPro),
    proFairUse: {
      planGenerate: gwNumber(fair.planGenerate, d.proFairUse.planGenerate),
      planReevaluate: gwNumber(fair.planReevaluate, d.proFairUse.planReevaluate),
      canISpend: gwNumber(fair.canISpend, d.proFairUse.canISpend),
      voiceCloud: gwNumber(fair.voiceCloud, d.proFairUse.voiceCloud),
    },
  };
}

export async function saveAiGatewayControls(value: AiGatewayControls) {
  if (!flousyDb) throw new Error("Firebase is not configured.");
  await setDoc(doc(flousyDb, "ai_gateway_config", "main"), { ...value, updatedAt: serverTimestamp() }, { merge: true });
}

export type AiGatewayStatus = {
  month: string;
  paidSpentUsd: number;
  paidCalls: number;
  keys: Array<{ id: string; restingUntil: Date | null; minuteCount: number; dayCount: number }>;
};

/** This month's paid-key spend (an estimate) and how each key is doing right now. */
export async function loadAiGatewayStatus(): Promise<AiGatewayStatus> {
  const now = new Date();
  const month = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  if (!flousyDb) return { month, paidSpentUsd: 0, paidCalls: 0, keys: [] };
  const [paid, keys] = await Promise.all([
    getDoc(doc(flousyDb, "ai_gateway_state", `paid_${month}`)),
    getDoc(doc(flousyDb, "ai_gateway_state", "keys")),
  ]);
  const paidData = (paid.data() ?? {}) as Record<string, unknown>;
  const keyMap = ((keys.data() ?? {}).keys ?? {}) as Record<string, Record<string, unknown>>;
  const nowMs = Date.now();
  return {
    month,
    paidSpentUsd: Number(paidData.estUsd) || 0,
    paidCalls: Number(paidData.calls) || 0,
    keys: Object.entries(keyMap).map(([id, k]) => {
      const until = Number(k.cooldownUntil) || 0;
      return {
        id,
        restingUntil: until > nowMs ? new Date(until) : null,
        minuteCount: Number(k.minuteCount) || 0,
        dayCount: Number(k.dayCount) || 0,
      };
    }),
  };
}

// ---- Daily totals and money totals (written by Cloud Functions) -------------

export type FlowStepTotals = {
  viewed: number;
  completed: number;
  abandoned: number;
  skipped: number;
  error: number;
  totalMs: number;
  timed: number;
  indexSum: number;
  indexN: number;
};

export type DailyTotals = {
  day: string;
  activeUsers: number;
  events: Record<string, number>;
  platforms: Record<string, number>;
  locales: Record<string, number>;
  screens: Record<string, { views: number; totalMs: number; timed: number }>;
  flows: Record<string, Record<string, FlowStepTotals>>;
  features: Record<string, number>;
  errors: Record<string, Record<string, number>>;
};

const asNumber = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

function numberMap(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (raw && typeof raw === "object") {
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) out[key] = asNumber(value);
  }
  return out;
}

function mapDaily(day: string, data: DocumentData): DailyTotals {
  const screens: DailyTotals["screens"] = {};
  for (const [name, value] of Object.entries((data.screens ?? {}) as Record<string, Record<string, unknown>>)) {
    screens[name] = { views: asNumber(value?.views), totalMs: asNumber(value?.totalMs), timed: asNumber(value?.timed) };
  }
  const flows: DailyTotals["flows"] = {};
  for (const [flow, steps] of Object.entries((data.flows ?? {}) as Record<string, Record<string, Record<string, unknown>>>)) {
    flows[flow] = {};
    for (const [step, v] of Object.entries(steps ?? {})) {
      flows[flow][step] = {
        viewed: asNumber(v?.viewed),
        completed: asNumber(v?.completed),
        abandoned: asNumber(v?.abandoned),
        skipped: asNumber(v?.skipped),
        error: asNumber(v?.error),
        totalMs: asNumber(v?.totalMs),
        timed: asNumber(v?.timed),
        indexSum: asNumber(v?.indexSum),
        indexN: asNumber(v?.indexN),
      };
    }
  }
  const errors: DailyTotals["errors"] = {};
  for (const [screen, codes] of Object.entries((data.errors ?? {}) as Record<string, unknown>)) {
    errors[screen] = numberMap(codes);
  }
  return {
    day,
    activeUsers: asNumber(data.activeUsers),
    events: numberMap(data.events),
    platforms: numberMap(data.platforms),
    locales: numberMap(data.locales),
    screens,
    flows,
    features: numberMap(data.features),
    errors,
  };
}

/** The last [days] days of running totals, oldest first. One small read per day. */
export async function loadDailyTotals(days: number): Promise<DailyTotals[]> {
  if (!flousyDb) return [];
  const since = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date(Date.now() - days * 86400000));
  const snap = await getDocs(
    query(collection(flousyDb, "analytics_daily"), where(documentId(), ">=", since), orderBy(documentId()), limit(days + 2)),
  );
  return snap.docs.map((d) => mapDaily(d.id, d.data()));
}

export type CurrencyTotals = { count: number; expense: number; income: number; transferLegs: number };

export type PlatformStats = {
  transactionCount: number;
  transferLegCount: number;
  moneyTrackedUsdEst: number;
  expenseTrackedUsdEst: number;
  incomeTrackedUsdEst: number;
  unconvertedTxnCount: number;
  byCurrency: Record<string, CurrencyTotals>;
  planCount: number;
  goalCount: number;
  subscriptionCount: number;
  installmentCount: number;
  debtInstrumentCount: number;
  usersScanned: number;
  backfilledAt: Date | null;
  updatedAt: Date | null;
};

const asDate = (value: unknown): Date | null =>
  value && typeof value === "object" && "toDate" in value ? (value as { toDate: () => Date }).toDate() : null;

/** Running totals of what people track, kept by Cloud Functions. */
export async function loadPlatformStats(): Promise<PlatformStats | null> {
  if (!flousyDb) return null;
  const snap = await getDoc(doc(flousyDb, "platform_stats", "totals"));
  if (!snap.exists()) return null;
  const d = snap.data();
  const byCurrency: Record<string, CurrencyTotals> = {};
  for (const [code, v] of Object.entries((d.byCurrency ?? {}) as Record<string, Record<string, unknown>>)) {
    byCurrency[code] = {
      count: asNumber(v?.count),
      expense: asNumber(v?.expense),
      income: asNumber(v?.income),
      transferLegs: asNumber(v?.transferLegs),
    };
  }
  return {
    transactionCount: asNumber(d.transactionCount),
    transferLegCount: asNumber(d.transferLegCount),
    moneyTrackedUsdEst: asNumber(d.moneyTrackedUsdEst),
    expenseTrackedUsdEst: asNumber(d.expenseTrackedUsdEst),
    incomeTrackedUsdEst: asNumber(d.incomeTrackedUsdEst),
    unconvertedTxnCount: asNumber(d.unconvertedTxnCount),
    byCurrency,
    planCount: asNumber(d.planCount),
    goalCount: asNumber(d.goalCount),
    subscriptionCount: asNumber(d.subscriptionCount),
    installmentCount: asNumber(d.installmentCount),
    debtInstrumentCount: asNumber(d.debtInstrumentCount),
    usersScanned: asNumber(d.usersScanned),
    backfilledAt: asDate(d.backfilledAt),
    updatedAt: asDate(d.updatedAt),
  };
}

/** Owner-only: recounts every total from the real data (takes a while). */
export async function recountPlatformStats(): Promise<void> {
  if (!flousyFunctions) throw new Error("Firebase is not configured.");
  await httpsCallable(flousyFunctions, "backfillPlatformStats")({});
}

export type CampaignCode = {
  code: string;
  label: string;
  kind: "creator" | "campaign";
  active: boolean;
  attached: number;
  activated: number;
};

/** Same shape the server and Firestore rules accept: 8 characters with a letter from G to Z. */
export const isCampaignCodeShape = (code: string) => /^[A-Z0-9]{8}$/.test(code) && /[G-Z]/.test(code);

export const campaignLink = (code: string) => `https://mahmoud-yassin.com/flousy/invite/${code}`;

export async function loadCampaigns(): Promise<CampaignCode[]> {
  if (!flousyDb) return [];
  const [codes, attributions] = await Promise.all([
    getDocs(collection(flousyDb, "campaign_codes")),
    getDocs(collection(flousyDb, "campaign_attributions")),
  ]);
  const attached = new Map<string, number>();
  const activated = new Map<string, number>();
  for (const snap of attributions.docs) {
    const data = snap.data();
    const code = String(data.code ?? "");
    attached.set(code, (attached.get(code) ?? 0) + 1);
    if (data.status === "activated") activated.set(code, (activated.get(code) ?? 0) + 1);
  }
  return codes.docs
    .map((snap) => ({
      code: snap.id,
      label: String(snap.data().label ?? ""),
      kind: snap.data().kind === "creator" ? ("creator" as const) : ("campaign" as const),
      active: snap.data().active === true,
      attached: attached.get(snap.id) ?? 0,
      activated: activated.get(snap.id) ?? 0,
    }))
    .sort((a, b) => b.attached - a.attached || a.code.localeCompare(b.code));
}

export async function saveCampaign(input: {
  code: string;
  label: string;
  kind: "creator" | "campaign";
  active: boolean;
  isNew: boolean;
}) {
  if (!flousyDb) throw new Error("Firebase is not configured.");
  await setDoc(
    doc(flousyDb, "campaign_codes", input.code),
    {
      label: input.label.trim().slice(0, 60),
      kind: input.kind,
      active: input.active,
      updatedAt: serverTimestamp(),
      ...(input.isNew ? { createdAt: serverTimestamp() } : {}),
    },
    { merge: true },
  );
}

export async function isFlousyAdmin(uid: string) {
  if (!flousyDb) return false;
  const configuredOwnerUid = String(import.meta.env.VITE_FLOUSY_OWNER_UID ?? "").trim();
  if (configuredOwnerUid && configuredOwnerUid !== uid) return false;
  const ownerSnapshot = await getDoc(doc(flousyDb, "admin_users", uid));
  return ownerSnapshot.exists() && ownerSnapshot.data().role === "owner";
}
