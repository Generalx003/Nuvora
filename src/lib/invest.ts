/* =========================================================================
   Data and calculations for the first feature batch (docs/SPECS.md, L1–L7).
   Everything here is DEMO data unless it says otherwise. Figures marked
   [verify] must be checked against an official source before the demo.
   ========================================================================= */

/** The demo is pinned to one day, so every figure and date agrees (and SSR matches the client). */
export const TODAY = new Date(Date.UTC(2026, 11, 5));
export const YEAR = 2026;
/** Last month with paid dividends (0-based: 10 = Nov). December is "expected". */
export const MONTH = 10;
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* ── formatters ─────────────────────────────────────────────────────────── */
export const tk = (n: number) => `${n < 0 ? "−" : ""}৳${Math.round(Math.abs(n)).toLocaleString("en-IN")}`;
export const tk2 = (n: number) => `৳${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const num = (n: number) => Math.round(n).toLocaleString("en-IN");
export const pct = (n: number, d = 1) => `${(n * 100).toFixed(d)}%`;
export const fmtDate = (d: Date) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
export const iso = (s: string) => new Date(`${s}T00:00:00Z`);
export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 864e5);
export const monthsBetween = (a: Date, b: Date) =>
  Math.max(1, (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()));

/* ── stocks with curated dividend data (the API has no dividends) ───────── */
export interface Stock {
  code: string;
  name: string;
  sector: string;
  /** Shariah-screened (DSES constituent) [verify against the current DSES list]. */
  halal: boolean;
  face: number;
  /** Latest declared cash dividend, % of face value. */
  cash: number;
  /** Stock (bonus) dividend, % of shares held. */
  bonus: number;
  /** The year before, for comparison. */
  prevCash: number;
  recordDate: string;
  /** When cash arrives in the year: month index and share of the yearly dividend. */
  pays: { month: number; part: number }[];
  history: { year: number; cash: number }[];
  /** Non-halal income ÷ total income, for purification (curated) [verify]. */
  nonHalal: number;
  /** Fallback price when the live API is unreachable (DSE close, 2026-12-04). */
  samplePrice: number;
}

const H = (vals: number[]) => vals.map((cash, i) => ({ year: 2021 + i, cash }));

/** Demo values. Check every % and date against DSE disclosures before the demo [verify]. */
export const STOCKS: Stock[] = [
  { code: "SQURPHARMA", name: "Square Pharmaceuticals", sector: "Pharma", halal: true, face: 10, cash: 110, bonus: 0, prevCash: 105, recordDate: "2026-11-19", pays: [{ month: 0, part: 1 }], history: H([100, 105, 105, 105, 110]), nonHalal: 0.062, samplePrice: 211.8 },
  { code: "BXPHARMA", name: "Beximco Pharmaceuticals", sector: "Pharma", halal: true, face: 10, cash: 35, bonus: 0, prevCash: 30, recordDate: "2026-11-27", pays: [{ month: 0, part: 1 }], history: H([25, 30, 30, 30, 35]), nonHalal: 0.041, samplePrice: 143.6 },
  { code: "MARICO", name: "Marico Bangladesh", sector: "FMCG", halal: true, face: 10, cash: 1000, bonus: 0, prevCash: 900, recordDate: "2027-02-14", pays: [{ month: 2, part: 0.5 }, { month: 9, part: 0.5 }], history: H([800, 850, 900, 900, 1000]), nonHalal: 0.081, samplePrice: 2575 },
  { code: "BERGERPBL", name: "Berger Paints Bangladesh", sector: "Paints", halal: true, face: 10, cash: 385, bonus: 0, prevCash: 375, recordDate: "2027-06-08", pays: [{ month: 7, part: 1 }], history: H([370, 370, 375, 375, 385]), nonHalal: 0.049, samplePrice: 1504.1 },
  { code: "LHB", name: "LafargeHolcim Bangladesh", sector: "Cement", halal: true, face: 10, cash: 50, bonus: 0, prevCash: 45, recordDate: "2026-12-11", pays: [{ month: 4, part: 0.4 }, { month: 11, part: 0.6 }], history: H([35, 40, 45, 45, 50]), nonHalal: 0.028, samplePrice: 48.9 },
  { code: "OLYMPIC", name: "Olympic Industries", sector: "Food", halal: true, face: 10, cash: 47, bonus: 0, prevCash: 45, recordDate: "2026-12-17", pays: [{ month: 11, part: 1 }], history: H([40, 42, 45, 45, 47]), nonHalal: 0.067, samplePrice: 136.1 },
  { code: "GP", name: "Grameenphone", sector: "Telecom", halal: false, face: 10, cash: 280, bonus: 0, prevCash: 250, recordDate: "2027-03-02", pays: [{ month: 4, part: 0.5 }, { month: 8, part: 0.5 }], history: H([250, 250, 255, 250, 280]), nonHalal: 0, samplePrice: 231.9 },
  { code: "BATBC", name: "British American Tobacco BD", sector: "Tobacco", halal: false, face: 10, cash: 300, bonus: 0, prevCash: 250, recordDate: "2027-03-20", pays: [{ month: 4, part: 1 }], history: H([200, 250, 300, 250, 300]), nonHalal: 0, samplePrice: 179.7 },
];
export const stockOf = (code: string) => STOCKS.find((s) => s.code === code);
export const HALAL_CODES = new Set(STOCKS.filter((s) => s.halal).map((s) => s.code));

/* ── the simulated portfolio ────────────────────────────────────────────── */
export interface Holding { code: string; shares: number; avgCost: number }
export const HOLDINGS: Holding[] = [
  { code: "SQURPHARMA", shares: 40, avgCost: 204.5 },
  { code: "BXPHARMA", shares: 30, avgCost: 128.2 },
  { code: "MARICO", shares: 2, avgCost: 2410 },
  { code: "BERGERPBL", shares: 3, avgCost: 1552 },
  { code: "LHB", shares: 80, avgCost: 51.3 },
  { code: "OLYMPIC", shares: 30, avgCost: 129.4 },
  { code: "GP", shares: 20, avgCost: 262 },
  { code: "BATBC", shares: 25, avgCost: 214.6 },
];

export interface Bond { id: string; name: string; amount: number; rate: number; maturity: string; halal: boolean }
/** Sample yields [verify against Bangladesh Bank auction results]. */
export const BONDS: Bond[] = [
  { id: "tbill91", name: "91-day T-bill", amount: 5000, rate: 0.109, maturity: "2027-01-08", halal: false },
  { id: "sukuk", name: "Govt. Sukuk (5-year)", amount: 3000, rate: 0.092, maturity: "2030-12-29", halal: true },
];

/* ── L1 dividend maths ──────────────────────────────────────────────────── */
/** Withholding tax on cash dividends for individuals [verify current rates]. */
export const TAX = { withTin: 0.1, noTin: 0.15 };
export const taxRate = (tin: boolean) => (tin ? TAX.withTin : TAX.noTin);

export function dividendCalc(s: Stock, shares: number, price: number, tin: boolean) {
  const perShare = (s.face * s.cash) / 100;
  const gross = shares * perShare;
  const rate = taxRate(tin);
  const tax = gross * rate;
  return { perShare, gross, rate, tax, net: gross - tax, bonusShares: (shares * s.bonus) / 100, yield: price > 0 ? perShare / price : 0 };
}

/* ── payments: one row per dividend payment on a holding ────────────────── */
export interface Payment { code: string; month: number; year: number; gross: number; expected: boolean }
export function payments(year: "cur" | "prev", holdings = HOLDINGS): Payment[] {
  return holdings.flatMap((h) => {
    const s = stockOf(h.code);
    if (!s) return [];
    const pc = year === "cur" ? s.cash : s.prevCash;
    return s.pays.map((p) => ({
      code: h.code,
      month: p.month,
      year: year === "cur" ? YEAR : YEAR - 1,
      gross: h.shares * ((s.face * pc) / 100) * p.part,
      expected: year === "cur" && p.month > MONTH,
    }));
  });
}
export function monthly(year: "cur" | "prev", holdings = HOLDINGS) {
  const m = Array<number>(12).fill(0);
  payments(year, holdings).forEach((p) => { m[p.month] = (m[p.month] ?? 0) + p.gross; });
  return m;
}

/* ── L2 compounding ─────────────────────────────────────────────────────── */
/** Yearly values with and without reinvesting. Dividends are reinvested net of tax and purification. */
export function compound(start: number, divYield: number, growth: number, years: number) {
  const withR: number[] = [], without: number[] = [], cash: number[] = [];
  let a = start, b = start, paid = 0;
  for (let t = 0; t <= years; t++) {
    withR.push(a); without.push(b); cash.push(paid);
    paid += b * divYield;
    a *= 1 + growth + divYield;
    b *= 1 + growth;
  }
  return { withR, without, cash };
}

/* ── L4 Hajj / Umrah ────────────────────────────────────────────────────── */
/** 2025 announcements by the Ministry of Religious Affairs [verify the current year's amount]. */
export const HAJJ_BASE_YEAR = 2025;
export const HAJJ_COST = { govt: 478242, private: 510000 };
/** Typical private Umrah package [verify]. */
export const UMRAH_COST = 145000;
/** Pre-registration deposit [verify the amount and process]. */
export const PREREG = 30000;

export type Trip = "hajj" | "umrah";
export interface HajjPlan { trip: Trip; pkg: "govt" | "private"; people: number; year: number; increase: number; saved: number; monthly: number }
export const HAJJ_DEFAULT: HajjPlan = { trip: "hajj", pkg: "govt", people: 1, year: 2029, increase: 0.08, saved: 85000, monthly: 6000 };

export function hajjNumbers(p: HajjPlan) {
  const base = p.trip === "hajj" ? HAJJ_COST[p.pkg] : UMRAH_COST;
  const years = Math.max(0, p.year - HAJJ_BASE_YEAR);
  const target = base * Math.pow(1 + p.increase, years) * p.people;
  /* Hajj falls around May–June: plan to be fully funded by the start of May. */
  const by = new Date(Date.UTC(p.year, p.trip === "hajj" ? 4 : 0, 1));
  const months = monthsBetween(TODAY, by);
  const need = Math.max(0, (target - p.saved) / months);
  return { base, years, target, by, months, need, behind: p.monthly + 1 < need, funded: Math.min(1, p.saved / target), prereg: p.saved >= PREREG * p.people };
}

/* ── L5 Qurbani ─────────────────────────────────────────────────────────── */
/** The next 10 Dhul Hijjah (Umm al-Qura). Bangladesh depends on moon sighting: show ±1 day. */
export function nextEidAdha(from = TODAY) {
  const f = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric", day: "numeric", timeZone: "UTC" });
  let d = new Date(from.getTime());
  for (let i = 0; i < 400; i++) {
    const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
    if (p.month === "12" && p.day === "10") return d;
    d = new Date(d.getTime() + 864e5);
  }
  return d;
}
export type Animal = "share" | "cow" | "goat";
export const ANIMALS: { id: Animal; label: string; price: number; note: string }[] = [
  { id: "share", label: "Cow share (1/7)", price: 20000, note: "One of seven shares in a cow" },
  { id: "cow", label: "Whole cow", price: 140000, note: "A cow for the family" },
  { id: "goat", label: "Goat", price: 25000, note: "One goat" },
];
export type Safe = "tbill" | "sukuk" | "basket";
export interface QurbaniPlan { animal: Animal; price: number; saved: number; instrument: Safe }
export const QURBANI_DEFAULT: QurbaniPlan = { animal: "share", price: 20000, saved: 9000, instrument: "sukuk" };

/* ── L6 forex (sample until the Bangladesh Bank feed is connected) ──────── */
export interface Fx { code: string; name: string; rate: number; hue: number; history: number[] }
function walk(seed: number, end: number, n = 30) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let k = 0; k < 8; k++) rnd(); /* small seeds give a near-zero first draw: warm up */
  const out = [end];
  for (let i = 1; i < n; i++) out.unshift(+((out[0] ?? end) * (1 + (rnd() - 0.5) * 0.006)).toFixed(4));
  return out;
}
const FX_BASE: [string, string, number, number][] = [
  ["USD", "US dollar", 121.95, 210], ["SAR", "Saudi riyal", 32.48, 150], ["AED", "UAE dirham", 33.2, 20],
  ["QAR", "Qatari riyal", 33.47, 330], ["KWD", "Kuwaiti dinar", 397.1, 45], ["OMR", "Omani rial", 316.8, 0],
  ["MYR", "Malaysian ringgit", 28.62, 230], ["SGD", "Singapore dollar", 93.9, 350], ["GBP", "British pound", 162.4, 260], ["EUR", "Euro", 141.3, 200],
];
export const FX: Fx[] = FX_BASE.map(([code, name, rate, hue], i) => ({ code, name, rate, hue, history: walk(1000 + i * 977, rate) }));

/* ── L7 news (demo items, written to show the layout, not real disclosures) ── */
export type NewsKind = "psi" | "quarterly" | "dividend" | "agm";
export interface News {
  id: string; code: string; kind: NewsKind; daysAgo: number; title: string; summary: string;
  quarter?: { label: string; eps: number; epsPrev: number; nav: number; navPrev: number; nocfps: number; nocfpsPrev: number };
}
export const NEWS_KIND: Record<NewsKind, string> = { psi: "Price-sensitive", quarterly: "Quarterly", dividend: "Dividend", agm: "AGM & record date" };
export const NEWS: News[] = [
  { id: "n1", code: "OLYMPIC", kind: "agm", daysAgo: 1, title: "Record date set for the final dividend", summary: "Shareholders on the register at the record date get the declared cash dividend. Buy before the record date to qualify." },
  { id: "n2", code: "SQURPHARMA", kind: "quarterly", daysAgo: 3, title: "Q1 results (July–September)", summary: "Earnings per share went up against the same quarter last year. Net asset value per share also rose.", quarter: { label: "Q1 FY27", eps: 6.12, epsPrev: 5.48, nav: 128.4, navPrev: 117.9, nocfps: 7.31, nocfpsPrev: 7.62 } },
  { id: "n3", code: "LHB", kind: "dividend", daysAgo: 5, title: "Board recommends a cash dividend", summary: "The board recommended a cash dividend as a % of the ৳10 face value. It still needs shareholder approval at the AGM." },
  { id: "n4", code: "GP", kind: "psi", daysAgo: 6, title: "Price-sensitive information: spectrum payment", summary: "The company disclosed a large one-off payment. Read the original before drawing any conclusion." },
  { id: "n5", code: "BXPHARMA", kind: "quarterly", daysAgo: 8, title: "Q1 results (July–September)", summary: "Earnings per share fell against the same quarter last year, while operating cash flow improved.", quarter: { label: "Q1 FY27", eps: 2.41, epsPrev: 2.66, nav: 96.2, navPrev: 92.8, nocfps: 3.9, nocfpsPrev: 3.12 } },
  { id: "n6", code: "BATBC", kind: "agm", daysAgo: 11, title: "AGM date announced", summary: "The annual general meeting date and venue were announced. Shareholders can vote on the dividend there." },
  { id: "n7", code: "WALTONHIL", kind: "quarterly", daysAgo: 12, title: "Q1 results (July–September)", summary: "Earnings per share went up against the same quarter last year.", quarter: { label: "Q1 FY27", eps: 4.86, epsPrev: 3.95, nav: 211.5, navPrev: 204.2, nocfps: 5.4, nocfpsPrev: 6.1 } },
  { id: "n8", code: "MARICO", kind: "dividend", daysAgo: 14, title: "Interim cash dividend declared", summary: "An interim cash dividend was declared for the half year. The record date is in the announcement." },
  { id: "n9", code: "BERGERPBL", kind: "psi", daysAgo: 19, title: "Price-sensitive information: new factory line", summary: "The company announced a capacity expansion. Production is expected to start next year." },
];
export const dseLink = (code: string) => `https://www.dsebd.org/displayCompany.php?name=${encodeURIComponent(code)}`;

/* ── a nice y-axis ceiling and floor ────────────────────────────────────── */
export function niceScale(lo: number, hi: number, zero = true) {
  const pad = (hi - lo) * 0.25 || hi * 0.01;
  const min0 = zero ? 0 : lo - pad;
  const top = zero ? hi * 1.04 : hi + pad;
  const raw = (top - min0) / 4 || 1;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw) ?? 10) * p;
  const min = zero ? 0 : Math.floor(min0 / step) * step;
  let max = min + step * 4;
  while (max < top) max += step; /* a floor rounded down can leave the top short */
  return { min, max };
}
