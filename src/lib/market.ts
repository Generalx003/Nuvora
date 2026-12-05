/* Market data types, row parsers and sample data. No network calls: the landing page uses fixed figures. */
import { STOCKS } from "./invest";


export interface Quote {
  code: string; ltp: number; high: number; low: number; ycp: number;
  change: number; pct: number; trade: number; value: number; volume: number;
}
export interface IndexValue { name: string; value: number; change: number; changePercent: number }
export interface Indices { dsex: IndexValue; ds30: IndexValue; dses: IndexValue }
export type DseStatus = "loading" | "live" | "sample";
export type Row = Record<string, string>;

const n = (v: unknown) => {
  const x = parseFloat(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(x) ? x : 0;
};
/** DSE rows: /latest, /top30, /dsexdata. Keys like "TRADING CODE", "LTP*"; top30 and dsexdata have "% CHANGE" instead of CHANGE. */
export function toQuote(r: Row): Quote {
  const ltp = n(r["LTP*"]), ycp = n(r["YCP*"] ?? r.YCP);
  const change = r.CHANGE !== undefined ? n(r.CHANGE) : ltp - ycp;
  return {
    code: r["TRADING CODE"] ?? "", ltp, high: n(r.HIGH), low: n(r.LOW), ycp, change,
    pct: ycp ? (change / ycp) * 100 : 0, trade: n(r.TRADE), value: n(r["VALUE (mn)"]), volume: n(r.VOLUME),
  };
}
/** CSE rows: /cse/latest, /cse30, /cse50, /cscx, /caspi, /csi. Keys like stockCode, ltp, valueMn. */
export function toCseQuote(r: Row): Quote {
  const ltp = n(r.ltp), ycp = n(r.ycp), change = ltp && ycp ? ltp - ycp : 0;
  return {
    code: r.stockCode ?? "", ltp, high: n(r.high), low: n(r.low), ycp, change,
    pct: ycp ? (change / ycp) * 100 : 0, trade: n(r.trade), value: n(r.valueMn), volume: n(r.volume),
  };
}
export const quotes = (rows: Row[] | null | undefined, cse = false) => (rows ?? []).map(cse ? toCseQuote : toQuote).filter((q) => q.code);

/** /v1/dse/historical rows, oldest first. */
export interface Bar { date: string; close: number; high: number; low: number; volume: number }
export const bars = (rows: Row[] | null | undefined): Bar[] =>
  (rows ?? []).map((r) => ({ date: r.DATE ?? "", close: n(r["CLOSEP*"] ?? r["LTP*"]), high: n(r.HIGH), low: n(r.LOW), volume: n(r.VOLUME) }))
    .filter((b) => b.date && b.close).sort((a, b) => a.date.localeCompare(b.date));

/** /v1/dse/market-summary */
export interface Session { date: string; trades: number; volume: number; valueMn: number; capMn: number; dsex: number; dses: number; ds30: number }
export interface MarketSummary { sessions: Session[]; records: Record<string, { value: number; date: string }> }
export function toSummary(d: { recentData?: Row[]; highestRecords?: Record<string, { value: string; date: string }> } | null): MarketSummary | null {
  if (!d?.recentData) return null;
  const sessions = d.recentData.map((r) => {
    const [dd, mm, yy] = (r.date ?? "").split("-");
    return { date: `${yy}-${mm}-${dd}`, trades: n(r.totalTrade), volume: n(r.totalVolume), valueMn: n(r.totalValueMn), capMn: n(r.marketCapMn), dsex: n(r.dsexIndex), dses: n(r.dsesIndex), ds30: n(r.ds30Index) };
  }).filter((s) => s.dsex).sort((a, b) => a.date.localeCompare(b.date));
  const records = Object.fromEntries(Object.entries(d.highestRecords ?? {}).map(([k, v]) => [k, { value: n(v.value), date: v.date }]));
  return { sessions, records };
}

/** /v1/cse/indices */
export type CseIndices = Record<"cse30" | "cse50" | "cscx" | "caspi" | "csi", IndexValue & { previousValue: number }>;

/* Shown when the API cannot be reached (cold start, offline). DSE close, 2026-12-04. */
export const SAMPLE_QUOTES: Quote[] = STOCKS.map((s) => ({
  code: s.code, ltp: s.samplePrice, high: s.samplePrice * 1.01, low: s.samplePrice * 0.99, ycp: s.samplePrice,
  change: 0, pct: 0, trade: 0, value: 0, volume: 0,
}));
export const SAMPLE_INDICES: Indices = {
  dsex: { name: "DSEX", value: 5570.62, change: -23.55, changePercent: -0.42 },
  ds30: { name: "DS30", value: 2103.24, change: -12.95, changePercent: -0.61 },
  dses: { name: "DSES", value: 1071.26, change: 0.91, changePercent: 0.08 },
};

/* CSE indices on 2026-12-04, for when the API cannot be reached. */
const cseSample = (name: string, value: number, previousValue: number) => ({ name, value, previousValue, change: value - previousValue, changePercent: ((value - previousValue) / previousValue) * 100 });
export const SAMPLE_CSE: CseIndices = {
  cse30: cseSample("CSE30", 13438.05, 13529.23),
  cse50: cseSample("CSE50", 1090.06, 1098.22),
  cscx: cseSample("CSCX", 9241.8, 9287.66),
  caspi: cseSample("CASPI", 14975.6, 15041.71),
  csi: cseSample("CSI", 806.68, 807.98),
};
