"use client";
/**
 * Everything below the Skyline hero. No card grids: each section is built from the product's own
 * numbers (DSE data (a fixed snapshot), the dividend arithmetic, real goal dates, the two Shariah lists).
 */

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { ANIMALS, HAJJ_DEFAULT, STOCKS, TODAY, daysBetween, dividendCalc, fmtDate, hajjNumbers, iso, nextEidAdha, num, tk, tk2 } from "@/lib/invest";
import { SAMPLE_INDICES, toSummary, type Session } from "@/lib/market";
import { CSI_CODES, SUMMARY_SNAPSHOT } from "@/lib/snapshot";
import { CloudShader } from "@/components/ui/cloud-shader";
import { BrandMark } from "@/components/ui/skyline-freelance-hero";


const MUTED = "text-[#5d5e64]";
const RULE = "border-[#e2e0dc]";
const MONO = "[font-family:var(--font-geist-mono),ui-monospace,monospace]";
const SANS = "[font-family:'Satoshi',ui-sans-serif,system-ui,sans-serif]";
const BTN = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-b from-[#312d2f] via-[#1d1a1b] to-[#110f10] px-6 py-3 text-[14.5px] font-medium text-white shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.28),0_12px_28px_-10px_rgba(18,16,17,0.5)] transition-transform hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500";

const fix2 = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(2)}`;
const tone = (n: number) => (n > 0 ? "text-emerald-700" : n < 0 ? "text-rose-700" : "text-[#5d5e64]");

const Wrap = ({ id, children, className = "" }: { id?: string; children: ReactNode; className?: string }) => (
  <section id={id} className={`scroll-mt-24 px-4 sm:px-6 ${className}`}>
    <div className="mx-auto max-w-[1160px]">{children}</div>
  </section>
);

/* ── 1. tape: the most traded stocks, moving ─────────────────────────── */
function Spark({ sessions }: { sessions: Session[] }) {
  if (sessions.length < 2) {
    return <div className={`grid h-[240px] place-items-center border-y border-dashed ${RULE} text-[14px] ${MUTED}`}>Loading the last month of sessions…</div>;
  }
  const W = 700, H = 240;
  const v = sessions.map((s) => s.dsex);
  const lo = Math.min(...v), hi = Math.max(...v), pad = (hi - lo) * 0.15 || 1;
  const x = (i: number) => (i / (v.length - 1)) * W;
  const y = (n: number) => H - ((n - lo + pad) / (hi - lo + 2 * pad)) * H;
  const d = v.map((n, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(n).toFixed(1)}`).join(" ");
  const last = v[v.length - 1]!;
  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img" aria-label={`DSEX over the last ${v.length} sessions, from ${fix2(v[0]!)} to ${fix2(last)}`}>
        <defs>
          <linearGradient id="bd-spark" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#6f9fd4" stopOpacity=".32" />
            <stop offset="1" stopColor="#6f9fd4" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${d} L${W} ${H} L0 ${H} Z`} fill="url(#bd-spark)" />
        <path d={d} fill="none" stroke="#141314" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <circle cx={W} cy={y(last)} r="4.5" fill="#141314" />
      </svg>
      <figcaption className={`mt-3 flex flex-wrap justify-between gap-2 text-[13px] tabular-nums ${MUTED}`}>
        <span>{fmtDate(iso(sessions[0]!.date))}</span>
        <span>{v.length} sessions · high {fix2(hi)} · low {fix2(lo)}</span>
        <span>{fmtDate(iso(sessions[sessions.length - 1]!.date))}</span>
      </figcaption>
    </figure>
  );
}

function Market() {
  const summary = toSummary(SUMMARY_SNAPSHOT);
  const { dsex, dses, ds30 } = SAMPLE_INDICES;
  return (
    <Wrap id="market" className="pb-24 pt-20 sm:pt-28">
      <div className={`flex flex-wrap items-baseline justify-between gap-3 border-b ${RULE} pb-4 text-[14px]`}>
        <h2 className="font-semibold text-[#141314]">Dhaka Stock Exchange</h2>
        <p className={MUTED}>Closing figures, 3 Dec 2026</p>
      </div>
      <div className="grid gap-14 pt-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
        <div>
          <p className={`text-[15px] ${MUTED}`}>DSEX, the broad index</p>
          <p className="mt-2 text-[clamp(64px,9.5vw,124px)] font-bold leading-[0.9] tracking-[-0.05em] text-[#141314] tabular-nums">{fix2(dsex.value)}</p>
          <p className={`mt-4 text-[18px] font-semibold tabular-nums ${tone(dsex.change)}`}>{signed(dsex.change)} points · {signed(dsex.changePercent)}%</p>
          <dl className={`mt-10 grid grid-cols-2 gap-6 border-t ${RULE} pt-5`}>
            {([["DSES", "Shariah index", dses], ["DS30", "30 largest", ds30]] as const).map(([k, label, x]) => (
              <div key={k}>
                <dt className={`text-[13px] ${MUTED}`}>{k} · {label}</dt>
                <dd className="m-0 mt-1 text-[24px] font-bold tracking-[-0.02em] text-[#141314] tabular-nums">
                  {fix2(x.value)} <span className={`text-[14px] font-semibold ${tone(x.change)}`}>{signed(x.changePercent)}%</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <Spark sessions={summary?.sessions ?? []} />
      </div>
    </Wrap>
  );
}

/* ── 3. one year of saving, as a passbook ────────────────────────────── */
/* A select that is only as wide as the chosen option: an invisible copy of the label sizes it. */
function Pick({ value, shown, onChange, label, children }: { value: string; shown: string; onChange: (v: string) => void; label: string; children: ReactNode }) {
  return (
    <span className="relative inline-block whitespace-nowrap border-b-[3px] border-[#6f9fd4] font-bold text-[#141314] focus-within:border-[#141314]">
      <span aria-hidden="true" className="invisible pr-[0.75em]">{shown}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 w-full cursor-pointer appearance-none bg-transparent font-bold text-inherit focus-visible:outline-none">
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-0 top-1/2 h-[0.55em] w-[0.55em] -translate-y-1/3" />
    </span>
  );
}

function Money() {
  const [monthly, setMonthly] = useState(1000);
  const [code, setCode] = useState("SQURPHARMA");
  const [tin, setTin] = useState(true);
  const s = STOCKS.find((x) => x.code === code) ?? STOCKS[0]!;
  const price = s.samplePrice;
  const saved = monthly * 12;
  const shares = Math.floor(saved / price);
  const r = dividendCalc(s, shares, price, tin);
  const purify = s.halal ? r.gross * s.nonHalal : 0;
  const spare = saved - shares * price + r.net - purify;
  const more = Math.floor(spare / price);

  const rows: [string, ReactNode, string][] = [
    ["Save", <>12 months of {tk(monthly)}, from your mobile wallet</>, `+${tk2(saved)}`],
    ["Buy", <>{num(shares)} shares of {s.code} at {tk2(price)} (sample price)</>, `−${tk2(shares * price)}`],
  ];
  if (shares > 0) {
    rows.push(
      ["Dividend", <>{s.cash}% of the ৳{s.face} face value is {tk2(r.perShare)} a share (last record date {fmtDate(iso(s.recordDate))})</>, `+${tk2(r.gross)}`],
      ["Tax", <>Withheld at source: {Math.round(r.rate * 100)}% {tin ? "with a TIN" : "without a TIN"}</>, `−${tk2(r.tax)}`],
      s.halal
        ? ["Purify", <>{(s.nonHalal * 100).toFixed(1)}% of {s.code}&apos;s income is not halal, so that share of the dividend goes to charity</>, `−${tk2(purify)}`]
        : ["Purify", <>{s.code} is not Shariah-screened. The halal filter would hide it</>, "—"],
      ["Reinvest", <>What is left buys {num(more)} more {more === 1 ? "share" : "shares"}</>, `−${tk2(more * price)}`],
    );
  }

  return (
    <Wrap id="money" className="py-24 sm:py-32">
      <h2 className="max-w-[980px] text-balance text-[30px] font-medium leading-[1.35] tracking-[-0.025em] text-[#141314] sm:text-[42px]">
        I can put aside{" "}
        <Pick label="Monthly amount" shown={tk(monthly)} value={String(monthly)} onChange={(v) => setMonthly(Number(v))}>
          {[100, 500, 1000, 2000, 5000].map((a) => <option key={a} value={a}>{tk(a)}</option>)}
        </Pick>{" "}
        a month for{" "}
        <span className="whitespace-nowrap">
          <Pick label="Stock" shown={s.name} value={code} onChange={setCode}>
            {STOCKS.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
          </Pick>,
        </span>{" "}
        and I{" "}
        <Pick label="TIN" shown={tin ? "have" : "don't have"} value={tin ? "y" : "n"} onChange={(v) => setTin(v === "y")}>
          <option value="y">have</option>
          <option value="n">don&apos;t have</option>
        </Pick>{" "}
        a TIN.
      </h2>

      <div className="mt-14 grid gap-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:items-end">
        <div className={`border-y-2 border-[#141314] ${MONO}`}>
          <div className={`grid grid-cols-[84px_minmax(0,1fr)_auto] gap-4 border-b ${RULE} py-3 text-[11.5px] uppercase tracking-[0.12em] ${MUTED} sm:grid-cols-[120px_minmax(0,1fr)_auto]`}>
            <span>Step</span><span>Entry</span><span className="text-right">Taka</span>
          </div>
          {rows.map(([k, text, amt]) => (
            <div key={k} className={`grid grid-cols-[84px_minmax(0,1fr)_auto] items-baseline gap-4 border-b ${RULE} py-4 last:border-b-0 sm:grid-cols-[120px_minmax(0,1fr)_auto]`}>
              <span className="text-[12.5px] font-semibold uppercase tracking-[0.08em] text-[#141314]">{k}</span>
              <span className={`${SANS} text-[14.5px] leading-[1.55] ${MUTED}`}>{text}</span>
              <span className="text-right text-[14px] font-semibold text-[#141314] tabular-nums">{amt}</span>
            </div>
          ))}
        </div>

        <div aria-live="polite">
          {shares > 0 ? (
            <>
              <p className={`text-[15px] ${MUTED}`}>After one year you own</p>
              <p className="mt-1 text-[clamp(56px,7vw,88px)] font-bold leading-[0.95] tracking-[-0.05em] text-[#141314] tabular-nums">{num(shares + more)}</p>
              <p className="mt-1 text-[18px] font-semibold text-[#141314]">shares of {s.code}, worth about {tk((shares + more) * price)}</p>
              {s.halal && <p className={`mt-4 text-[15px] ${MUTED}`}>and you gave {tk2(purify)} to charity on the way.</p>}
            </>
          ) : (
            <>
              <p className="text-[24px] font-bold leading-[1.2] tracking-[-0.02em] text-[#141314]">Not enough for one share yet.</p>
              <p className={`mt-3 text-[15px] leading-[1.6] ${MUTED}`}>{tk(saved)} does not reach one {s.code} share at {tk2(price)}. Save a little more each month, or pick a lower-priced stock.</p>
            </>
          )}
        </div>
      </div>
      <p className={`mt-8 max-w-[760px] text-[13px] leading-[1.6] ${MUTED}`}>
        Simplified: buys everything at the sample price and assumes last year&apos;s dividend is paid again. Dividend rates, dates and non-halal ratios are curated by us for the demo. Check them on dsebd.org.
      </p>
    </Wrap>
  );
}

/* ── 4. goals that have a date ───────────────────────────────────────── */
function Goals() {
  const eid = nextEidAdha();
  const days = daysBetween(TODAY, eid);
  const share = ANIMALS[0]!;
  const weeks = Math.max(1, Math.floor((days - 7) / 7));
  const h = hajjNumbers(HAJJ_DEFAULT);
  return (
    <Wrap id="goals" className="pb-24 sm:pb-32">
      <h2 className="max-w-[720px] text-balance text-[34px] font-bold leading-[1.08] tracking-[-0.035em] text-[#141314] sm:text-[48px]">
        Some money already has a date on it.
      </h2>
      <div className={`mt-12 grid border-t-2 border-[#141314] lg:grid-cols-2 lg:divide-x lg:divide-[#e2e0dc]`}>
        <article className="py-10 lg:pr-12">
          <h3 className={`text-[15px] font-semibold ${MUTED}`}>Qurbani</h3>
          <p className="mt-3 text-[clamp(64px,8vw,104px)] font-bold leading-[0.9] tracking-[-0.05em] text-[#141314] tabular-nums">{days}<span className="text-[0.32em] font-semibold tracking-[-0.02em]"> days</span></p>
          <p className={`mt-5 max-w-[440px] text-[16px] leading-[1.6] ${MUTED}`}>
            until Eid-ul-Adha, around <b className="text-[#141314]">{fmtDate(eid)}</b> (a day either way, by the moon sighting).
            A {share.label.toLowerCase()} at about {tk(share.price)} is <b className="text-[#141314]">{tk(share.price / weeks)} a week</b>, paid out a week before Eid.
          </p>
        </article>
        <article className={`border-t ${RULE} py-10 lg:border-t-0 lg:pl-12`}>
          <h3 className={`text-[15px] font-semibold ${MUTED}`}>Hajj in {HAJJ_DEFAULT.year}</h3>
          <p className="mt-3 text-[clamp(64px,8vw,104px)] font-bold leading-[0.9] tracking-[-0.05em] text-[#141314] tabular-nums">{tk(h.need)}<span className="text-[0.32em] font-semibold tracking-[-0.02em]"> /month</span></p>
          <p className={`mt-5 max-w-[440px] text-[16px] leading-[1.6] ${MUTED}`}>
            for a government package. Rising {Math.round(HAJJ_DEFAULT.increase * 100)}% a year it will cost about <b className="text-[#141314]">{tk(h.target)}</b>;
            with {tk(HAJJ_DEFAULT.saved)} saved there are {h.months} months to cover the rest.
          </p>
        </article>
      </div>
      <p className={`border-t ${RULE} pt-6 text-[15px] leading-[1.6] ${MUTED}`}>
        Goal money waits in government Sukuk or T-bills, never in shares, when the date is less than a year away.
        The app also has remittance rates for SAR, AED and USD (sample rates for now) and company news in plain language (demo items).
      </p>
    </Wrap>
  );
}

/* ── 5. the two Shariah lists, side by side ──────────────────────────── */
const Dot = ({ on, label }: { on: boolean; label: string }) => (
  <span role="img" aria-label={label} className={`inline-block h-3 w-3 rounded-full ${on ? "bg-[#141314]" : "border-[1.5px] border-[#a9a6a0]"}`} />
);

function Halal() {
  const set = CSI_CODES;
  const ex = STOCKS[0]!;
  const exGross = dividendCalc(ex, 100, ex.samplePrice, true).gross;
  return (
    <section id="halal" className="scroll-mt-24 bg-[#eef3f9] px-4 py-24 sm:px-6 sm:py-32">
      <div className="mx-auto grid max-w-[1160px] gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h2 className="text-balance text-[34px] font-bold leading-[1.08] tracking-[-0.035em] text-[#141314] sm:text-[48px]">Two Shariah lists. They don&apos;t always agree.</h2>
          <p className={`mt-5 text-[16px] leading-[1.65] ${MUTED}`}>
            Dhaka publishes the DSES index; Chittagong publishes the CSE Shariah Index. The app shows both, so you can see where they differ instead of trusting one label.
          </p>
          <div className="mt-10 border-t-2 border-[#141314] pt-5">
            <p className={`text-[13px] font-semibold uppercase tracking-[0.1em] ${MUTED}`}>Purification</p>
            <p className="mt-3 text-[20px] font-medium leading-[1.45] text-[#141314]">dividend × non-halal income ÷ total income</p>
            <p className={`mt-2 text-[15px] ${MUTED} ${MONO}`}>{tk2(exGross)} × {(ex.nonHalal * 100).toFixed(1)}% = <b className="text-[#141314]">{tk2(exGross * ex.nonHalal)}</b></p>
            <p className={`mt-1 text-[13px] ${MUTED}`}>to give away on 100 shares of {ex.code}</p>
          </div>
        </div>

        <div className="min-w-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-[14.5px]">
              <caption className="sr-only">Which of our stocks each Shariah list includes</caption>
              <thead>
                <tr className={`border-b-2 border-[#141314] text-[12.5px] uppercase tracking-[0.08em] ${MUTED}`}>
                  <th className="py-3 pr-4 font-semibold">Company</th>
                  <th className="px-3 py-3 text-center font-semibold">DSES</th>
                  <th className="px-3 py-3 text-center font-semibold">CSE Shariah</th>
                  <th className="py-3 pl-3 text-right font-semibold">Non-halal income</th>
                </tr>
              </thead>
              <tbody>
                {STOCKS.map((s) => {
                  const inCsi = set?.has(s.code) ?? false;
                  const differ = inCsi !== s.halal;
                  return (
                    <tr key={s.code} className="border-b border-[#d5dde7]">
                      <td className="py-3.5 pr-4">
                        <b className="font-semibold text-[#141314]">{s.code}</b>
                        <span className={`ml-2 hidden text-[13px] sm:inline ${MUTED}`}>{s.name}</span>
                        {differ && <span className="ml-2 whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-[11.5px] font-semibold text-amber-900">lists differ</span>}
                      </td>
                      <td className="px-3 py-3.5 text-center"><Dot on={s.halal} label={s.halal ? "On DSES" : "Not on DSES"} /></td>
                      <td className="px-3 py-3.5 text-center">
                        <Dot on={inCsi} label={inCsi ? "In CSE Shariah Index" : "Not in CSE Shariah Index"} />
                      </td>
                      <td className="py-3.5 pl-3 text-right font-semibold tabular-nums text-[#141314]">{s.halal ? `${(s.nonHalal * 100).toFixed(1)}%` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={`mt-5 text-[13px] leading-[1.6] ${MUTED}`}>
            The CSE column is the published CSI list as of 5 Dec 2026. The DSES column and income ratios are curated by us for the demo. This is a published screen, not a fatwa: ask a scholar you trust.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ── 6. what not to trust ────────────────────────────────────────────── */
const NOTES: [string, string][] = [
  ["Prices are a snapshot.", "Index and Shariah-list figures were taken from the DSE and CSE in early December 2026 and don't update. Never time a trade with them."],
  ["The portfolio is simulated.", "No real money moves yet. The demo runs on a sample portfolio so you can try every tool safely."],
  ["Dividend figures are curated.", "Rates, record dates and non-halal ratios were entered by us. Check them on dsebd.org before relying on them."],
  ["It is not advice.", "The app does the arithmetic and shows the facts. It never tells you to buy or sell."],
];

function Notes() {
  return (
    <Wrap id="notes" className="py-24 sm:py-32">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <h2 className="text-balance text-[34px] font-bold leading-[1.08] tracking-[-0.035em] text-[#141314] sm:text-[44px]">Before you trust a number</h2>
        <ul className="m-0 grid list-none gap-x-12 p-0 sm:grid-cols-2">
          {NOTES.map(([t, body]) => (
            <li key={t} className={`border-t ${RULE} py-6`}>
              <h3 className="text-[18px] font-bold tracking-[-0.015em] text-[#141314]">{t}</h3>
              <p className={`mt-2 text-[15px] leading-[1.6] ${MUTED}`}>{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </Wrap>
  );
}

/* ── 7. footer: back into the sky ────────────────────────────────────── */
const FOOTER_LINKS: { title: string; links: { label: string; href: string; external?: boolean }[] }[] = [
  { title: "On this page", links: [
    { label: "Market", href: "#market" },
    { label: "Your money", href: "#money" },
    { label: "Qurbani & Hajj", href: "#goals" },
    { label: "Shariah lists", href: "#halal" },
  ] },
  { title: "Data", links: [
    { label: "Dhaka Stock Exchange", href: "https://www.dsebd.org", external: true },
    { label: "Chittagong Stock Exchange", href: "https://www.cse.com.bd", external: true },
  ] },
  { title: "About", links: [
    { label: "Open the demo dashboard", href: "/dashboard" },
    { label: "Before you trust a number", href: "#notes" },
  ] },
];

function SkyFooter() {
  return (
    <footer className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <CloudShader className="h-full min-h-0" skyTopColor="#8fb6e0" skyBottomColor="#6f9fd4" speed={0.8} />
        {/* the page colour washes over the top (behind the text) and the bottom (into the wordmark) */}
        <div className="absolute inset-x-0 top-0 h-[52%] bg-gradient-to-b from-[#f9f8f8] via-[#f9f8f8]/75 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-[9%] bg-gradient-to-t from-[#f9f8f8] to-transparent" />
      </div>

      <div className="relative mx-auto grid max-w-[1160px] grid-cols-2 gap-x-6 gap-y-12 px-4 pt-28 sm:px-6 sm:pt-36 md:grid-cols-3 lg:grid-cols-[minmax(0,5fr)_repeat(3,minmax(0,2.2fr))]">
        <div className="col-span-2 md:col-span-3 lg:col-span-1 lg:pr-10">
          <Link href="/" className="inline-flex items-center gap-2 text-[#141314]">
            <BrandMark />
            <span className="text-[17px] font-bold tracking-[-0.03em]">Nuvora</span>
          </Link>
          <p className="mt-6 text-[22px] font-bold tracking-[-0.025em] text-[#141314]">Small savings, real ownership</p>
          <p className={`mt-3 max-w-[400px] text-[15px] leading-[1.6] ${MUTED}`}>
            Invest from ৳100 in Dhaka-listed stocks, Sukuk and T-bills, with halal screening, dividend purification and goals for Hajj and Qurbani.
          </p>
          <p className={`mt-8 text-[13px] ${MUTED}`}>© 2026 Nuvora · sample figures, not investment advice</p>
        </div>
        {FOOTER_LINKS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[#141314]">{col.title}</h3>
            <ul className="m-0 mt-5 grid list-none gap-3.5 p-0">
              {col.links.map((l) => (
                <li key={l.label}>
                  {l.external ? (
                    <a href={l.href} target="_blank" rel="noreferrer" className="text-[15px] text-[#2c2d31] underline-offset-4 hover:underline">{l.label}</a>
                  ) : l.href.startsWith("/") ? (
                    <Link href={l.href} className="text-[15px] text-[#2c2d31] underline-offset-4 hover:underline">{l.label}</Link>
                  ) : (
                    <a href={l.href} className="text-[15px] text-[#2c2d31] underline-offset-4 hover:underline">{l.label}</a>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <p aria-hidden="true" className="relative m-0 mt-20 -mb-[0.12em] select-none whitespace-nowrap text-center text-[30vw] font-bold leading-[0.85] tracking-[-0.055em] text-[#f9f8f8] sm:mt-28">
        Nuvora
      </p>
    </footer>
  );
}

export default function LandingSections() {
  return (
    <>
      <Market />
      <Money />
      <Goals />
      <Halal />
      <Notes />
      <SkyFooter />
    </>
  );
}
