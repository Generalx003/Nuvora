"use client";
/* =========================================================================
   Made-up market data. Same shape as the real BD Stock API, so the dashboard
   works unchanged, but nothing is fetched: every number below is generated
   in the browser from a fixed seed. Not real prices.
   ========================================================================= */
import { useMemo } from "react";
import { STOCKS, TODAY } from "./invest";
import { SAMPLE_CSE, SAMPLE_INDICES, type DseStatus, type Indices, type Quote, type Row } from "./market";
import { CSI_CODES, SUMMARY_SNAPSHOT } from "./snapshot";

export {
  SAMPLE_CSE, bars, quotes, toCseQuote, toQuote, toSummary,
  type Bar, type CseIndices, type DseStatus, type IndexValue, type Indices, type MarketSummary, type Quote, type Row, type Session,
} from "./market";

/** A repeatable random number in [0, 1) for a text seed. */
function rand(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Extra made-up tickers, so the market list isn't only our eight sample stocks. */
const EXTRA: [string, number][] = [
  ["BEXIMCO", 115.4], ["BRACBANK", 52.3], ["CITYBANK", 21.6], ["DBH", 58.9], ["EBL", 27.4], ["HEIDELBCEM", 241.7],
  ["ISLAMIBANK", 33.8], ["KPCL", 19.2], ["LANKABAFIN", 22.5], ["MJLBD", 88.6], ["NBL", 6.9], ["PUBALIBANK", 29.1],
  ["RENATA", 712.5], ["ROBI", 28.4], ["SUMITPOWER", 21.9], ["SINGERBD", 132.7], ["TITASGAS", 34.2], ["UPGDCL", 128.3],
  ["WALTONHIL", 506.8], ["ACI", 214.6], ["BSRMLTD", 89.7], ["DUTCHBANGL", 54.1], ["IFIC", 9.8], ["ORIONPHARM", 61.3],
];
const BASE_PRICES: [string, number][] = [...STOCKS.map((s): [string, number] => [s.code, s.samplePrice]), ...EXTRA];

/** Today's made-up quotes. Our sample stocks keep their sample price as the last trade. */
const FAKE_QUOTES: Quote[] = BASE_PRICES.map(([code, ltp]) => {
  const pct = (rand(`${code}:pct`) - 0.5) * 6; // within ±3%
  const ycp = Math.round((ltp / (1 + pct / 100)) * 10) / 10;
  const change = Math.round((ltp - ycp) * 10) / 10;
  const volume = Math.round(20000 + rand(`${code}:vol`) * 2_000_000);
  return {
    code, ltp, ycp, change, pct: ycp ? (change / ycp) * 100 : 0,
    high: Math.round(Math.max(ltp, ycp) * (1 + rand(`${code}:hi`) * 0.012) * 10) / 10,
    low: Math.round(Math.min(ltp, ycp) * (1 - rand(`${code}:lo`) * 0.012) * 10) / 10,
    trade: Math.round(volume / (40 + rand(`${code}:tr`) * 160)),
    value: Math.round(((volume * ltp) / 1e6) * 100) / 100,
    volume,
  };
});
const quoteOf = (code: string) => FAKE_QUOTES.find((q) => q.code === code);

/* rows in the API's own formats, so the existing parsers read them */
const dseRow = (q: Quote): Row => ({
  "TRADING CODE": q.code, "LTP*": String(q.ltp), "YCP*": String(q.ycp), CHANGE: String(q.change), HIGH: String(q.high), LOW: String(q.low),
  TRADE: String(q.trade), "VALUE (mn)": String(q.value), VOLUME: String(q.volume),
});
const cseRow = (q: Quote): Row => ({
  stockCode: q.code, ltp: String(q.ltp), ycp: String(q.ycp), high: String(q.high), low: String(q.low),
  trade: String(Math.round(q.trade / 8)), valueMn: String(Math.round((q.value / 9) * 100) / 100), volume: String(Math.round(q.volume / 9)),
});
const byValue = [...FAKE_QUOTES].sort((a, b) => b.value - a.value);

/** About a year of daily closes (Sunday–Thursday), ending at today's made-up price. */
function history(code: string): Row[] {
  const q = quoteOf(code);
  if (!q) return [];
  const rows: Row[] = [];
  let close = q.ltp;
  for (let i = 0; i < 366; i++) {
    const d = new Date(TODAY.getTime() - i * 864e5);
    const wd = d.getUTCDay();
    if (wd === 5 || wd === 6) continue;
    const day = d.toISOString().slice(0, 10);
    const swing = close * (0.004 + rand(`${code}:${day}:s`) * 0.012);
    rows.push({ DATE: day, "CLOSEP*": close.toFixed(1), HIGH: (close + swing).toFixed(1), LOW: (close - swing).toFixed(1), VOLUME: String(Math.round(q.volume * (0.5 + rand(`${code}:${day}:v`)))) });
    close = Math.max(1, close / (1 + (rand(`${code}:${day}`) - 0.49) * 0.03)); // walk backwards in time
  }
  return rows;
}

const CSE_LISTS: Record<string, string[]> = {
  latest: FAKE_QUOTES.map((q) => q.code),
  cse30: byValue.slice(0, 30).map((q) => q.code),
  cse50: byValue.map((q) => q.code),
  cscx: byValue.slice(0, 24).map((q) => q.code),
  caspi: FAKE_QUOTES.map((q) => q.code),
  csi: [...CSI_CODES, "ACI", "RENATA", "ORIONPHARM", "SINGERBD"],
};

/** The made-up answer for an API path, or null if the real API had no such endpoint. */
function fake(path: string): unknown {
  const u = new URL(path, "http://x");
  const p = u.pathname;
  const sym = u.searchParams.get("symbol") ?? u.searchParams.get("code");
  if (p === "/v1/dse/market-summary") return SUMMARY_SNAPSHOT;
  if (p === "/v1/dse/latest") return FAKE_QUOTES.map(dseRow);
  if (p === "/v1/dse/dsex-index") return SAMPLE_INDICES;
  if (p === "/v1/dse/top30") return byValue.slice(0, 30).map(dseRow);
  if (p === "/v1/dse/dsexdata") return sym ? [quoteOf(sym)].filter((q): q is Quote => !!q).map(dseRow) : FAKE_QUOTES.map(dseRow);
  if (p === "/v1/dse/historical") return sym ? history(sym) : [];
  if (p === "/v1/cse/indices") return SAMPLE_CSE;
  const list = p.startsWith("/v1/cse/") ? CSE_LISTS[p.slice(8)] : undefined;
  if (list) return (sym ? [sym] : list).map(quoteOf).filter((q): q is Quote => !!q).map(cseRow);
  return null;
}

/** Any endpoint, answered at once from the made-up data. Same signature as the live version. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function useApi<T>(path: string | null, _ttl = 0) {
  return useMemo(() => {
    const data = path ? (fake(path) as T | null) : null;
    return { data, error: !!path && data === null, loading: false };
  }, [path]);
}

/** Made-up prices and indices. Same shape as the live feed; status "sample" so screens label them. */
export function useDse(): { status: DseStatus; quotes: Quote[]; indices: Indices; at: Date | null; source: string } {
  return { status: "sample", quotes: FAKE_QUOTES, indices: SAMPLE_INDICES, at: null, source: "made-up data" };
}
