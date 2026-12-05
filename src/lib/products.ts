/* =========================================================================
   What Nuvora sells besides single stocks: index funds, curated baskets, a
   pooled government-bond basket and single bonds. Shared by the server
   (order pricing) and the browser (display). Rates marked [verify] are
   sample values: check them against Bangladesh Bank before the demo.
   ========================================================================= */
import { BONDS, STOCKS, stockOf } from "./invest";
import type { CseIndices, Indices } from "./market";

/* ── single bonds ───────────────────────────────────────────────────────── */
export interface BondInfo {
  id: string;
  name: string;
  type: "T-bill" | "Treasury bond" | "Sukuk";
  months: number;
  /** Yearly yield (T-bills, bonds) or rental rate (Sukuk). [verify against Bangladesh Bank auction results] */
  rate: number;
  halal: boolean;
  /** How interest is paid. */
  pays: string;
  blurb: string;
}
/** Smallest single-bond order. Auctions need ৳1 lakh; Nuvora pools orders so you can buy a slice. */
export const BOND_MIN = 1000;
export const BOND_CATALOG: BondInfo[] = [
  { id: "tbill91", name: "91-day T-bill", type: "T-bill", months: 3, rate: 0.109, halal: false, pays: "At maturity", blurb: "The shortest government loan. Your money back with interest in three months." },
  { id: "tbill182", name: "182-day T-bill", type: "T-bill", months: 6, rate: 0.1105, halal: false, pays: "At maturity", blurb: "Six months, a little more interest than the 91-day bill." },
  { id: "tbill364", name: "364-day T-bill", type: "T-bill", months: 12, rate: 0.1115, halal: false, pays: "At maturity", blurb: "One year. A common home for savings you won't need this year." },
  { id: "bgtb2", name: "2-year Treasury bond", type: "Treasury bond", months: 24, rate: 0.112, halal: false, pays: "Every 6 months", blurb: "Pays interest twice a year, then returns your money after two years." },
  { id: "bgtb5", name: "5-year Treasury bond", type: "Treasury bond", months: 60, rate: 0.114, halal: false, pays: "Every 6 months", blurb: "A five-year loan to the government with a steady half-yearly income." },
  { id: "bgtb10", name: "10-year Treasury bond", type: "Treasury bond", months: 120, rate: 0.1165, halal: false, pays: "Every 6 months", blurb: "Higher interest for locking money away for ten years." },
  { id: "bgtb20", name: "20-year Treasury bond", type: "Treasury bond", months: 240, rate: 0.1195, halal: false, pays: "Every 6 months", blurb: "The longest bond. Best for very long goals such as retirement." },
  { id: "sukuk", name: "Govt. Sukuk (5-year)", type: "Sukuk", months: 60, rate: 0.092, halal: true, pays: "Every 6 months", blurb: "Shariah-compliant: you share in rent from government assets instead of earning interest." },
];
export const bondOf = (id: string) => BOND_CATALOG.find((b) => b.id === id);
export const addMonths = (d: Date, m: number) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m, d.getUTCDate()));

/** The sample portfolio's bonds as holdings. New accounts and the demo start with these. */
export const SAMPLE_BOND_HOLDINGS = BONDS.map((b) => ({
  id: b.id, bondId: b.id, amount: b.amount, rate: b.rate, maturity: b.maturity,
  boughtOn: addMonths(new Date(`${b.maturity}T00:00:00Z`), -(bondOf(b.id)?.months ?? 3)).toISOString().slice(0, 10),
}));

/* ── funds and baskets ──────────────────────────────────────────────────── */
export type IndexKey = "dsex" | "ds30" | "dses" | "cse30" | "csi";
export type Part = { code: string; w: number } | { fund: string; w: number };
export interface Fund {
  code: string;
  name: string;
  kind: "index" | "basket" | "bonds";
  halal: boolean;
  risk: "Low" | "Medium" | "High";
  /** Yearly management fee, already inside the unit price. */
  fee: number;
  blurb: string;
  /** Index funds: which index, and the divisor that turns index points into a unit price. */
  index?: IndexKey;
  divisor?: number;
  /** Baskets: weights add up to 1. */
  parts?: Part[];
}
/** Smallest fund or basket order. */
export const FUND_MIN = 100;

/** The bond basket started at ৳10 a unit on this day and grows at its yield. */
const BOND_BASKET_START = Date.UTC(2026, 0, 1);
export const BOND_BASKET_PARTS = [
  { id: "tbill91", w: 0.3 },
  { id: "tbill364", w: 0.3 },
  { id: "bgtb2", w: 0.2 },
  { id: "bgtb5", w: 0.2 },
];
export const BOND_BASKET_YIELD = BOND_BASKET_PARTS.reduce((a, p) => a + p.w * (bondOf(p.id)?.rate ?? 0), 0);

export const FUNDS: Fund[] = [
  { code: "NV-DSEX", name: "DSEX Index Fund", kind: "index", index: "dsex", divisor: 100, halal: false, risk: "High", fee: 0.005, blurb: "Owns the whole Dhaka market in one unit. It rises and falls with the DSEX." },
  { code: "NV-DS30", name: "DS30 Index Fund", kind: "index", index: "ds30", divisor: 100, halal: false, risk: "High", fee: 0.005, blurb: "The 30 largest, most traded Dhaka companies: the blue chips." },
  { code: "NV-DSES", name: "DSES Shariah Index Fund", kind: "index", index: "dses", divisor: 100, halal: true, risk: "High", fee: 0.005, blurb: "Only Shariah-screened Dhaka companies, following the DSES." },
  { code: "NV-CSE30", name: "CSE30 Index Fund", kind: "index", index: "cse30", divisor: 1000, halal: false, risk: "High", fee: 0.005, blurb: "Chittagong's 30 leading companies, following the CSE30." },
  { code: "NV-CSI", name: "CSI Shariah Index Fund", kind: "index", index: "csi", divisor: 100, halal: true, risk: "High", fee: 0.005, blurb: "Chittagong's Shariah index, the CSI." },
  { code: "BK-BLUE", name: "Blue-chip basket", kind: "basket", halal: false, risk: "Medium", fee: 0.004, blurb: "Big, well-known companies that have paid dividends for years.",
    parts: [{ code: "SQURPHARMA", w: 0.25 }, { code: "GP", w: 0.2 }, { code: "BATBC", w: 0.15 }, { code: "BXPHARMA", w: 0.15 }, { code: "MARICO", w: 0.15 }, { code: "LHB", w: 0.1 }] },
  { code: "BK-DIV", name: "Dividend basket", kind: "basket", halal: false, risk: "Medium", fee: 0.004, blurb: "Chosen for high, steady cash dividends.",
    parts: [{ code: "MARICO", w: 0.25 }, { code: "BERGERPBL", w: 0.2 }, { code: "GP", w: 0.2 }, { code: "SQURPHARMA", w: 0.15 }, { code: "BATBC", w: 0.1 }, { code: "OLYMPIC", w: 0.1 }] },
  { code: "BK-HALAL", name: "Halal basket", kind: "basket", halal: true, risk: "Medium", fee: 0.004, blurb: "Only Shariah-screened stocks (DSES list). Purification is still worked out for you.",
    parts: [{ code: "SQURPHARMA", w: 0.25 }, { code: "BXPHARMA", w: 0.2 }, { code: "MARICO", w: 0.15 }, { code: "BERGERPBL", w: 0.15 }, { code: "OLYMPIC", w: 0.15 }, { code: "LHB", w: 0.1 }] },
  { code: "BK-BOND", name: "Bond-heavy basket", kind: "basket", halal: false, risk: "Low", fee: 0.004, blurb: "Mostly government bonds for calm, with some blue chips for growth.",
    parts: [{ fund: "NV-BONDS", w: 0.7 }, { code: "SQURPHARMA", w: 0.1 }, { code: "MARICO", w: 0.1 }, { code: "GP", w: 0.1 }] },
  { code: "NV-BONDS", name: "Government bond basket", kind: "bonds", halal: false, risk: "Low", fee: 0.005, blurb: "T-bills and Treasury bonds pooled together, so you can own government bonds from ৳100." },
];
export const fundOf = (code: string) => FUNDS.find((f) => f.code === code);

/** Live (or sample) market numbers that prices are worked out from. */
export interface PriceSource { stock: (code: string) => number; indices: Indices; cse: CseIndices }

/** Unit price of the bond basket on a day: ৳10 at launch, growing at its yield after fees. */
export function bondBasketNav(now: Date) {
  const years = Math.max(0, (now.getTime() - BOND_BASKET_START) / (365 * 864e5));
  return 10 * Math.pow(1 + BOND_BASKET_YIELD - (fundOf("NV-BONDS")?.fee ?? 0), years);
}

/** Unit price of a fund or basket now. 0 when a price is missing. Baskets start at ৳10 at the 4 Dec 2026 close. */
export function fundPrice(code: string, src: PriceSource, now: Date): number {
  const f = fundOf(code);
  if (!f) return 0;
  if (f.kind === "bonds") return bondBasketNav(now);
  if (f.kind === "index") {
    const k = f.index!;
    const v = k === "cse30" || k === "csi" ? src.cse[k]?.value : src.indices[k]?.value;
    return v ? v / (f.divisor ?? 100) : 0;
  }
  let nav = 0;
  for (const p of f.parts ?? []) {
    if ("fund" in p) { nav += p.w * (fundPrice(p.fund, src, now) / 10); continue; }
    const base = stockOf(p.code)?.samplePrice ?? 0;
    const live = src.stock(p.code);
    if (!base || !live) return 0;
    nav += p.w * (live / base);
  }
  return 10 * nav;
}

/** Today's move of a fund in %, for index funds (from the index) and baskets (from their stocks). */
export function fundChange(code: string, src: PriceSource, quotePct: (code: string) => number): number {
  const f = fundOf(code);
  if (!f || f.kind === "bonds") return 0;
  if (f.kind === "index") {
    const k = f.index!;
    return (k === "cse30" || k === "csi" ? src.cse[k]?.changePercent : src.indices[k]?.changePercent) ?? 0;
  }
  return (f.parts ?? []).reduce((a, p) => a + p.w * ("fund" in p ? 0 : quotePct(p.code)), 0);
}

/** Names of a basket's parts, for display. */
export const partLabel = (p: Part) => ("fund" in p ? fundOf(p.fund)?.name ?? p.fund : STOCKS.find((s) => s.code === p.code)?.name ?? p.code);

/* ── the Dhaka Stock Exchange session ───────────────────────────────────── */
/** DSE trades Sunday to Thursday, 10:00–14:30 Dhaka time (UTC+6). Public holidays are not modelled. */
const OPEN_MIN = 10 * 60, CLOSE_MIN = 14 * 60 + 30;
const dhaka = (now: Date) => new Date(now.getTime() + 6 * 3600e3); // read with getUTC*
export function marketOpen(now: Date) {
  const d = dhaka(now), day = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes();
  return day !== 5 && day !== 6 && m >= OPEN_MIN && m < CLOSE_MIN;
}
/** When the next session opens (a real instant), for "queued until …". */
export function nextOpen(now: Date): Date {
  const d = dhaka(now);
  for (let i = 0; i < 8; i++) {
    const day = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + i, 10, 0));
    const wd = day.getUTCDay();
    if (wd === 5 || wd === 6) continue;
    if (day.getTime() > d.getTime()) return new Date(day.getTime() - 6 * 3600e3);
  }
  return now;
}

/* ── comparing where savings can go, after tax and inflation ────────────── */
export interface SavingOption { id: string; name: string; rate: number; tax: (tin: boolean) => number; note: string; halal: boolean }
/** Sample rates [verify against bank and National Savings Directorate rates]. */
export const SAVING_OPTIONS: SavingOption[] = [
  { id: "savings", name: "Bank savings account", rate: 0.035, tax: (tin) => (tin ? 0.1 : 0.15), note: "Instant access, low interest.", halal: false },
  { id: "fdr", name: "Fixed deposit (FDR), 1 year", rate: 0.1, tax: (tin) => (tin ? 0.1 : 0.15), note: "Locked for a year; breaking it early costs interest.", halal: false },
  { id: "sanchay", name: "Sanchayapatra (5-year)", rate: 0.1193, tax: () => 0.1, note: "Government savings certificate. Buying limits apply; early encashment pays less.", halal: false },
  { id: "basket", name: "Nuvora bond basket", rate: BOND_BASKET_YIELD - 0.005, tax: (tin) => (tin ? 0.1 : 0.15), note: "Government T-bills and bonds from ৳100; sell any day.", halal: false },
];
/** Yearly inflation used by default [verify against the latest BBS figure]. */
export const INFLATION = 0.085;
