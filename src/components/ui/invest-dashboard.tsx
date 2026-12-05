"use client";
/**
 * Nuvora app shell and views.
 * UI built on "Corbel — Sales Analytics Dashboard", a free piece by Code and Chill
 * (https://codeandchill.store/templates/corbel). Its styles, tabs, sheets and controls are
 * kept as they were; the data and views are ours: docs/SPECS.md, L1–L7.
 */

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChartLine,
  Check,
  ChevronDown,
  Clock,
  Coins,
  Download,
  ExternalLink,
  HandHeart,
  Info,
  Landmark,
  LayoutGrid,
  ListChecks,
  Lock,
  Minus,
  Moon,
  MoreHorizontal,
  Newspaper,
  Plane,
  Plus,
  Repeat,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  TriangleAlert,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  ANIMALS, FX, HAJJ_BASE_YEAR, HAJJ_DEFAULT, HALAL_CODES, HOLDINGS, MONTH, MONTHS, NEWS, NEWS_KIND, PREREG,
  QURBANI_DEFAULT, STOCKS, TAX, TODAY, YEAR,
  compound, daysBetween, dividendCalc, dseLink, fmtDate, hajjNumbers, iso, monthly, monthsBetween, nextEidAdha,
  niceScale, num, payments, pct, stockOf, taxRate, tk, tk2,
  type Animal, type HajjPlan, type Holding, type NewsKind, type QurbaniPlan, type Safe,
} from "@/lib/invest";
import { SAMPLE_CSE, bars, quotes, toSummary, useApi, useDse, type Bar, type CseIndices, type Indices, type Quote, type Row } from "@/lib/dse";
import {
  BOND_BASKET_PARTS, BOND_BASKET_YIELD, BOND_CATALOG, BOND_MIN, FUNDS, FUND_MIN, INFLATION, SAMPLE_BOND_HOLDINGS, SAVING_OPTIONS,
  bondOf, fundChange, fundOf, fundPrice, marketOpen, nextOpen, partLabel, type BondInfo, type PriceSource,
} from "@/lib/products";
import {
  METHODS, START_CASH, TOPUP_MAX, assetName, cancelOrder, moveCash, placeOrder, settle,
  type Book, type BondHolding, type LedgerEntry, type Method, type Order, type OrderReq, type Position,
} from "@/lib/engine";

export type CorbelPalette = "mono" | "pastel" | "ocean" | "sage";
export type CorbelTheme = "light" | "dark";

export interface InvestDashboardProps {
  /** App name in the top bar. */
  appName?: string;
  /** The signed-in investor; initials are taken from it. */
  ownerName?: string;
  /** Starting colour palette. Settings changes it afterwards. */
  palette?: CorbelPalette;
  /** Starting theme; the dock button and Settings switch it afterwards. */
  theme?: CorbelTheme;
  className?: string;
}

/* ── motion vocabulary: things arrive fast and settle long ─────────────── */
const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];

const initialsOf = (name: string) =>
  name.replace(/&/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("");
const hueOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const fillY = (v: number, max: number) => (1 - Math.min(1, Math.max(0, v / max))) * 100;
const signed = (n: number, d = 2) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(d)}`;
const pctIn = (v: number) => +(v * 100).toFixed(2);

interface Member { initials: string; name: string; hue: number }
type Mode = "reinvest" | "wallet" | "goal";
const MODES: { id: Mode; label: string }[] = [{ id: "reinvest", label: "Reinvest" }, { id: "wallet", label: "Wallet" }, { id: "goal", label: "Goal" }];

/* =========================================================================
   Styles: tokens per palette and theme, the tiles, a few keyframes.
   ========================================================================= */
const STYLE = `
.cb{
  --cb-bg:#e6ecef;--cb-mesh-a:#bcd9f2;--cb-mesh-b:#bfe6d6;--cb-mesh-c:#f6cfc7;
  --cb-glass:rgba(255,255,255,.5);--cb-glass-2:rgba(255,255,255,.66);--cb-glass-3:rgba(255,255,255,.86);--cb-rim:rgba(255,255,255,.82);
  --cb-float:#fbfcfd;--cb-surface:#fbfcfd;--cb-surface-2:rgba(255,255,255,.55);
  --cb-well:rgba(20,32,42,.06);--cb-line:rgba(20,32,42,.09);--cb-line-2:rgba(20,32,42,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 24px 48px -30px rgba(28,60,82,.3);
  --cb-shadow-lift:0 1px 2px rgba(20,32,42,.05),0 14px 30px -16px rgba(28,60,82,.3);
  --cb-shadow-pop:0 24px 60px -18px rgba(20,40,56,.34),0 2px 6px rgba(20,40,56,.08);
  --cb-text:#14202a;--cb-muted:#4c5a65;--cb-faint:#5f6d78;
  --cb-primary:#2a6f9a;--cb-primary-2:#8ec3ea;--cb-primary-ink:#1d5578;--cb-primary-soft:#d6e8f5;
  --cb-pill:#14202a;--cb-on-pill:#f3f7f8;--cb-dock:#14202a;--cb-on-dock:#f3f7f8;
  --cb-sky:#a9d2f1;--cb-mint:#a7e1ca;--cb-coral:#f6b4a3;--cb-lemon:#f1e08f;
  --cb-ocean:#1f4d6a;--cb-oc-1:#a9d2f1;--cb-oc-2:#a7e1ca;--cb-oc-3:#f1e08f;--cb-sat:1;
  --cb-c1:#2a6f9a;--cb-c2:#8ec3ea;--cb-c3:#2f9a7e;--cb-c4:#df7659;--cb-c5:#cf9426;
  --cb-hatch:rgba(42,111,154,.22);--cb-hatch-bg:rgba(42,111,154,.05);
  --cb-heat-0:#e3ebef;--cb-heat-1:#cbe1f0;--cb-heat-2:#98c5e5;--cb-heat-3:#5a9bc8;--cb-heat-4:#2a6f9a;
  --cb-up:#22735c;--cb-up-soft:#d5eee4;--cb-down:#b1412a;--cb-down-soft:#f8e1da;
  --cb-warn:#85580a;--cb-warn-soft:#f5ead2;--cb-sea:#1b6e78;--cb-sea-soft:#d3ecee;
  --background:var(--cb-bg);--foreground:var(--cb-text);--muted-foreground:var(--cb-muted);--border:var(--cb-line);--card:var(--cb-float);
  color-scheme:light;color:var(--cb-text);background:var(--cb-bg);
  font-family:'Urbanist','Avenir Next','Avenir','Segoe UI Variable Display','Segoe UI','Helvetica Neue',ui-sans-serif,system-ui,-apple-system,sans-serif;
  font-size:14px;font-weight:500;line-height:1.45;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;
}
.cb[data-theme="dark"]{
  --cb-bg:#0c1216;--cb-mesh-a:rgba(70,140,200,.32);--cb-mesh-b:rgba(46,160,128,.24);--cb-mesh-c:rgba(230,120,95,.15);
  --cb-glass:rgba(255,255,255,.05);--cb-glass-2:rgba(255,255,255,.085);--cb-glass-3:#1d272e;--cb-rim:rgba(255,255,255,.075);
  --cb-float:#1a242b;--cb-surface:#172129;--cb-surface-2:rgba(255,255,255,.06);
  --cb-well:rgba(255,255,255,.065);--cb-line:rgba(255,255,255,.085);--cb-line-2:rgba(255,255,255,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.05) inset,0 24px 48px -30px rgba(0,0,0,.7);
  --cb-shadow-lift:0 1px 2px rgba(0,0,0,.3),0 14px 32px -16px rgba(0,0,0,.75);
  --cb-shadow-pop:0 24px 60px -18px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.08);
  --cb-text:#e8eef1;--cb-muted:#a7b3bb;--cb-faint:#8d9aa3;
  --cb-primary:#79b6e3;--cb-primary-2:#a9d2f1;--cb-primary-ink:#a9d2f1;--cb-primary-soft:rgba(121,182,227,.15);
  --cb-pill:#e8eef1;--cb-on-pill:#0f171c;--cb-dock:rgba(255,255,255,.08);--cb-on-dock:#e8eef1;--cb-ocean:#24597a;
  --cb-c1:#79b6e3;--cb-c2:#b8daf3;--cb-c3:#5fcaa8;--cb-c4:#f09a82;--cb-c5:#e7b552;
  --cb-hatch:rgba(140,195,235,.26);--cb-hatch-bg:rgba(140,195,235,.06);
  --cb-heat-0:#172128;--cb-heat-1:#1d3a50;--cb-heat-2:#27597b;--cb-heat-3:#3e83b4;--cb-heat-4:#8ec3ea;
  --cb-up:#6fd3b0;--cb-up-soft:rgba(111,211,176,.13);--cb-down:#f2937c;--cb-down-soft:rgba(242,147,124,.13);
  --cb-warn:#e8bd62;--cb-warn-soft:rgba(232,189,98,.13);--cb-sea:#6ccbd3;--cb-sea-soft:rgba(108,203,211,.13);
  color-scheme:dark;
}
.cb[data-palette="mono"]{
  --cb-bg:#efefed;--cb-mesh-a:#e1e1de;--cb-mesh-b:#f9f9f7;--cb-mesh-c:#e6e6e3;
  --cb-glass:rgba(255,255,255,.64);--cb-glass-2:rgba(255,255,255,.78);--cb-glass-3:rgba(255,255,255,.94);--cb-rim:rgba(255,255,255,.92);
  --cb-float:#fcfcfb;--cb-surface:#fcfcfb;
  --cb-well:rgba(17,17,17,.06);--cb-line:rgba(17,17,17,.09);--cb-line-2:rgba(17,17,17,.17);
  --cb-shadow:0 1px 0 rgba(255,255,255,.8) inset,0 22px 44px -30px rgba(0,0,0,.22);
  --cb-text:#121212;--cb-muted:#4f4f4c;--cb-faint:#636360;
  --cb-primary:#121212;--cb-primary-2:#a3a39e;--cb-primary-ink:#121212;--cb-primary-soft:#e4e4e1;
  --cb-pill:#121212;--cb-on-pill:#f6f6f4;--cb-dock:#121212;--cb-on-dock:#f6f6f4;
  --cb-sky:#121212;--cb-mint:#ffffff;--cb-lemon:#e2e2de;--cb-coral:#d2d2cd;
  --cb-ocean:#121212;--cb-oc-1:#ffffff;--cb-oc-2:#8e8e89;--cb-oc-3:#cfcfca;
  --cb-c1:#121212;--cb-c2:#b4b4af;--cb-c3:#6a6a66;--cb-c4:#8e8e89;--cb-c5:#c8c8c3;
  --cb-hatch:rgba(0,0,0,.16);--cb-hatch-bg:rgba(0,0,0,.035);
  --cb-heat-0:#e8e8e5;--cb-heat-1:#d0d0cc;--cb-heat-2:#a6a6a1;--cb-heat-3:#696965;--cb-heat-4:#121212;
  --cb-sea:#3f3f3c;--cb-sea-soft:#e4e4e1;--cb-sat:0;
}
.cb[data-palette="mono"][data-theme="dark"]{
  --cb-bg:#0b0b0b;--cb-mesh-a:rgba(255,255,255,.05);--cb-mesh-b:rgba(255,255,255,.025);--cb-mesh-c:rgba(255,255,255,.035);
  --cb-glass:rgba(255,255,255,.045);--cb-glass-2:rgba(255,255,255,.08);--cb-glass-3:#202020;--cb-rim:rgba(255,255,255,.075);
  --cb-float:#1a1a1a;--cb-surface:#161616;
  --cb-well:rgba(255,255,255,.065);--cb-line:rgba(255,255,255,.085);--cb-line-2:rgba(255,255,255,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.05) inset,0 24px 48px -30px rgba(0,0,0,.8);
  --cb-text:#ededeb;--cb-muted:#a9a9a5;--cb-faint:#8e8e8a;
  --cb-primary:#ededeb;--cb-primary-2:#6c6c68;--cb-primary-ink:#ffffff;--cb-primary-soft:rgba(255,255,255,.1);
  --cb-pill:#ededeb;--cb-on-pill:#111111;--cb-dock:rgba(255,255,255,.08);--cb-on-dock:#ededeb;
  --cb-sky:#f0f0ee;--cb-mint:#d6d6d2;--cb-lemon:#c2c2bd;--cb-coral:#ababa6;--cb-ocean:#222222;
  --cb-c1:#ededeb;--cb-c2:#6c6c68;--cb-c3:#a9a9a5;--cb-c4:#8e8e8a;--cb-c5:#c4c4bf;
  --cb-hatch:rgba(255,255,255,.2);--cb-hatch-bg:rgba(255,255,255,.04);
  --cb-heat-0:#1a1a1a;--cb-heat-1:#2e2e2e;--cb-heat-2:#4c4c4a;--cb-heat-3:#8a8a86;--cb-heat-4:#ededeb;
  --cb-sea:#c4c4bf;--cb-sea-soft:rgba(255,255,255,.1);
}
.cb[data-palette="ocean"]{
  --cb-bg:#e4ebf0;--cb-mesh-a:#b4d3ef;--cb-mesh-b:#b6e2e6;--cb-mesh-c:#cfe0f3;
  --cb-sky:#9fcbef;--cb-mint:#9fdce0;--cb-lemon:#cfe3f5;--cb-coral:#8fc6d6;
  --cb-ocean:#173f5f;--cb-oc-1:#9fcbef;--cb-oc-2:#9fdce0;--cb-oc-3:#ffffff;
}
.cb[data-palette="ocean"][data-theme="dark"]{
  --cb-bg:#0a1118;--cb-mesh-a:rgba(60,130,200,.34);--cb-mesh-b:rgba(40,160,170,.24);--cb-mesh-c:rgba(90,140,210,.16);
  --cb-ocean:#1e4c70;
}
.cb[data-palette="sage"]{
  --cb-bg:#e9ebe4;--cb-mesh-a:#cfe3c8;--cb-mesh-b:#e6e2c6;--cb-mesh-c:#c9e2d6;
  --cb-primary:#2f6b4f;--cb-primary-2:#9ccdb2;--cb-primary-ink:#245640;--cb-primary-soft:#dcede3;
  --cb-sky:#bfe0c4;--cb-mint:#a9dcc6;--cb-lemon:#ece2a8;--cb-coral:#e9c9a7;
  --cb-ocean:#234a3a;--cb-oc-1:#bfe0c4;--cb-oc-2:#ece2a8;--cb-oc-3:#ffffff;
  --cb-c1:#2f6b4f;--cb-c2:#9ccdb2;--cb-c3:#5c9a3e;--cb-c4:#d0864f;--cb-c5:#c79a2a;
  --cb-hatch:rgba(47,107,79,.22);--cb-hatch-bg:rgba(47,107,79,.05);
  --cb-heat-0:#e5ebe3;--cb-heat-1:#cfe5d6;--cb-heat-2:#9fcbb0;--cb-heat-3:#5f9e7c;--cb-heat-4:#2f6b4f;
}
.cb[data-palette="sage"][data-theme="dark"]{
  --cb-bg:#0c120f;--cb-mesh-a:rgba(80,160,110,.28);--cb-mesh-b:rgba(200,180,90,.14);--cb-mesh-c:rgba(60,150,130,.2);
  --cb-primary:#8fd1ad;--cb-primary-2:#b9e3c8;--cb-primary-ink:#b9e3c8;--cb-primary-soft:rgba(143,209,173,.15);--cb-ocean:#2a5845;
  --cb-c1:#8fd1ad;--cb-c2:#c9e8d3;--cb-c3:#a6d36f;--cb-c4:#f0a576;--cb-c5:#e7c159;
  --cb-hatch:rgba(150,215,175,.26);--cb-hatch-bg:rgba(150,215,175,.06);
  --cb-heat-0:#151d18;--cb-heat-1:#1d3a2b;--cb-heat-2:#295c43;--cb-heat-3:#3f8d64;--cb-heat-4:#8fd1ad;
}
@layer components{
.cb *,.cb *::before,.cb *::after{box-sizing:border-box}
.cb button{cursor:pointer}
.cb :focus-visible{outline:2px solid var(--cb-text);outline-offset:2px}
.cb ::selection{background:var(--cb-sky);color:#14202a}
.cb-muted{color:var(--cb-muted)}.cb-faint{color:var(--cb-faint)}
.cb-pane{position:relative;min-width:0;border-radius:22px;background:var(--cb-glass);box-shadow:inset 0 0 0 1px var(--cb-rim),var(--cb-shadow)}
.cb-float{background:var(--cb-float);box-shadow:var(--cb-shadow-pop),inset 0 0 0 1px var(--cb-line)}
.cb-well{background:var(--cb-well)}
.cb-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;padding:0 16px;border-radius:999px;background:var(--cb-glass-2);box-shadow:inset 0 0 0 1px var(--cb-line-2);font-weight:600;font-size:13.5px;white-space:nowrap;transition:background-color .2s,color .2s}
.cb-btn:hover{background:var(--cb-glass-3)}
.cb-btn-ink{background:var(--cb-pill);color:var(--cb-on-pill);box-shadow:none}
.cb-btn-ink:hover{background:color-mix(in srgb,var(--cb-pill) 84%,var(--cb-primary))}
.cb-btn-ghost{background:transparent;box-shadow:none;color:var(--cb-muted)}
.cb-btn-ghost:hover{background:var(--cb-well);color:var(--cb-text)}
.cb-btn-sm{height:34px;padding:0 13px;font-size:12.5px}
.cb-input{width:100%;height:40px;padding:0 14px;border:0;border-radius:14px;background:var(--cb-glass-2);box-shadow:inset 0 0 0 1px var(--cb-line-2);color:var(--cb-text);font:inherit;transition:box-shadow .2s}
.cb-input::placeholder{color:var(--cb-faint)}
.cb-input:focus{outline:none;box-shadow:inset 0 0 0 1.5px var(--cb-text)}
.cb-av{display:inline-grid;place-items:center;flex:none;border-radius:50%;font-weight:700;letter-spacing:.02em;
  background:hsl(var(--h) calc(62% * var(--cb-sat)) 88%);color:hsl(var(--h) calc(45% * var(--cb-sat)) 24%)}
.cb[data-theme="dark"] .cb-av{background:hsl(var(--h) calc(32% * var(--cb-sat)) 28%);color:hsl(var(--h) calc(80% * var(--cb-sat)) 88%)}
.cb-thumb{display:inline-grid;place-items:center;flex:none;font-weight:700;
  background:hsl(var(--h) calc(52% * var(--cb-sat)) 85%);color:hsl(var(--h) calc(42% * var(--cb-sat)) 24%)}
.cb[data-theme="dark"] .cb-thumb{background:hsl(var(--h) calc(30% * var(--cb-sat)) 28%);color:hsl(var(--h) calc(75% * var(--cb-sat)) 88%)}
.cb-delta{display:inline-flex;align-items:center;gap:2px;height:20px;padding:0 7px 0 5px;border-radius:999px;background:var(--cb-up-soft);color:var(--cb-up);font-size:11px;font-weight:700}
.cb-delta.is-down{background:var(--cb-down-soft);color:var(--cb-down)}
.cb-delta.is-down svg{transform:rotate(180deg)}
/* solid tiles: a tile re-points the tokens its contents read */
.cb-tile{
  --cb-text:#14202a;--cb-muted:rgba(20,32,42,.76);--cb-faint:rgba(20,32,42,.7);
  --cb-well:rgba(20,32,42,.08);--cb-line:rgba(20,32,42,.12);--cb-line-2:rgba(20,32,42,.2);
  --cb-surface:rgba(255,255,255,.7);--cb-up:#1b5e4a;--cb-up-soft:rgba(255,255,255,.55);--cb-down:#8f3220;--cb-down-soft:rgba(255,255,255,.55);
  --cb-primary:#14202a;--cb-primary-ink:#14202a;--cb-c1:#14202a;--cb-c2:rgba(20,32,42,.32);--cb-c3:#14202a;--cb-rim:rgba(255,255,255,.4);
  color:var(--cb-text);border-radius:22px;
}
.cb-sky{background:var(--cb-sky)}.cb-mint{background:var(--cb-mint)}.cb-lemon{background:var(--cb-lemon)}.cb-coral{background:var(--cb-coral)}
.cb-ocean,.cb[data-palette="mono"]:not([data-theme="dark"]) .cb-sky{
  --cb-text:#f3f7f8;--cb-muted:rgba(243,247,248,.78);--cb-faint:rgba(243,247,248,.7);
  --cb-well:rgba(255,255,255,.12);--cb-line:rgba(255,255,255,.14);--cb-line-2:rgba(255,255,255,.24);
  --cb-surface:var(--cb-ocean);--cb-up:#8fe3c4;--cb-up-soft:rgba(143,227,196,.16);--cb-down:#ffb3a1;--cb-down-soft:rgba(255,179,161,.16);
  --cb-primary:#f3f7f8;--cb-primary-ink:#f3f7f8;--cb-c1:var(--cb-oc-1);--cb-c2:var(--cb-oc-2);--cb-c4:var(--cb-oc-3);--cb-rim:rgba(255,255,255,.1);
  color:var(--cb-text);
}
.cb-ocean{background:var(--cb-ocean);border-radius:22px;--cb-glass-2:rgba(255,255,255,.08);--cb-glass-3:rgba(255,255,255,.22)} /* ours: controls on the dark card */
.cb-hatch{background:repeating-linear-gradient(-45deg,var(--cb-hatch) 0 2px,transparent 2px 7px),var(--cb-hatch-bg)}
.cb-hatch-fc{border:1.5px dashed color-mix(in srgb,var(--cb-primary) 50%,transparent);background:repeating-linear-gradient(-45deg,color-mix(in srgb,var(--cb-hatch) 55%,transparent) 0 2px,transparent 2px 7px)}
.cb-lens{background:linear-gradient(180deg,var(--cb-primary-2),var(--cb-primary) 40%,var(--cb-primary-ink));box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
.cb-lens.is-fc{background:repeating-linear-gradient(-45deg,rgba(255,255,255,.28) 0 2px,transparent 2px 7px),linear-gradient(180deg,var(--cb-primary-2),var(--cb-primary))}
.cb-tip{background:var(--cb-pill);color:var(--cb-on-pill);box-shadow:var(--cb-shadow-pop)}
.cb-tip .is-up{color:#5ee6b4}.cb-tip .is-down{color:#ff9ea2}
.cb[data-theme="dark"] .cb-tip .is-up{color:#08775a}.cb[data-theme="dark"] .cb-tip .is-down{color:#c22d34}
.cb-mesh i{position:absolute;border-radius:50%;filter:blur(60px);opacity:.95}
.cb-mesh i:nth-child(1){width:62vmax;height:62vmax;left:-18vmax;top:-24vmax;background:radial-gradient(closest-side,var(--cb-mesh-a),transparent);animation:cb-drift-a 26s ease-in-out infinite alternate}
.cb-mesh i:nth-child(2){width:70vmax;height:70vmax;right:-24vmax;bottom:-30vmax;background:radial-gradient(closest-side,var(--cb-mesh-b),transparent);animation:cb-drift-b 32s ease-in-out infinite alternate}
.cb-mesh i:nth-child(3){width:46vmax;height:46vmax;right:8vmax;top:-16vmax;background:radial-gradient(closest-side,var(--cb-mesh-c),transparent);animation:cb-drift-c 22s ease-in-out infinite alternate}
@keyframes cb-drift-a{to{transform:translate3d(8vmax,6vmax,0) scale(1.08)}}
@keyframes cb-drift-b{to{transform:translate3d(-7vmax,-5vmax,0) scale(1.1)}}
@keyframes cb-drift-c{to{transform:translate3d(-6vmax,7vmax,0) scale(.92)}}
.cb-ping::after{content:'';position:absolute;inset:-4px;border-radius:50%;border:1.5px solid currentColor;opacity:0;animation:cb-ping 2.2s cubic-bezier(.2,.6,.3,1) infinite}
@keyframes cb-ping{0%{transform:scale(.4);opacity:.9}80%,100%{transform:scale(1.5);opacity:0}}
.cb-dock-btn{position:relative;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;opacity:.74;transition:opacity .2s,background-color .2s}
.cb-dock-btn:hover,.cb-dock-btn:focus-visible,.cb-dock-btn[aria-current="page"],.cb-dock-btn[aria-expanded="true"]{opacity:1;background:rgba(255,255,255,.13)}
.cb-dock-btn:focus-visible{outline-color:var(--cb-on-dock)}
.cb-dock-btn[aria-current="page"]::after{content:'';position:absolute;right:3px;top:50%;width:5px;height:5px;margin-top:-2.5px;border-radius:50%;background:var(--cb-mint)}
.cb[data-palette="mono"]:not([data-theme="dark"]) .cb-dock-btn[aria-current="page"]::after{background:#fff}
.cb-tipr{position:absolute;left:calc(100% + 14px);top:50%;translate:0 -50%;padding:6px 10px;border-radius:10px;background:var(--cb-float);color:var(--cb-text);box-shadow:var(--cb-shadow-pop);font-size:12.5px;font-weight:600;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .18s}
.cb-dock-btn:hover .cb-tipr,.cb-dock-btn:focus-visible .cb-tipr{opacity:1}
@media (max-width:1023.98px){
  .cb-dock-btn[aria-current="page"]::after{right:auto;left:50%;top:auto;bottom:3px;margin:0 0 0 -2.5px}
  .cb-tipr{display:none}
}
.cb-scroll{scrollbar-width:thin;scrollbar-color:var(--cb-line-2) transparent}
.cb-noscroll{scrollbar-width:none}.cb-noscroll::-webkit-scrollbar{display:none}
.cb-fade-x{-webkit-mask-image:linear-gradient(90deg,transparent,#000 14px,#000 calc(100% - 14px),transparent);mask-image:linear-gradient(90deg,transparent,#000 14px,#000 calc(100% - 14px),transparent)}
.cb-row{transition:background-color .15s}
.cb-row:hover{background:var(--cb-surface-2)}
/* full-template pages: the info card and the page's skeleton side by side on xl */
.cb-locked{display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}
@media (min-width:1280px){.cb-locked{grid-template-columns:minmax(320px,1fr) minmax(0,2fr);flex:1;min-height:560px;gap:18px}}
.cb-callout{color:#f3f7f8;background:radial-gradient(110% 130% at 100% 0%,color-mix(in srgb,var(--cb-primary-2) 34%,transparent),transparent 58%),linear-gradient(140deg,var(--cb-ocean),color-mix(in srgb,var(--cb-ocean) 58%,#000))}
.cb[data-palette="mono"][data-theme="dark"] .cb-callout{background:radial-gradient(110% 130% at 100% 0%,rgba(255,255,255,.12),transparent 58%),linear-gradient(140deg,#2a2a2a,#111)}
.cb-sk{--cb-glass-2:color-mix(in srgb,var(--cb-float) 88%,transparent)}
.cb-dock-btn[data-on="true"]{opacity:1;background:rgba(255,255,255,.13)}
.cb-dock-btn[data-on="true"]::after{content:'';position:absolute;left:50%;bottom:3px;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:var(--cb-mint)}
.cb[data-palette="mono"]:not([data-theme="dark"]) .cb-dock-btn[data-on="true"]::after{background:#fff}
@media (prefers-reduced-motion:reduce){.cb-mesh i,.cb-ping::after{animation:none}}
}
::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}
`;

/* =========================================================================
   Small pieces
   ========================================================================= */
function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z" fill="currentColor" />
    </svg>
  );
}

function Avatar({ m, size = 36, ring = false }: { m: Member; size?: number; ring?: boolean }) {
  return (
    <span
      className="cb-av"
      style={{ ["--h" as string]: String(m.hue), width: size, height: size, fontSize: size <= 28 ? 11 : 12, boxShadow: ring ? "0 0 0 2px var(--cb-bg)" : undefined } as CSSProperties}
      aria-hidden="true"
    >
      {m.initials}
    </span>
  );
}

/** A figure that counts to its value, through a formatter, from where it is. */
function Count({ value, format, duration = 1.2, delay = 0, className }: { value: number; format: (n: number) => string; duration?: number; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    if (reduce) { mv.set(value); return; }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] });
    return () => c.stop();
  }, [value, duration, delay, reduce, mv]);
  return <motion.span className={className}>{text}</motion.span>;
}

function Delta({ v, points = false }: { v: number; points?: boolean }) {
  const down = v < 0;
  const txt = points ? `${Math.abs(v * 100).toFixed(1)} pt` : `${Math.abs(v * 100).toFixed(1)}%`;
  return (
    <span className={`cb-delta ${down ? "is-down" : ""}`}>
      <ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />
      <span className="sr-only">{down ? "down " : "up "}</span>
      {txt}
    </span>
  );
}

function InfoDot({ text }: { text: string }) {
  return (
    <span className="cb-faint inline-grid place-items-center rounded-full" tabIndex={0} role="note" aria-label={text} title={text}>
      <Info size={14} aria-hidden="true" />
    </span>
  );
}

/** Equal-column segmented control: the pill only ever moves on x. */
function Segmented<T extends string>({ items, value, onChange, label, small = false, tabs = false, counts }: {
  items: { id: T; label: string }[]; value: T; onChange: (v: T) => void; label: string; small?: boolean; tabs?: boolean; counts?: Partial<Record<T, number>>;
}) {
  const i = Math.max(0, items.findIndex((x) => x.id === value));
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : items.length - 1)) % items.length;
    const next = items[n];
    if (!next) return;
    onChange(next.id);
    const btn = e.currentTarget.querySelectorAll("button")[n];
    btn?.focus();
  };
  return (
    <div
      role={tabs ? "tablist" : "group"}
      aria-label={label}
      onKeyDown={onKey}
      className="cb-well relative inline-grid auto-cols-fr grid-flow-col rounded-full p-[3px]"
    >
      <span className="pointer-events-none absolute inset-y-[3px] left-[3px]" style={{ width: `calc((100% - 6px) / ${items.length})` }} aria-hidden="true">
        <motion.span
          className="block h-full rounded-full bg-[var(--cb-glass-3)] shadow-[0_2px_8px_rgba(20,40,56,.1)] [.cb[data-theme=dark]_&]:bg-white/15"
          initial={false}
          animate={{ x: `${i * 100}%` }}
          transition={{ duration: 0.5, ease: EXPO }}
        />
      </span>
      {items.map((it) => {
        const on = it.id === value;
        const n = counts?.[it.id];
        return (
          <button
            key={it.id}
            type="button"
            role={tabs ? "tab" : undefined}
            aria-selected={tabs ? on : undefined}
            aria-pressed={tabs ? undefined : on}
            tabIndex={tabs && !on ? -1 : 0}
            onClick={() => onChange(it.id)}
            className={`relative z-[1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors ${small ? "h-7 px-[11px] text-xs" : "h-8 px-3.5 text-[12.5px]"} ${on ? "" : "cb-muted hover:text-[var(--cb-text)]"}`}
          >
            {it.label}
            {n !== undefined && (
              <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-[18px] transition-colors ${on ? "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]" : "cb-well cb-faint"}`}>{n}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Tabs with a pill whose two edges travel on their own: it stretches toward
    the new tab, never scales, and the label turns light exactly at its edge. */
interface PillItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  /** A page that lives only in the full template: a faint lock after the label. */
  locked?: boolean;
  /** Something drawn after the label, e.g. the More chevron. */
  trail?: ReactNode;
  /** Extra attributes for the button (aria-expanded on a menu trigger …). */
  attrs?: ButtonHTMLAttributes<HTMLButtonElement>;
  /** Replaces aria-current on this button (a menu trigger is not a page). */
  current?: boolean;
  /** Text for screen readers only, after the label. */
  sr?: string;
}

function PillTabs<T extends string>({ items, value, onSelect, label, variant }: {
  items: PillItem<T>[]; value: T | null; onSelect: (v: T) => void; label: string; variant: "ink" | "glass";
}) {
  const track = useRef<HTMLDivElement>(null);
  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const t = useMotionValue(0);
  const b = useMotionValue(0);
  const op = useMotionValue(0);
  const clip = useTransform([l, r, t, b], ([a, c, d, e]) => `inset(${d}px ${c}px ${e}px ${a}px round 999px)`);
  const prev = useRef<[number, number] | null>(null);
  const reduce = useReducedMotion();
  const place = useCallback((animated: boolean) => {
    const box = track.current;
    if (!box) return;
    const el = value ? box.querySelector<HTMLElement>(`[data-tab="${value}"]`) : null;
    if (!el || !el.offsetWidth) { animate(op, 0, { duration: 0.2 }); prev.current = null; return; }
    const W = box.scrollWidth, H = box.offsetHeight;
    const L0 = el.offsetLeft, R0 = W - (el.offsetLeft + el.offsetWidth);
    t.set(el.offsetTop); b.set(H - (el.offsetTop + el.offsetHeight));
    const p = prev.current;
    prev.current = [L0, R0];
    if (!animated || reduce || !p) { l.set(L0); r.set(R0); animate(op, 1, { duration: p || !animated ? 0 : 0.25 }); return; }
    animate(op, 1, { duration: 0.2 });
    const right = L0 > p[0];
    animate(l, L0, { duration: right ? 0.55 : 0.36, ease: right ? IN_OUT : [0.22, 1, 0.36, 1] });
    animate(r, R0, { duration: right ? 0.36 : 0.55, ease: right ? [0.22, 1, 0.36, 1] : IN_OUT });
  }, [value, reduce, l, r, t, b, op]);
  useLayoutEffect(() => { place(true); }, [place]);
  useEffect(() => {
    const box = track.current;
    if (!box) return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(box);
    return () => ro.disconnect();
  }, [place]);
  const ink = variant === "ink";
  const labelRow = (copy: boolean) =>
    items.map((it) => {
      const on = it.id === value;
      const inner = (
        <>
          {it.label}
          {it.count ? (
            <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-4 ${copy ? (ink ? "bg-white/20 [.cb[data-theme=dark]_&]:bg-black/15" : "cb-well") : "cb-well"}`}>{it.count}</span>
          ) : null}
          {it.locked ? <Lock size={12} strokeWidth={2.2} aria-hidden="true" className="-ml-0.5 flex-none opacity-55" /> : null}
          {it.trail}
          {!copy && it.locked ? <span className="sr-only">, full template page</span> : null}
          {!copy && it.sr ? <span className="sr-only">{it.sr}</span> : null}
        </>
      );
      const cls = `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold ${ink ? "px-4 py-2.5 text-[13.5px]" : "px-[15px] py-2 text-[13.5px]"}`;
      return copy ? (
        <span key={it.id} className={cls}>{inner}</span>
      ) : (
        <button
          key={it.id}
          type="button"
          data-tab={it.id}
          aria-current={(it.current ?? on) ? "page" : undefined}
          {...it.attrs}
          onClick={() => onSelect(it.id)}
          className={`${cls} relative z-[1] transition-colors ${ink ? (on ? "" : "hover:bg-[var(--cb-well)]") : on ? "" : "cb-muted hover:text-[var(--cb-text)]"}`}
        >
          {inner}
        </button>
      );
    });
  return (
    <nav aria-label={label} className={`cb-noscroll min-w-0 max-w-full overflow-x-auto rounded-full ${ink ? "bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim)]" : "bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim),var(--cb-shadow)] backdrop-blur-md"}`}>
      <div ref={track} className="relative flex w-max gap-0.5 p-1">
        {labelRow(false)}
        <motion.span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-[2] flex gap-0.5 p-1 ${ink ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "bg-[var(--cb-glass-3)] [.cb[data-theme=dark]_&]:bg-white/15"}`}
          style={{ clipPath: clip, opacity: op }}
        >
          {labelRow(true)}
        </motion.span>
      </div>
    </nav>
  );
}

/** Letters ride up out of a per-word mask. */
function RiseTitle({ text }: { text: string }) {
  const words = text.split(" ");
  let n = 0;
  return (
    <h1 aria-label={text} className="whitespace-nowrap text-[28px] font-semibold leading-[1.04] tracking-[-0.025em] lg:text-[clamp(28px,2.4vw,38px)]">
      {words.map((w, wi) => (
        <span key={`${text}-${wi}`} aria-hidden="true">
          <span className="inline-block overflow-hidden pb-[.08em] align-top -mb-[.08em]">
            {[...w].map((c, ci) => {
              const d = n++ * 0.02;
              return (
                <motion.span key={ci} className="inline-block" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.8, ease: EXPO, delay: d }}>
                  {c}
                </motion.span>
              );
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </span>
      ))}
    </h1>
  );
}

/** Shoppers right now: an odometer, each digit a rolling strip. */
function Odometer({ value }: { value: number }) {
  const s = num(value);
  return (
    <span className="inline-flex h-[1.3em] overflow-hidden leading-[1.3]" aria-hidden="true">
      {[...s].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={s.length - i} className="inline-block h-[1.3em] w-[.6em] overflow-hidden text-center">
            <motion.span className="flex flex-col" initial={false} animate={{ y: `${-Number(ch) * 1.3}em` }} transition={{ duration: 0.9, ease: EXPO }}>
              {"0123456789".split("").map((d) => <span key={d} className="h-[1.3em]">{d}</span>)}
            </motion.span>
          </span>
        ) : (
          <span key={`s${s.length - i}`}>{ch}</span>
        ),
      )}
    </span>
  );
}

/** A card landing in reading order: up, a touch of scale, settle. */
function Land({ i = 0, className = "", children, as = "section", label }: { i?: number; className?: string; children: ReactNode; as?: "section" | "div"; label?: string }) {
  const Comp = as === "section" ? motion.section : motion.div;
  return (
    <Comp
      aria-label={label}
      className={className}
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.9, ease: EXPO, delay: 0.05 + i * 0.07 }}
    >
      {children}
    </Comp>
  );
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => { if (e) setSize({ w: e.contentRect.width, h: e.contentRect.height }); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/* =========================================================================
   Tiles and small charts
   ========================================================================= */
function KpiTile({ i, tone, label, tip, value, format, delta, points, note, more, onMore, children }: {
  i: number; tone: "sky" | "mint" | "lemon" | "coral"; label: string; tip: string; value: number; format: (n: number) => string;
  delta?: number; points?: boolean; note: string; more: string; onMore: () => void; children: ReactNode;
}) {
  return (
    <motion.article
      className={`cb-tile cb-${tone} grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.27 + i * 0.08 }}
      whileHover={{ y: -3, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
    >
      <h2 className="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">{label} <InfoDot text={tip} /></h2>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-2">
          <p className="whitespace-nowrap text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[22px]">
            <Count value={value} format={format} duration={1.3} delay={0.45} />
          </p>
          <p className="cb-faint flex flex-wrap items-center gap-1.5 text-[12.5px]">{delta !== undefined && <Delta v={delta} points={points} />}<span className="max-sm:hidden">{note}</span></p>
        </div>
        <div className="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden" aria-hidden="true">{children}</div>
      </div>
      <button type="button" onClick={onMore} className="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-left text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current max-sm:text-xs">
        {more}
      </button>
    </motion.article>
  );
}

function MiniBars({ values, delay }: { values: number[]; delay: number }) {
  const max = Math.max(...values);
  return (
    <span className="flex h-[42px] items-stretch gap-[5px]">
      {values.map((v, i) => (
        <span key={i} className="cb-well relative w-[13px] overflow-hidden rounded-[5px]">
          <motion.span
            className="absolute inset-0 rounded-[5px]"
            style={{ background: i === values.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)" }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v * 0.92, max)}%` }}
            transition={{ duration: 1, ease: EXPO, delay: delay + i * 0.08 }}
          />
        </span>
      ))}
    </span>
  );
}

function Spark({ values, delay, k }: { values: number[]; delay: number; k: string }) {
  const id = useId().replace(/:/g, "");
  const pts = values.length > 1 ? values : [0, 0];
  const lo = Math.min(...pts), hi = Math.max(...pts);
  const span = hi - lo || 1;
  const xy = pts.map((v, i) => [4 + i * (76 / (pts.length - 1)), 34 - ((v - lo) / span) * 28] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const end = xy[xy.length - 1] ?? [80, 20];
  return (
    <svg viewBox="0 0 84 40" className="h-10 w-[84px] overflow-visible" key={k}>
      <defs>
        <linearGradient id={`${id}g`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0.28 }} />
          <stop offset="1" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <motion.path d={`${line} L80 40 L4 40 Z`} fill={`url(#${id}g)`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: delay + 0.6 }} />
      <motion.path d={line} fill="none" stroke="var(--cb-c1)" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.3, ease: IN_OUT, delay }} />
      <motion.circle cx={end[0]} cy={end[1]} r={3.2} fill="var(--cb-surface)" stroke="var(--cb-c1)" strokeWidth={2.2} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.5, ease: BACK, delay: delay + 1.15 }} />
    </svg>
  );
}

function MiniRing({ share, delay }: { share: number; delay: number }) {
  return (
    <span className="relative h-[46px] w-[46px]">
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} stroke="var(--cb-well)" />
        <motion.circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} stroke="var(--cb-c3)" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: share }} transition={{ duration: 1.4, ease: IN_OUT, delay }} />
      </svg>
      <b className="absolute inset-0 grid place-items-center text-[11px] font-semibold"><Count value={share * 100} format={(n) => `${Math.round(n)}%`} duration={1.4} delay={delay} /></b>
    </span>
  );
}

function Equaliser({ values, delay }: { values: number[]; delay: number }) {
  return (
    <span className="flex h-[42px] items-stretch gap-[3px]">
      {values.map((v, i) => (
        <span key={i} className="cb-well relative w-[5px] overflow-hidden rounded-[3px]">
          <motion.span
            className="absolute inset-0 rounded-[3px]"
            style={{ background: i === values.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)" }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v, 1)}%` }}
            transition={{ duration: 0.9, ease: EXPO, delay: delay + i * 0.04 }}
          />
        </span>
      ))}
    </span>
  );
}

const TICKS = 31;
const GAUGE_ARC = "M30 125 A90 90 0 0 1 210 125";
/* rounded, so the server and the browser print the same numbers */
const r2 = (x: number) => Math.round(x * 100) / 100;
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const ra = 104, rb = i % 5 === 0 ? 113 : 109;
  return { x1: r2(120 + ra * Math.cos(a)), y1: r2(125 - ra * Math.sin(a)), x2: r2(120 + rb * Math.cos(a)), y2: r2(125 - rb * Math.sin(a)) };
});

/** One tweened value drives the arc, the knob, the ticks and the figure. */
function Gauge({ score, delta, label, caption }: { score: number; delta?: number; label: string; caption: string }) {
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const v = useMotionValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (reduce) { v.set(score); return; }
    const c = animate(v, score, { duration: 1.7, delay: first.current ? 0.45 : 0, ease: IN_OUT });
    first.current = false;
    return () => c.stop();
  }, [score, reduce, v]);
  const len = useTransform(v, (x) => x / 100);
  const kx = useTransform(v, (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI));
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI));
  const txt = useTransform(v, (x) => String(Math.round(x)));
  const [lit, setLit] = useState(-1);
  useMotionValueEvent(v, "change", (x) => {
    const n = x > 0.5 ? Math.round((x / 100) * (TICKS - 1)) : -1;
    setLit((p) => (p === n ? p : n));
  });
  return (
    <div className="relative mx-auto mt-0.5 w-full max-w-[290px]">
      <svg viewBox="0 0 240 136" className="block h-auto w-full overflow-visible" role="img" aria-label={`${label}: ${score} of 100`}>
        <defs>
          <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--cb-c2)" }} />
            <stop offset=".55" style={{ stopColor: "var(--cb-c1)" }} />
            <stop offset="1" style={{ stopColor: "var(--cb-c4)" }} />
          </linearGradient>
        </defs>
        <g>
          {TICK_LINES.map((t, i) => (
            <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="var(--cb-primary)" strokeWidth={2} strokeLinecap="round" style={{ opacity: i <= lit ? 0.85 : 0.14, transition: "opacity .25s" }} />
          ))}
        </g>
        <path d={GAUGE_ARC} fill="none" stroke="var(--cb-well)" strokeWidth={16} strokeLinecap="round" />
        <motion.path d={GAUGE_ARC} fill="none" stroke={`url(#${id}g)`} strokeWidth={16} strokeLinecap="round" style={{ pathLength: len }} />
        <motion.circle r={10} cx={kx} cy={ky} fill="var(--cb-surface)" stroke="var(--cb-primary)" strokeWidth={3} />
        <motion.circle r={4} cx={kx} cy={ky} fill="var(--cb-primary)" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 grid justify-items-center gap-0.5">
        <p className="flex items-center gap-1.5">
          <motion.b className="text-[34px] font-semibold leading-none tracking-[-0.035em]">{txt}</motion.b>
          {delta !== undefined && <span className={`cb-delta ${delta < 0 ? "is-down" : ""}`}><ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />{delta >= 0 ? "+" : "−"}{Math.abs(delta)}</span>}
        </p>
        <small className="cb-faint text-xs">{caption}</small>
      </div>
    </div>
  );
}

/** The template's bar chart with a travelling lens, made generic: any series, any length. */
function LensBars({ data, labels, min = 0, max, isFc = () => false, start, fmtAxis, tip, avg, avgLabel, aria, sr }: {
  data: number[]; labels: string[]; min?: number; max: number; isFc?: (i: number) => boolean; start: number;
  fmtAxis: (n: number) => string; tip: (i: number) => { title: string; badge?: string; rows: [string, ReactNode, string?][] };
  avg?: number; avgLabel?: string; aria: string; sr: (i: number) => string;
}) {
  const n = data.length;
  const [pinned, setPinned] = useState(start);
  const [shown, setShown] = useState(start);
  const [capKey, setCapKey] = useState(0);
  const [entered, setEntered] = useState(false);
  const [plotRef, plot] = useSize<HTMLDivElement>();
  const colsRef = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const reduce = useReducedMotion();
  useEffect(() => { const t = window.setTimeout(() => setEntered(true), reduce ? 0 : 1500); return () => window.clearTimeout(t); }, [reduce]);
  const span = max - min || 1;
  const fy = (v: number) => fillY(v - min, span);
  const v = data[shown] ?? 0;
  const H = plot.h || 238;
  const tipY = Math.max(-10, (H * fy(v)) / 100 - 96 - 14);
  const t = tip(shown);
  const nearest = (x: number) => {
    const box = colsRef.current?.getBoundingClientRect();
    if (!box || !box.width) return shown;
    return Math.max(0, Math.min(n - 1, Math.floor(((x - box.left) / box.width) * n)));
  };
  const onKey = (i: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const k = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (k < 0 || k > n - 1) return;
    e.preventDefault();
    setPinned(k); setShown(k);
    btns.current[k]?.focus();
  };
  const glide = entered ? { duration: 0.55, ease: EXPO } : { duration: 0.7, ease: EXPO, delay: 1.5 };
  const col = { width: `calc(100% / ${n})` };
  return (
    <div className="relative pb-7">
      <div ref={plotRef} className="relative h-[238px] max-sm:h-[210px]">
        <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="relative h-0 pl-11 max-sm:pl-[38px]">
              <motion.i className="block origin-left border-t border-dashed border-[var(--cb-line-2)]" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.1, ease: EXPO, delay: 0.55 + i * 0.06 }} />
              <span className="cb-faint absolute left-0 -top-2 w-9 text-right text-[11px] max-sm:w-8">
                <Count value={max - span * (i / 4)} format={fmtAxis} duration={0.9} />
              </span>
            </div>
          ))}
        </div>
        {avg !== undefined && (
          <motion.div
            className="pointer-events-none absolute left-11 right-0 top-0 z-[2] h-0 border-t-[1.5px] border-dashed border-[var(--cb-c4)] max-sm:left-[38px]"
            initial={{ opacity: 0, y: H }}
            animate={{ opacity: 1, y: (H * fy(avg)) / 100 }}
            transition={{ duration: 1, ease: EXPO, delay: entered ? 0.15 : 1.3 }}
            aria-hidden="true"
          >
            <span className="absolute -top-[21px] right-0 rounded-md bg-[var(--cb-sea-soft)] px-[7px] py-px text-[11px] font-semibold text-[var(--cb-sea)]">{avgLabel}</span>
          </motion.div>
        )}
        <div
          ref={colsRef}
          role="group"
          aria-label={aria}
          className="absolute inset-y-0 left-11 right-0 grid max-sm:left-[38px]"
          style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
          onPointerMove={(e) => { if (e.pointerType === "mouse") { const i = nearest(e.clientX); if (i !== shown) setShown(i); } }}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") setShown(pinned); }}
          onClick={(e) => { const i = nearest(e.clientX); setPinned(i); setShown(i); setCapKey((k) => k + 1); }}
        >
          <motion.div
            className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
            style={col}
            initial={{ x: "0%", opacity: 0 }}
            animate={{ x: `${shown * 100}%`, opacity: 1 }}
            transition={{ x: glide, opacity: { duration: 0.3, delay: entered ? 0 : 1.4 } }}
            aria-hidden="true"
          >
            <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
              <motion.span
                className={`cb-lens absolute inset-0 rounded-full ${isFc(shown) ? "is-fc" : ""}`}
                initial={{ y: "100%" }}
                animate={{ y: `${fy(v)}%` }}
                transition={entered ? { duration: 0.6, ease: EXPO } : { duration: 0.8, ease: EXPO, delay: 1.5 }}
              >
                <motion.span key={capKey} className="absolute left-1/2 top-[7px] -ml-[5px] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,.3)]" initial={{ scale: capKey ? 1.8 : 1 }} animate={{ scale: 1 }} transition={{ duration: 0.6, ease: BACK }} />
              </motion.span>
            </span>
          </motion.div>
          {data.map((d, i) => (
            <button
              key={i}
              ref={(el) => { btns.current[i] = el; }}
              type="button"
              tabIndex={i === pinned ? 0 : -1}
              aria-label={sr(i)}
              onFocus={() => setShown(i)}
              onBlur={() => setShown(pinned)}
              onKeyDown={onKey(i)}
              className="group relative flex h-full justify-center rounded-[10px] focus-visible:outline-offset-[-2px]"
            >
              <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
                <motion.span
                  className={`absolute inset-0 rounded-full ${isFc(i) ? "cb-hatch-fc" : "cb-hatch"}`}
                  initial={{ y: "100%" }}
                  animate={{ y: `${fy(d)}%` }}
                  transition={{ duration: entered ? 0.77 : 1.1, ease: EXPO, delay: (entered ? 0.05 : 0.55) + i * (entered ? 0.03 : 0.045) * (12 / Math.max(12, n)) }}
                />
              </span>
              {(n <= 12 || i % 5 === 0 || i === n - 1 || i === shown) && (
                <motion.span
                  className={`absolute -bottom-[25px] whitespace-nowrap text-[11px] transition-colors ${i === shown ? "font-semibold" : "cb-faint"}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 + i * 0.03 * (12 / Math.max(12, n)) }}
                >
                  {labels[i]}
                </motion.span>
              )}
            </button>
          ))}
          <motion.div
            className="pointer-events-none absolute left-0 top-0 z-[3]"
            style={col}
            initial={{ x: "0%", y: tipY, opacity: 0, scale: 0.9 }}
            animate={{ x: `${shown * 100}%`, y: tipY, opacity: 1, scale: 1 }}
            transition={{ x: glide, y: glide, opacity: { duration: 0.4, delay: entered ? 0 : 1.95 }, scale: { duration: 0.5, ease: BACK, delay: entered ? 0 : 1.95 } }}
            aria-hidden="true"
          >
            <motion.div
              className="cb-tip absolute left-1/2 top-0 min-w-[164px] rounded-xl px-3 py-2.5 text-xs"
              initial={false}
              animate={{ x: `-${10 + (shown / Math.max(1, n - 1)) * 80}%` }}
              transition={glide}
            >
              <p className="mb-[7px] flex items-center justify-between gap-2 font-semibold">
                <span>{t.title}</span>
                {t.badge && <em className="rounded-[5px] bg-[rgba(142,195,234,.25)] px-1.5 py-px text-[11px] not-italic">{t.badge}</em>}
              </p>
              <dl className="m-0 grid gap-1">
                {t.rows.map(([k, val, cls]) => (
                  <div key={k} className="flex justify-between gap-[18px]"><dt className="opacity-70">{k}</dt><dd className={`m-0 font-semibold ${cls ?? ""}`}>{val}</dd></div>
                ))}
              </dl>
            </motion.div>
          </motion.div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{sr(shown)}</p>
    </div>
  );
}

/** The template's heatmap, made generic: any rows, any columns. */
function Heatmap({ title, info, rows, cols, values, fmt, aria, k }: {
  title: string; info: string; rows: string[]; cols: string[]; values: number[][]; fmt: (v: number) => string; aria: string; k: string;
}) {
  const max = Math.max(1, ...values.flat());
  const level = (v: number) => (v <= 0 ? 0 : Math.max(1, Math.ceil((v / max) * 4)));
  const [hot, setHot] = useState<{ r: number; c: number; x: number; y: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => { first.current = false; }, []);
  const show = (r: number, c: number, el: HTMLElement) => {
    const card = cardRef.current?.getBoundingClientRect();
    const rc = el.getBoundingClientRect();
    if (!card) return;
    setHot({ r, c, x: rc.left - card.left + rc.width / 2, y: rc.top - card.top });
  };
  return (
    <div ref={cardRef} className="relative">
      <header className="mb-3.5 flex min-h-8 items-center gap-2.5">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">{title} <InfoDot text={info} /></h2>
        <div className="cb-faint ml-auto flex items-center gap-1 text-[11px]" aria-hidden="true">
          <span className="mx-[3px]">৳0</span>
          {[0, 1, 2, 3, 4].map((l) => <i key={l} className={`h-3.5 w-3.5 rounded ${l >= 3 ? "max-sm:hidden" : ""}`} style={{ background: `var(--cb-heat-${l})` }} />)}
          <span className="mx-[3px]">{fmt(max)}</span>
        </div>
      </header>
      <div
        className="grid items-center gap-[5px] [grid-template-columns:86px_repeat(var(--n),minmax(0,1fr))] max-md:[grid-template-columns:62px_repeat(var(--n),minmax(0,1fr))] max-md:gap-[3px]"
        style={{ ["--n" as string]: String(cols.length) } as CSSProperties}
        role="img"
        aria-label={aria}
        onPointerLeave={() => setHot(null)}
      >
        <span />
        {cols.map((d, i) => <span key={d} className={`cb-faint text-center text-[11px] ${i % 2 ? "max-md:invisible" : ""}`}>{d.slice(0, 3)}</span>)}
        {values.map((row, r) => (
          <div key={r} className="contents">
            <span className="cb-faint truncate whitespace-nowrap text-[11px] font-semibold">{rows[r]}</span>
            {row.map((v, c) => {
              const dist = Math.hypot(r - values.length / 2, c - cols.length / 2);
              return (
                <span key={c} className="h-8 max-md:h-[24px]" onPointerEnter={(e) => show(r, c, e.currentTarget)}>
                  <motion.i
                    key={k}
                    className="block h-full rounded-[8px] max-md:rounded-[5px]"
                    style={{ background: `var(--cb-heat-${level(v)})`, boxShadow: hot && hot.r === r && hot.c === c ? "0 0 0 2px var(--cb-surface), 0 0 0 3.5px var(--cb-primary)" : undefined, transition: "background-color .35s, box-shadow .2s" }}
                    initial={first.current ? { scale: 0.3, opacity: 0 } : { scale: 0.55, opacity: 0.4 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={first.current ? { duration: 0.7, ease: BACK, delay: 0.6 + (r * cols.length + c) * 0.012 } : { duration: 0.6, ease: BACK, delay: 0.1 + dist * 0.04 }}
                  />
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <AnimatePresence>
        {hot && (
          <motion.div
            className="cb-tip pointer-events-none absolute left-0 top-0 z-[3] grid gap-px whitespace-nowrap rounded-[10px] px-[11px] py-[7px] text-xs"
            initial={{ opacity: 0, scale: 0.94, x: hot.x, y: hot.y - 52 }}
            animate={{ opacity: 1, scale: 1, x: hot.x, y: hot.y - 52 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ x: { duration: 0.35, ease: [0.22, 1, 0.36, 1] }, y: { duration: 0.35, ease: [0.22, 1, 0.36, 1] }, default: { duration: 0.25, ease: BACK } }}
            style={{ translateX: "-50%" }}
            aria-hidden="true"
          >
            <b className="font-semibold">{fmt(values[hot.r]?.[hot.c] ?? 0)}</b>
            <span className="opacity-70">{rows[hot.r]}, {cols[hot.c]}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const GAP = 1.4;
/** The template's donut, made generic. */
function Donut({ label, info, parts, sub, k }: { label: string; info: string; parts: { label: string; value: number }[]; sub: ReactNode; k: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const [focus, setFocus] = useState(-1);
  const first = useRef(true);
  useEffect(() => { first.current = false; }, []);
  let acc = 0;
  const segs = parts.map((p) => { const s = { start: acc, len: (p.value / total) * 100 }; acc += s.len; return s; });
  const big = parts.reduce((b, p, j) => (p.value > (parts[b]?.value ?? 0) ? j : b), 0);
  const p = parts[focus < 0 ? big : focus];
  return (
    <>
      <header className="mb-3.5 flex min-h-8 items-center"><h2 className="flex items-center gap-1.5 text-[15px] font-semibold">{label} <InfoDot text={info} /></h2></header>
      <div className="grid grid-cols-[minmax(0,1fr)_168px] items-center gap-[18px] max-sm:grid-cols-1">
        <div className="min-w-0">
          <p className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em]"><Count value={total} format={tk} duration={1.3} delay={first.current ? 0.8 : 0.1} /></p>
          <p className="cb-faint mt-1.5 flex items-center gap-1.5 text-[12.5px]">{sub}</p>
          <ul className="m-0 mt-3.5 grid list-none gap-0.5 p-0">
            {parts.map((part, i) => (
              <li key={part.label}>
                <button
                  type="button"
                  aria-pressed={focus === i}
                  aria-label={`${part.label}: ${tk(part.value)} (${Math.round((part.value / total) * 100)}%)`}
                  onPointerEnter={() => setFocus(i)}
                  onPointerLeave={() => setFocus(-1)}
                  onFocus={() => setFocus(i)}
                  onBlur={() => setFocus(-1)}
                  onClick={() => setFocus((f) => (f === i ? -1 : i))}
                  className={`-ml-2 flex w-full items-center gap-[9px] rounded-[9px] px-2 py-1.5 transition-[background-color,opacity] duration-200 hover:bg-[var(--cb-well)] ${focus >= 0 && focus !== i ? "opacity-40" : ""}`}
                >
                  <i className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: `var(--cb-c${i + 1})` }} />
                  <motion.span key={`${k}-${part.label}`} className="cb-muted flex-1 text-left text-[12.5px]" initial={first.current ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.1 + i * 0.05 }}>{part.label}</motion.span>
                  <b className="text-[12.5px] font-semibold"><Count value={part.value} format={tk} duration={1.1} delay={first.current ? 0.8 : 0.1} /></b>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative aspect-square w-[168px] max-sm:row-start-1 max-sm:w-40 max-sm:justify-self-center">
          <svg viewBox="0 0 160 160" className="block h-full w-full overflow-visible" role="img" aria-label={`${label} by part`}>
            <circle cx="80" cy="80" r="62" fill="none" stroke="var(--cb-well)" strokeWidth={20} />
            {segs.map((s, i) => (
              <motion.circle
                key={`${k}-${i}`}
                cx="80" cy="80" r="62" fill="none" strokeWidth={20}
                stroke={`var(--cb-c${i + 1})`}
                className="cursor-pointer"
                onPointerEnter={() => setFocus(i)}
                onPointerLeave={() => setFocus(-1)}
                initial={{ pathLength: 0, rotate: -90 }}
                animate={{ pathLength: Math.max(0, s.len - GAP) / 100, rotate: -90 + (s.start + GAP / 2) * 3.6, opacity: focus < 0 || focus === i ? 1 : 0.32, scale: focus === i ? 1.06 : 1 }}
                transition={{ pathLength: { duration: first.current ? 1.1 : 0.9, ease: IN_OUT, delay: first.current ? 0.7 + i * 0.18 : 0.1 }, rotate: { duration: first.current ? 1.1 : 0.9, ease: IN_OUT, delay: first.current ? 0.7 + i * 0.18 : 0.1 }, default: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
                style={{ originX: "50%", originY: "50%" }}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
            <b className="text-[26px] font-semibold leading-[1.1] tracking-[-0.03em]"><Count value={p ? (p.value / total) * 100 : 0} format={(n) => `${Math.round(n)}%`} duration={0.6} /></b>
            <small className="cb-faint text-xs">{p?.label}</small>
          </div>
        </div>
      </div>
    </>
  );
}

/* ── shared bits for the views ─────────────────────────────────────────── */
function Stat({ i, label, value, format, meta, tone = false, children }: { i: number; label: string; value: number; format: (n: number) => string; meta: ReactNode; tone?: boolean; children?: ReactNode }) {
  return (
    <motion.div
      className={`${tone ? "cb-tile cb-sky" : "cb-pane"} grid min-w-0 content-start gap-1.5 rounded-[22px] px-5 py-[18px] max-sm:p-4`}
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.9, ease: EXPO, delay: 0.1 + i * 0.07 }}
    >
      <p className="cb-muted text-[12.5px] font-semibold">{label}</p>
      <p className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[22px]"><Count value={value} format={format} duration={1.1} delay={0.3} /></p>
      <p className="cb-faint truncate text-[12.5px]">{meta}</p>
      {children}
    </motion.div>
  );
}

function Change({ v, d = 2, suffix = "" }: { v: number; d?: number; suffix?: string }) {
  return <span className={`font-semibold ${v > 0 ? "text-[var(--cb-up)]" : v < 0 ? "text-[var(--cb-down)]" : "cb-muted"}`}>{signed(v, d)}{suffix}</span>;
}

function Badge({ children, tone = "well" }: { children: ReactNode; tone?: "well" | "up" | "warn" | "sea" | "down" }) {
  const cls = tone === "up" ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]" : tone === "warn" ? "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]" : tone === "sea" ? "bg-[var(--cb-sea-soft)] text-[var(--cb-sea)]" : tone === "down" ? "bg-[var(--cb-down-soft)] text-[var(--cb-down)]" : "cb-well cb-muted";
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{children}</span>;
}

function NumIn({ value, onChange, min = 0, max, step = 1, label, hint, prefix, suffix, id }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; hint?: string; prefix?: string; suffix?: string; id?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      <span className="relative block">
        {prefix && <span className="cb-faint pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">{prefix}</span>}
        <input
          id={id}
          className={`${INPUT} ${prefix ? "pl-8" : ""} ${suffix ? "pr-10" : ""}`}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => { const x = parseFloat(e.target.value); onChange(Number.isFinite(x) ? Math.max(min, max !== undefined ? Math.min(max, x) : x) : 0); }}
        />
        {suffix && <span className="cb-faint pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2">{suffix}</span>}
      </span>
    </Field>
  );
}

function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div className="cb-well h-2.5 overflow-hidden rounded-full" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <motion.span className="block h-full origin-left rounded-full bg-[var(--cb-primary)]" initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, value) }} transition={{ duration: 0.9, ease: EXPO, delay: 0.2 }} />
    </div>
  );
}

function PaneHead({ title, info, children }: { title: string; info?: string; children?: ReactNode }) {
  return (
    <header className="mb-3.5 flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
      <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">{title} {info && <InfoDot text={info} />}</h2>
      {children}
    </header>
  );
}

function Verify() {
  return <Badge tone="warn"><TriangleAlert size={11} aria-hidden="true" />verify</Badge>;
}

const stockAvatar = (code: string, size = 28) => <Avatar m={{ initials: code.slice(0, 2), name: code, hue: hueOf(code) }} size={size} />;

/* =========================================================================
   App state the views share
   ========================================================================= */
interface Ctx {
  price: (code: string) => number;
  quotes: Quote[];
  dseStatus: "loading" | "live" | "sample";
  dseAt: Date | null;
  tin: boolean;
  modes: Record<string, Mode>;
  ratios: Record<string, number>;
  ratioOf: (code: string) => number;
  hajj: HajjPlan;
  /** The signed-in user's holdings, or the sample portfolio in the demo. */
  holdings: Holding[];
  /** The simulated brokerage (src/lib/engine.ts): cash, funds, single bonds, orders and the cash history. */
  cash: number;
  funds: Position[];
  bonds: BondHolding[];
  orders: Order[];
  ledger: LedgerEntry[];
  indices: Indices;
  cse: CseIndices;
  /** Unit price and today's move (%) of a fund or basket. */
  fundPrice: (code: string) => number;
  fundPct: (code: string) => number;
  /** Places an order (saved when signed in). Resolves to an error message, or null when it went through. */
  order: (req: OrderReq) => Promise<string | null>;
  cancel: (id: string) => Promise<void>;
  moveCash: (action: "topup" | "withdraw", amount: number, method: Method) => Promise<string | null>;
  signedIn: boolean;
  onGo: (v: View) => void;
  toast: (t: string) => void;
}

function portfolio(ctx: Ctx, holdings: Holding[]) {
  const rows = holdings.map((h) => {
    const s = stockOf(h.code);
    const price = ctx.price(h.code);
    const yearly = s ? h.shares * ((s.face * s.cash) / 100) : 0;
    return { ...h, s, price, value: h.shares * price, cost: h.shares * h.avgCost, yearly };
  });
  const stockValue = rows.reduce((a, r) => a + r.value, 0);
  const cost = rows.reduce((a, r) => a + r.cost, 0);
  const yearly = rows.reduce((a, r) => a + r.yearly, 0);
  return { rows, stockValue, cost, yearly };
}

/* =========================================================================
   Dashboard
   ========================================================================= */
type Scope = "all" | "halal";
const SCOPES: { id: Scope; label: string }[] = [{ id: "all", label: "All holdings" }, { id: "halal", label: "Halal only" }];

function DashboardView({ ctx, initialScope }: { ctx: Ctx; initialScope: Scope }) {
  const [scope, setScope] = useState<Scope>(initialScope);
  const [year, setYear] = useState<"cur" | "prev">("cur");
  const [exported, setExported] = useState(false);
  const holdings = scope === "halal" ? ctx.holdings.filter((h) => HALAL_CODES.has(h.code)) : ctx.holdings;
  const bonds = scope === "halal" ? ctx.bonds.filter((b) => bondOf(b.bondId)?.halal) : ctx.bonds;
  const funds = scope === "halal" ? ctx.funds.filter((f) => fundOf(f.code)?.halal) : ctx.funds;
  const fundsValue = fundValue(ctx, funds);
  const pf = portfolio(ctx, holdings);
  const bondValue = bonds.reduce((a, b) => a + b.amount, 0);
  const value = pf.stockValue + bondValue + fundsValue;
  const cost = pf.cost + bondValue + funds.reduce((a, f) => a + f.units * f.avgCost, 0);
  const cur = monthly("cur", holdings), prev = monthly("prev", holdings);
  const data = year === "cur" ? cur : prev;
  const isFc = (i: number) => year === "cur" && i > MONTH;
  const doneCur = cur.slice(0, MONTH + 1).reduce((a, b) => a + b, 0);
  const donePrev = prev.slice(0, MONTH + 1).reduce((a, b) => a + b, 0);
  const net = doneCur * (1 - taxRate(ctx.tin));
  const cum = cur.slice(0, MONTH + 1).reduce<number[]>((a, v) => [...a, (a[a.length - 1] ?? 0) + v], []);
  const yieldNow = pf.stockValue ? pf.yearly / pf.stockValue : 0;
  const yieldPrev = pf.stockValue ? holdings.reduce((a, h) => a + h.shares * (((stockOf(h.code)?.face ?? 10) * (stockOf(h.code)?.prevCash ?? 0)) / 100), 0) / pf.stockValue : 0;
  const hj = hajjNumbers(ctx.hajj);
  const allPf = portfolio(ctx, ctx.holdings);
  const allBonds = ctx.bonds.reduce((a, b) => a + b.amount, 0);
  const allFunds = fundValue(ctx);
  const halalValue = allPf.rows.filter((r) => r.s?.halal).reduce((a, r) => a + r.value, 0) + ctx.bonds.filter((b) => bondOf(b.bondId)?.halal).reduce((a, b) => a + b.amount, 0)
    + fundValue(ctx, ctx.funds.filter((f) => fundOf(f.code)?.halal));
  const allValue = allPf.stockValue + allBonds + allFunds;
  const halalScore = scope === "halal" ? 100 : Math.round((halalValue / (allValue || 1)) * 100);
  const nonHalal = allPf.rows.filter((r) => !r.s?.halal).map((r) => r.code);
  const done = data.filter((_, i) => !isFc(i));
  const avg = done.reduce((a, b) => a + b, 0) / Math.max(1, done.length);
  const { max } = niceScale(0, Math.max(...cur, ...prev, 1));
  const byPay = payments(year, holdings);
  const top = [...pf.rows].sort((a, b) => b.yearly - a.yearly).slice(0, 6);
  const heatVals = top.map((r) => MONTHS.map((_, m) => payments("cur", [r]).filter((p) => p.month === m).reduce((a, p) => a + p.gross, 0)));
  const mix = scope === "all"
    ? [
        { label: "Shariah stocks", value: allPf.rows.filter((r) => r.s?.halal).reduce((a, r) => a + r.value, 0) },
        { label: "Other stocks", value: allPf.rows.filter((r) => !r.s?.halal).reduce((a, r) => a + r.value, 0) },
        { label: "Funds and baskets", value: allFunds },
        { label: "Bonds and Sukuk", value: allBonds },
      ]
    : (() => {
        const g = (secs: string[]) => pf.rows.filter((r) => secs.includes(r.s?.sector ?? "")).reduce((a, r) => a + r.value, 0);
        return [
          { label: "Pharma", value: g(["Pharma"]) },
          { label: "FMCG and food", value: g(["FMCG", "Food"]) },
          { label: "Paints and cement", value: g(["Paints", "Cement"]) },
          { label: "Sukuk", value: bondValue },
          { label: "Halal funds", value: fundsValue },
        ];
      })();
  const doExport = () => {
    const rows: (string | number)[][] = [
      ["Code", "Shares", "Price (BDT, delayed)", "Value (BDT)", "Avg cost (BDT)", "Yearly dividend (BDT)", "Halal"],
      ...pf.rows.map((r) => [r.code, r.shares, r.price, Math.round(r.value), r.avgCost, Math.round(r.yearly), r.s?.halal ? "yes" : "no"]),
      [], ["Bond", "Amount (BDT)", "Yield", "Maturity"],
      ...bonds.map((b) => [bondOf(b.bondId)?.name ?? b.bondId, b.amount, pct(b.rate, 2), b.maturity]),
      [], ["Fund", "Units", "Unit price (BDT)", "Value (BDT)", "Avg cost (BDT)"],
      ...funds.map((f) => [fundOf(f.code)?.name ?? f.code, f.units, +ctx.fundPrice(f.code).toFixed(4), Math.round(f.units * ctx.fundPrice(f.code)), f.avgCost]),
    ];
    const csv = rows.map((row) => row.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(",")).join("\n");
    try {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url; a.download = `portfolio-${scope}-${fmtDate(TODAY).replace(/ /g, "-")}.csv`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { /* a sandboxed preview may block downloads: the toast still confirms */ }
    setExported(true);
    window.setTimeout(() => setExported(false), 1600);
    ctx.toast("Portfolio exported as CSV");
  };
  return (
    <div className="flex flex-col gap-4">
      <motion.div className="flex flex-wrap items-center justify-between gap-2.5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }}>
        <div className="max-sm:flex-1 max-sm:[&>div]:w-full">
          <Segmented tabs label="Holdings" items={SCOPES} value={scope} onChange={setScope} />
        </div>
        <p className="cb-faint flex items-center gap-1.5 text-[12.5px] max-md:hidden"><Clock size={15} aria-hidden="true" />{fmtDate(TODAY)} · simulated portfolio, prices {ctx.dseStatus === "live" ? "delayed" : "made up"}</p>
        <div className="flex gap-2 max-sm:w-full">
          <button type="button" className="cb-btn max-sm:flex-1" onClick={() => ctx.onGo("market")}><ChartLine size={16} aria-hidden="true" />Market</button>
          <button type="button" className="cb-btn cb-btn-ink max-sm:flex-1" onClick={doExport}>
            <motion.span key={String(exported)} initial={{ scale: 0.72 }} animate={{ scale: 1 }} transition={{ duration: 0.55, ease: BACK }} className="inline-flex">
              {exported ? <Check size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
            </motion.span>
            Export
          </button>
        </div>
      </motion.div>

      <div className="@container" role="tabpanel" aria-label={SCOPES.find((s) => s.id === scope)?.label}>
        <div className="grid grid-cols-12 gap-4 max-sm:gap-3">
          <section aria-label="Key figures" className="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 @[760px]:grid-cols-4">
            <KpiTile i={0} tone="sky" label="Portfolio value" tip="Stocks and funds at the latest delayed prices, plus bonds and Sukuk at face value. Cash in your wallet is not included." value={value} format={tk} delta={(value - cost) / (cost || 1)} note="vs what you paid" more="See market" onMore={() => ctx.onGo("market")}>
              <MiniBars values={[cost, value]} delay={0.45} />
            </KpiTile>
            <KpiTile i={1} tone="mint" label={`Dividends ${YEAR}`} tip={`Cash dividends paid January to ${MONTHS[MONTH]}, after ${Math.round(taxRate(ctx.tin) * 100)}% tax withheld.`} value={net} format={tk} delta={(doneCur - donePrev) / (donePrev || 1)} note="vs last year" more="Dividend calculator" onMore={() => ctx.onGo("dividends")}>
              <Spark values={cum} delay={0.45} k={scope} />
            </KpiTile>
            <KpiTile i={2} tone="lemon" label={ctx.hajj.trip === "hajj" ? "Hajj goal" : "Umrah goal"} tip="Saved so far against the projected package cost for your target year." value={ctx.hajj.saved} format={tk} note={`of ${tk(hj.target)}`} more="See goals" onMore={() => ctx.onGo("goals")}>
              <MiniRing share={hj.funded} delay={0.45} />
            </KpiTile>
            <KpiTile i={3} tone="coral" label="Dividend yield" tip="Yearly cash dividend ÷ the value of your stocks. DSE dividends are a % of the ৳10 face value, not the price." value={yieldNow} format={(n) => pct(n, 1)} delta={yieldNow - yieldPrev} points note="vs last year" more="Reinvesting" onMore={() => ctx.onGo("reinvest")}>
              <Equaliser values={pf.rows.map((r) => (r.value ? r.yearly / r.value : 0)).map((y, _, a) => y / (Math.max(...a) || 1))} delay={0.45} />
            </KpiTile>
          </section>

          <Land i={1} className="cb-ocean col-span-12 flex flex-col p-5 max-sm:p-4 @[700px]:grid @[700px]:grid-cols-2 @[700px]:items-center @[700px]:gap-x-6 @[1100px]:col-span-4 @[1100px]:flex" label="Halal share">
            <header className="mb-3.5 flex min-h-8 items-center @[700px]:col-span-2"><h2 className="flex items-center gap-1.5 text-[15px] font-semibold">Halal share <InfoDot text="Share of your portfolio in Shariah-screened stocks (DSES) and Sukuk." /></h2></header>
            <Gauge score={halalScore} label="Halal share" caption="% Shariah-screened" />
            <div className="flex flex-col @[1100px]:contents">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={scope} className="mt-4 grid gap-1" aria-live="polite" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.2 } }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
                  <h3 className="text-sm font-semibold">{scope === "halal" ? "Halal holdings only" : halalScore >= 70 ? "Mostly Shariah-screened" : "Mixed portfolio"}</h3>
                  <p className="cb-muted text-[12.5px]">{scope === "halal" ? "Dividends from these still carry a small non-halal part. Purify it before you reinvest." : `${nonHalal.join(" and ")} ${nonHalal.length > 1 ? "are" : "is"} not on the DSES list. Purify dividends from the rest.`}</p>
                </motion.div>
              </AnimatePresence>
              <button type="button" onClick={() => ctx.onGo("purify")} className="mt-auto inline-flex items-center gap-1.5 self-start pt-3.5 text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current">
                Purify dividends <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </Land>

          <Land i={2} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-8" label="Dividend income">
            <PaneHead title="Dividend income" info={`Cash dividends by month, before tax. December ${YEAR} is expected from declared dividends.`}>
              <span className="cb-faint text-[12.5px] max-sm:order-3 max-sm:w-full">{tk(done.reduce((a, b) => a + b, 0))} {year === "cur" ? "so far this year" : `in ${YEAR - 1}`}</span>
              <div className="ml-auto">
                <Segmented small label="Year" items={[{ id: "prev", label: String(YEAR - 1) }, { id: "cur", label: String(YEAR) }]} value={year} onChange={(y) => setYear(y as "cur" | "prev")} />
              </div>
            </PaneHead>
            <LensBars
              key={`${scope}-${year}`}
              data={data}
              labels={MONTHS}
              max={max}
              isFc={isFc}
              start={Math.max(0, data.map((d, i) => (d > 0 && !isFc(i) ? i : -1)).reduce((a, b) => Math.max(a, b), -1))}
              avg={avg}
              avgLabel={`avg ${tk(avg)}`}
              fmtAxis={(n) => (n < 0.5 ? "৳0" : n >= 1000 ? `৳${(n / 1000).toFixed(n % 1000 ? 1 : 0)}k` : `৳${Math.round(n)}`)}
              aria={`Dividend income by month, ${year === "cur" ? YEAR : YEAR - 1}. Use the arrow keys to read each month.`}
              sr={(i) => `${MONTHS[i]}: ${tk(data[i] ?? 0)}${isFc(i) ? " expected" : ""}`}
              tip={(i) => {
                const codes = byPay.filter((p) => p.month === i).map((p) => p.code);
                const yoy = year === "cur" && (prev[i] ?? 0) > 0 ? ((cur[i] ?? 0) - (prev[i] ?? 0)) / (prev[i] ?? 1) : null;
                return {
                  title: `${MONTHS[i]} ${year === "cur" ? YEAR : YEAR - 1}`,
                  badge: isFc(i) ? "Expected" : undefined,
                  rows: [
                    ["Dividends", <Count key="d" value={data[i] ?? 0} format={tk} duration={0.6} />],
                    ["From", codes.length ? codes.slice(0, 2).join(", ") + (codes.length > 2 ? ` +${codes.length - 2}` : "") : "—"],
                    ["vs last year", yoy === null ? "—" : `${yoy >= 0 ? "+" : "−"}${Math.abs(yoy * 100).toFixed(1)}%`, yoy === null ? "" : yoy >= 0 ? "is-up" : "is-down"],
                  ],
                };
              }}
            />
          </Land>

          <Land i={3} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-7" label="Dividend calendar">
            <Heatmap
              k={scope}
              title="Dividend calendar"
              info={`When each of your top holdings pays, ${YEAR}. Darker means more cash.`}
              rows={top.map((r) => r.code)}
              cols={MONTHS}
              values={heatVals}
              fmt={tk}
              aria={`Dividend calendar for ${top.map((r) => r.code).join(", ")}.`}
            />
          </Land>

          <Land i={4} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-5" label="Portfolio mix">
            <Donut
              k={scope}
              label={scope === "all" ? "Portfolio mix" : "Halal mix"}
              info={scope === "all" ? "Where your money is: Shariah-screened stocks, other stocks, funds, and bonds." : "Your halal holdings by sector, plus Sukuk and halal funds."}
              parts={mix}
              sub={<>gain <Delta v={(value - cost) / (cost || 1)} /></>}
            />
          </Land>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   Market (live DSE prices from our API)
   ========================================================================= */
type Exchange = "dse" | "cse";
type MarketTab = "all" | "up" | "down" | "top30" | "halal";
const MARKET_TABS: { id: MarketTab; label: string }[] = [
  { id: "all", label: "All" }, { id: "up", label: "Gainers" }, { id: "down", label: "Losers" }, { id: "top30", label: "Top 30" }, { id: "halal", label: "Halal list" },
];
type CseTab = "latest" | "cse30" | "cse50" | "cscx" | "caspi" | "csi";
const CSE_TABS: { id: CseTab; label: string }[] = [
  { id: "latest", label: "All" }, { id: "cse30", label: "CSE30" }, { id: "cse50", label: "CSE50" }, { id: "cscx", label: "CSCX" }, { id: "caspi", label: "CASPI" }, { id: "csi", label: "CSI (Shariah)" },
];
const idxFmt = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const dmy = (s: string) => fmtDate(iso(s));

function LiveBadge({ status, at }: { status: Ctx["dseStatus"]; at: Date | null }) {
  if (status === "live") return <Badge tone="up"><span className="cb-ping relative h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />Delayed DSE data{at ? ` · ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : ""}</Badge>;
  if (status === "loading") return <Badge>Loading prices…</Badge>;
  return <Badge tone="warn"><TriangleAlert size={11} aria-hidden="true" />Made-up prices</Badge>;
}

/** /v1/dse/market-summary: the last sessions of DSEX, and the all-time records. */
function MarketOverview() {
  const { data, error, loading } = useApi<Parameters<typeof toSummary>[0]>("/v1/dse/market-summary", 600000);
  const sum = toSummary(data);
  if (!sum) {
    return (
      <Land i={4} className="cb-pane p-5 max-sm:p-4" label="Market overview">
        <PaneHead title="Market overview" />
        <p className="cb-muted text-[13px]">{loading ? "Loading the market summary…" : error ? "The market summary could not be loaded." : "No data."}</p>
      </Land>
    );
  }
  const s = sum.sessions;
  const sc = niceScale(Math.min(...s.map((x) => x.dsex)), Math.max(...s.map((x) => x.dsex)), false);
  const labels = s.map((x) => { const d = iso(x.date); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; });
  const last = s[s.length - 1];
  const R = sum.records;
  const recs: [string, number, number, (n: number) => string][] = [
    ["DSEX", R.dsexHighest?.value ?? 0, last?.dsex ?? 0, idxFmt],
    ["DSES", R.dsesHighest?.value ?? 0, last?.dses ?? 0, idxFmt],
    ["DS30", R.ds30Highest?.value ?? 0, last?.ds30 ?? 0, idxFmt],
    ["Market cap", R.marketCapHighestMn?.value ?? 0, last?.capMn ?? 0, (n) => `৳${num(n / 1000)} bn`],
    ["Turnover", R.tradedValueHighestMn?.value ?? 0, last?.valueMn ?? 0, (n) => `৳${num(n)} mn`],
  ];
  const recDate: Record<string, string | undefined> = { DSEX: R.dsexHighest?.date, DSES: R.dsesHighest?.date, DS30: R.ds30Highest?.date, "Market cap": R.marketCapHighestMn?.date, Turnover: R.tradedValueHighestMn?.date };
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <Land i={4} className="cb-pane p-5 max-sm:p-4" label="DSEX by session">
        <PaneHead title={`DSEX · last ${s.length} sessions`} info="Closing DSEX for each trading day, with turnover and trades.">
          <span className="cb-faint text-[12.5px]">{labels[0]} – {labels[labels.length - 1]}</span>
        </PaneHead>
        <LensBars
          data={s.map((x) => x.dsex)}
          labels={labels}
          min={sc.min}
          max={sc.max}
          start={s.length - 1}
          fmtAxis={(n) => num(n)}
          aria="DSEX close by trading day"
          sr={(i) => `${labels[i]}: DSEX ${idxFmt(s[i]?.dsex ?? 0)}`}
          tip={(i) => {
            const x = s[i], p = s[i - 1];
            const ch = x && p ? ((x.dsex - p.dsex) / p.dsex) * 100 : null;
            return {
              title: labels[i] ?? "",
              rows: [
                ["DSEX", idxFmt(x?.dsex ?? 0)],
                ["Change", ch === null ? "—" : `${signed(ch)}%`, ch === null ? "" : ch >= 0 ? "is-up" : "is-down"],
                ["Turnover", `৳${num(x?.valueMn ?? 0)} mn`],
                ["Trades", num(x?.trades ?? 0)],
              ],
            };
          }}
        />
      </Land>
      <Land i={5} className="cb-pane p-5 max-sm:p-4" label="All-time records">
        <PaneHead title="All-time records" info="Highest values ever recorded on DSE, against the last session." />
        <ul className="m-0 grid list-none gap-3 p-0">
          {recs.map(([label, rec, now, f]) => (
            <li key={label} className="grid gap-1.5">
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <b className="font-semibold">{label}</b>
                <span className="cb-faint text-[12px]">record {f(rec)}{recDate[label] ? `, ${dmy(recDate[label]!)}` : ""}</span>
              </div>
              <Progress value={rec ? now / rec : 0} label={`${label}: ${Math.round(rec ? (now / rec) * 100 : 0)}% of record`} />
              <span className="cb-muted text-[12px]">Now {f(now)} · {Math.round(rec ? (now / rec) * 100 : 0)}% of the record</span>
            </li>
          ))}
        </ul>
      </Land>
    </div>
  );
}

function MarketView({ ctx, indices, onOpen }: { ctx: Ctx; indices: ReturnType<typeof useDse>["indices"]; onOpen: (code: string) => void }) {
  const [ex, setEx] = useState<Exchange>("dse");
  const [tab, setTab] = useState<MarketTab>("all");
  const [cseTab, setCseTab] = useState<CseTab>("latest");
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(40);
  const held = new Set(ctx.holdings.map((h) => h.code));
  const top30 = useApi<Row[]>(ex === "dse" && tab === "top30" ? "/v1/dse/top30" : null);
  const cseList = useApi<Row[]>(ex === "cse" ? `/v1/cse/${cseTab}` : null);
  const cseIdx = useApi<CseIndices>(ex === "cse" ? "/v1/cse/indices" : null);
  const dseQ = ctx.quotes;
  const counts = useMemo(() => ({
    all: dseQ.length, up: dseQ.filter((x) => x.change > 0).length, down: dseQ.filter((x) => x.change < 0).length, top30: 30, halal: dseQ.filter((x) => HALAL_CODES.has(x.code)).length,
  }), [dseQ]);
  const list = ex === "cse" ? quotes(cseList.data, true) : tab === "top30" ? quotes(top30.data) : dseQ;
  const pending = ex === "cse" ? cseList.loading : tab === "top30" && top30.loading;
  const failed = ex === "cse" ? cseList.error : tab === "top30" && top30.error;
  const shown = list
    .filter((x) => ex === "cse" || tab === "all" || tab === "top30" || (tab === "up" ? x.change > 0 : tab === "down" ? x.change < 0 : HALAL_CODES.has(x.code)))
    .filter((x) => !mine || held.has(x.code))
    .filter((x) => !q.trim() || x.code.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (ex === "dse" && tab === "top30" ? 0 : ex === "dse" && tab === "up" ? b.pct - a.pct : ex === "dse" && tab === "down" ? a.pct - b.pct : b.value - a.value));
  const turnover = dseQ.reduce((a, x) => a + x.value, 0);
  const ci = cseIdx.data;
  const resetList = () => { setLimit(40); };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <Segmented<Exchange> tabs label="Exchange" value={ex} onChange={(v) => { setEx(v); resetList(); }} items={[{ id: "dse", label: "Dhaka (DSE)" }, { id: "cse", label: "Chittagong (CSE)" }]} />
        <span className="ml-auto">{ex === "dse" ? <LiveBadge status={ctx.dseStatus} at={ctx.dseAt} /> : <Badge tone={cseList.error ? "warn" : "up"}>{cseList.error ? "CSE data unavailable" : "Made-up CSE data"}</Badge>}</span>
      </div>

      {ex === "dse" ? (
        <section aria-label="DSE indices" className="grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4">
          {[indices.dsex, indices.dses, indices.ds30].map((x, i) => (
            <Stat key={x.name} i={i} tone={i === 0} label={x.name === "DSES" ? "DSES (Shariah)" : x.name} value={x.value} format={idxFmt} meta={<><Change v={x.change} /> ({signed(x.changePercent)}%)</>} />
          ))}
          <Stat i={3} label="Turnover" value={turnover} format={(n) => `৳${num(n)} mn`} meta={`${num(dseQ.reduce((a, x) => a + x.trade, 0))} trades`} />
        </section>
      ) : (
        <section aria-label="CSE indices" className="grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-5">
          {(["caspi", "cscx", "cse30", "cse50", "csi"] as const).map((k, i) => {
            const x = ci?.[k];
            return <Stat key={k} i={i} tone={i === 0} label={k === "csi" ? "CSI (Shariah)" : k.toUpperCase()} value={x?.value ?? 0} format={idxFmt} meta={x ? <><Change v={x.change} /> ({signed(x.changePercent)}%)</> : cseIdx.error ? "Unavailable" : "Loading…"} />;
          })}
        </section>
      )}

      {ex === "dse" && <MarketOverview />}

      <motion.div className="grid gap-3" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.3 }}>
        <div className="cb-noscroll -m-[3px] overflow-x-auto p-[3px]">
          <div className="min-w-max">
            {ex === "dse"
              ? <Segmented tabs label="Filter" items={MARKET_TABS} value={tab} onChange={(t) => { setTab(t); resetList(); }} counts={counts} />
              : <Segmented tabs label="CSE list" items={CSE_TABS} value={cseTab} onChange={(t) => { setCseTab(t); resetList(); }} counts={cseList.data ? { [cseTab]: cseList.data.length } as Partial<Record<CseTab, number>> : undefined} />}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Which stocks">
            {([[false, "All stocks"], [true, "My holdings"]] as const).map(([id, label]) => (
              <button key={label} type="button" aria-pressed={mine === id} onClick={() => setMine(id)}
                className={`h-8 rounded-full px-[13px] text-[12.5px] font-semibold transition-colors ${mine === id ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "cb-muted bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)]"}`}>
                {label}
              </button>
            ))}
          </div>
          <label className="relative ml-auto min-w-0 flex-[1_1_220px] sm:max-w-[320px]">
            <span className="sr-only">Search stocks</span>
            <Search size={16} className="cb-faint pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input className="cb-input rounded-full pl-9 max-md:text-base" placeholder="Trading code, e.g. SQURPHARMA" value={q} onChange={(e) => { setQ(e.target.value); resetList(); }} />
          </label>
        </div>
      </motion.div>

      <Land i={6} className="cb-pane overflow-hidden" label="Stocks">
        <div className="cb-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3.5 font-semibold max-sm:pl-4">Stock</th>
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">Last price</th>
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">Change</th>
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold max-md:hidden">Day range</th>
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold max-lg:hidden">Volume</th>
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-3.5 pr-5 text-right font-semibold max-sm:hidden">Value (mn)</th>
              </tr>
            </thead>
            <tbody key={`${ex}-${tab}-${cseTab}-${mine}`}>
              {shown.slice(0, limit).map((x, i) => (
                <motion.tr
                  key={x.code}
                  tabIndex={0}
                  aria-label={`${x.code}, ${tk2(x.ltp)}, ${signed(x.pct)}%`}
                  onClick={() => onOpen(x.code)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(x.code); } }}
                  className="cb-row cursor-pointer border-b border-[var(--cb-line)] last:border-b-0 focus-visible:outline-offset-[-2px]"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: Math.min(i, 10) * 0.035 + 0.1 }}
                >
                  <td className="h-[52px] whitespace-nowrap py-1.5 pl-5 pr-3.5 max-sm:pl-4">
                    <span className="flex items-center gap-2.5 leading-[1.3]">
                      {ex === "dse" && tab === "top30" ? <span className="cb-faint w-5 text-right text-[12px] font-semibold">{i + 1}</span> : null}
                      {stockAvatar(x.code)}
                      <span className="min-w-0">
                        <b className="flex items-center gap-1.5 font-semibold">{x.code}{HALAL_CODES.has(x.code) && <ShieldCheck size={13} aria-label="On our halal list" className="text-[var(--cb-up)]" />}</b>
                        <small className="cb-faint block text-xs">{stockOf(x.code)?.name ?? (held.has(x.code) ? "In your portfolio" : `${num(x.trade)} trades`)}</small>
                      </span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-1.5 text-right font-semibold">{tk2(x.ltp)}</td>
                  <td className="whitespace-nowrap px-3.5 py-1.5 text-right"><Change v={x.pct} suffix="%" /></td>
                  <td className="cb-muted whitespace-nowrap px-3.5 py-1.5 text-right max-md:hidden">{x.low.toFixed(1)} – {x.high.toFixed(1)}</td>
                  <td className="cb-muted whitespace-nowrap px-3.5 py-1.5 text-right max-lg:hidden">{num(x.volume)}</td>
                  <td className="whitespace-nowrap py-1.5 pl-3.5 pr-5 text-right max-sm:hidden">{x.value.toFixed(1)}</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          {!shown.length && (
            <div className="cb-muted grid place-items-center gap-1.5 px-4 py-14 text-center">
              <b className="font-semibold text-[var(--cb-text)]">{pending ? "Loading…" : failed ? "This list could not be loaded" : "No stocks here"}</b>
              <span>{pending ? "Fetching from the API." : failed ? "The API did not answer. Try again in a minute." : "Try another filter or clear the search."}</span>
            </div>
          )}
          {shown.length > limit && (
            <div className="grid place-items-center border-t border-[var(--cb-line)] p-3">
              <button type="button" className="cb-btn cb-btn-sm" onClick={() => setLimit((l) => l + 40)}>Show more ({shown.length - limit} left)</button>
            </div>
          )}
        </div>
      </Land>
    </div>
  );
}

/** Price history from /v1/dse/historical, with a hover readout. */
function PriceLine({ data }: { data: Bar[] }) {
  const id = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  if (data.length < 2) return <p className="cb-muted py-6 text-center text-[13px]">Not enough trading days in this range.</p>;
  const lo = Math.min(...data.map((d) => d.close)), hi = Math.max(...data.map((d) => d.close));
  const span = hi - lo || 1;
  const W = 300, H = 110;
  const xy = data.map((d, i) => [(i / (data.length - 1)) * W, 6 + (1 - (d.close - lo) / span) * (H - 12)] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const i = hover ?? data.length - 1;
  const d = data[i]!, first = data[0]!;
  const ch = ((d.close - first.close) / first.close) * 100;
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-2 text-[13px]" aria-live="polite">
        <span><b className="text-[15px]">{tk2(d.close)}</b> <span className="cb-faint">{fmtDate(iso(d.date))}</span></span>
        <span className="cb-faint">since {fmtDate(iso(first.date))}: <Change v={ch} suffix="%" /></span>
      </div>
      <div
        ref={boxRef}
        className="relative h-[130px] touch-none"
        onPointerMove={(e) => { const b = boxRef.current?.getBoundingClientRect(); if (b) setHover(Math.max(0, Math.min(data.length - 1, Math.round(((e.clientX - b.left) / b.width) * (data.length - 1))))); }}
        onPointerLeave={() => setHover(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full overflow-visible" role="img" aria-label={`Closing price from ${fmtDate(iso(first.date))} to ${fmtDate(iso(data[data.length - 1]!.date))}, low ${tk2(lo)}, high ${tk2(hi)}`}>
          <defs>
            <linearGradient id={`${id}a`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" style={{ stopColor: "var(--cb-primary)", stopOpacity: 0.22 }} />
              <stop offset="1" style={{ stopColor: "var(--cb-primary)", stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          <motion.path key={`a${data.length}`} d={`${line} L${W} ${H} L0 ${H} Z`} fill={`url(#${id}a)`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.5 }} />
          <motion.path key={`l${data.length}`} d={line} fill="none" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ stroke: "var(--cb-primary)" }} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: IN_OUT }} />
          {hover !== null && <line x1={xy[i]![0]} x2={xy[i]![0]} y1={0} y2={H} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" style={{ stroke: "var(--cb-line-2)" }} />}
        </svg>
        <span className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--cb-primary)] shadow-[0_0_0_3px_var(--cb-float)]" style={{ left: `${(xy[i]![0] / W) * 100}%`, top: `${(xy[i]![1] / H) * 100}%` }} aria-hidden="true" />
      </div>
      <div className="cb-faint flex justify-between text-[11.5px]"><span>Low {tk2(lo)}</span><span>High {tk2(hi)}</span></div>
    </div>
  );
}

/** A side sheet that floats inside the window, like a drawer card. */
function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = window.setTimeout(() => closeRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.clearTimeout(t); window.removeEventListener("keydown", onKey); back.current?.focus(); };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div className="absolute inset-0 bg-[rgba(14,24,32,.28)] backdrop-blur-[6px] [.cb[data-theme=dark]_&]:bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === "string" ? title : "Details"}
            className="cb-float absolute bottom-3 right-3 top-3 flex w-[min(460px,calc(100vw-24px))] flex-col overflow-hidden rounded-[28px] max-sm:inset-0 max-sm:w-full max-sm:rounded-none"
            initial={{ x: "105%" }}
            animate={{ x: 0 }}
            exit={{ x: "105%" }}
            transition={{ duration: 0.55, ease: EXPO }}
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--cb-line)] px-[22px] py-5">
              <h2 className="text-[22px] font-bold tracking-[-0.02em]">{title}</h2>
              <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="cb-muted ml-auto grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]"><X size={18} aria-hidden="true" /></button>
            </div>
            <div className="cb-scroll grid flex-1 content-start gap-[18px] overflow-y-auto p-[22px]">{children}</div>
            {footer && <div className="flex items-center justify-end gap-2 border-t border-[var(--cb-line)] px-[22px] py-3.5 max-sm:pb-[max(14px,env(safe-area-inset-bottom))]">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

const HIST_END = TODAY.toISOString().slice(0, 10);
const HIST_START = new Date(TODAY.getTime() - 366 * 864e5).toISOString().slice(0, 10);

type Side = "buy" | "sell";
/** Shares can be fractional (buying by taka), so show up to 4 decimals. */
const fmtShares = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 4 });

/** Buy or sell a stock or fund. Stocks wait for the DSE to open; funds fill at once. The server sets the final price. */
function TradePanel({ kind, code, name, price, owned, ctx }: { kind: "stock" | "fund"; code: string; name: string; price: number; owned: number; ctx: Ctx }) {
  const now = useNow();
  const unit = kind === "stock" ? "shares" : "units";
  const min = kind === "stock" ? 100 : FUND_MIN;
  const [side, setSide] = useState<Side>("buy");
  const [by, setBy] = useState<"taka" | "shares">("taka");
  const [amount, setAmount] = useState(500);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const promised = ctx.orders.filter((o) => o.status === "queued" && o.side === "sell" && o.kind === kind && o.code === code).reduce((a, o) => a + o.units, 0);
  const free = Math.max(0, owned - promised);
  const shares = by === "taka" ? (price > 0 ? Math.floor((amount / price) * 1e4) / 1e4 : 0) : amount;
  const total = side === "buy" && by === "taka" ? amount : shares * price;
  const waits = kind === "stock" && !marketOpen(now);
  const problem =
    !(price > 0) ? "No price right now, so trading is paused."
      : side === "sell" && free <= 0 ? (owned > 0 ? `All your ${unit} are already in a waiting sell order.` : `You don't hold ${name}.`)
      : side === "sell" && shares <= 0 ? `Enter how many ${unit}.`
      : side === "sell" && shares > free + 1e-9 ? `You can sell up to ${fmtShares(free)} ${unit}.`
      : side === "buy" && total < min ? `The smallest order is ${tk(min)}.`
      : side === "buy" && total > ctx.cash + 1e-6 ? `You have ${tk2(ctx.cash)} cash. Add money in Wallet.`
      : "";
  const pick = (v: Side) => {
    setSide(v); setErr("");
    if (v === "sell") { setBy("shares"); setAmount(free); } else { setBy("taka"); setAmount(500); }
  };
  const submit = async () => {
    if (problem || busy) return;
    setBusy(true); setErr("");
    const e = await ctx.order(side === "buy" ? { kind, code, side, amount: Math.round(total * 100) / 100 } : { kind, code, side, units: Math.min(shares, free) });
    setBusy(false);
    if (e) { setErr(e); return; }
    if (side === "sell" && shares >= free - 1e-9) pick("buy");
  };
  return (
    <section className="grid gap-3 border-t border-[var(--cb-line)] pt-[18px]" aria-label={`Buy or sell ${name}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[15px] font-semibold">Trade <Badge>simulated</Badge></h3>
        <span className="ml-auto"><Segmented<Side> small label="Buy or sell" value={side} onChange={pick} items={[{ id: "buy", label: "Buy" }, { id: "sell", label: "Sell" }]} /></span>
      </div>
      {side === "buy" && (
        <Segmented<"taka" | "shares"> small label="Buy by" value={by} onChange={(v) => { setBy(v); setAmount(v === "taka" ? 500 : 1); }}
          items={[{ id: "taka", label: "Amount in taka" }, { id: "shares", label: `Number of ${unit}` }]} />
      )}
      {by === "taka"
        ? <NumIn label="Spend" prefix="৳" value={amount} onChange={setAmount} min={0} max={1000000} step={100} />
        : <NumIn label={side === "sell" ? `${unit[0].toUpperCase()}${unit.slice(1)} to sell (you can sell ${fmtShares(free)})` : unit[0].toUpperCase() + unit.slice(1)} value={amount} onChange={setAmount} min={0} max={side === "sell" ? free : 1000000} step={1} />}
      {by === "taka" && (
        <div className="flex flex-wrap gap-2" aria-label="Quick amounts">
          {[100, 500, 1000, 5000].map((v) => (
            <button key={v} type="button" onClick={() => setAmount(v)} aria-pressed={amount === v}
              className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold ${amount === v ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "cb-well hover:bg-[var(--cb-line)]"}`}>{tk(v)}</button>
          ))}
        </div>
      )}
      {side === "sell" && free > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Quick amounts">
          {[0.25, 0.5, 1].map((f) => (
            <button key={f} type="button" onClick={() => setAmount(f === 1 ? free : Math.floor(free * f * 1e4) / 1e4)}
              className="cb-well rounded-full px-3 py-1.5 text-[12.5px] font-semibold hover:bg-[var(--cb-line)]">{f === 1 ? "All" : `${f * 100}%`}</button>
          ))}
        </div>
      )}
      <dl className="cb-well m-0 grid gap-1.5 rounded-[14px] p-3.5 text-[13.5px]">
        <div className="flex justify-between"><dt className="cb-muted">{kind === "stock" ? "Price (last trade, delayed)" : "Unit price"}</dt><dd className="m-0">{price > 0 ? tk2(price) : "—"}</dd></div>
        <div className="flex justify-between"><dt className="cb-muted">{waits ? `About this many ${unit}` : unit[0].toUpperCase() + unit.slice(1)}</dt><dd className="m-0">{fmtShares(shares)}</dd></div>
        <div className="flex justify-between border-t border-dashed border-[var(--cb-line-2)] pt-2 font-semibold">
          <dt>{side === "buy" ? "You pay" : waits ? "You receive about" : "You receive"}</dt><dd className="m-0">{tk2(total)}</dd>
        </div>
        <div className="cb-faint flex justify-between text-[12.5px]"><dt>Cash in wallet</dt><dd className="m-0">{tk2(ctx.cash)}</dd></div>
      </dl>
      {waits && !problem && (
        <p className="cb-muted flex gap-2 text-[12.5px] leading-[1.5]"><Clock size={15} aria-hidden="true" className="mt-px flex-none" />
          The DSE is closed. This order waits and fills at the price when it opens ({fmtWhen(nextOpen(now))}). {side === "buy" ? "The cash is held until then;" : "The shares are held until then;"} cancel any time in Wallet → Orders.
        </p>
      )}
      {(problem || err) && <p className="text-[13px] text-[var(--cb-down)]" role="alert">{err || problem}</p>}
      <button type="button" className="cb-btn cb-btn-ink justify-center" disabled={!!problem || busy} onClick={submit} aria-disabled={!!problem || busy}>
        {side === "buy" ? <Plus size={16} aria-hidden="true" /> : <Minus size={16} aria-hidden="true" />}
        {busy ? "Placing order…" : `${side === "buy" ? "Buy" : "Sell"} ${kind === "stock" ? name : "units"}${waits ? " when the market opens" : ""}`}
      </button>
      <p className="cb-faint text-[12px] leading-[1.5]">
        {ctx.signedIn ? "Simulated: no real money moves. The final price is the market price when the order fills." : "Demo: orders last until you leave the page. Sign up to keep your portfolio."}
      </p>
    </section>
  );
}

function StockSheet({ code, ctx, onClose, onCalc }: { code: string | null; ctx: Ctx; onClose: () => void; onCalc: (code: string) => void }) {
  const [held, setHeld] = useState<string | null>(code);
  useEffect(() => { if (code) setHeld(code); }, [code]);
  const c = code ?? held;
  const [span, setSpan] = useState<"1m" | "3m" | "1y">("3m");
  const enc = c ? encodeURIComponent(c) : "";
  const hist = useApi<Row[]>(c ? `/v1/dse/historical?start=${HIST_START}&end=${HIST_END}&code=${enc}` : null, 3600000);
  const one = useApi<Row[]>(c ? `/v1/dse/dsexdata?symbol=${enc}` : null);
  const cseOne = useApi<Row[]>(c ? `/v1/cse/latest?symbol=${enc}` : null);
  const csi = useApi<Row[]>("/v1/cse/csi", 3600000);
  const inCsi = !!c && (csi.data ?? []).some((r) => r.stockCode === c);
  const qt = quotes(one.data)[0] ?? (c ? ctx.quotes.find((x) => x.code === c) : undefined);
  const cq = quotes(cseOne.data, true)[0];
  const allBars = bars(hist.data);
  const cut = new Date(TODAY.getTime() - (span === "1m" ? 31 : span === "3m" ? 92 : 366) * 864e5).toISOString().slice(0, 10);
  const shownBars = allBars.filter((x) => x.date >= cut);
  const s = c ? stockOf(c) : undefined;
  const h = c ? ctx.holdings.find((x) => x.code === c) : undefined;
  const price = c ? qt?.ltp || cq?.ltp || ctx.price(c) : 0;
  const range = qt && qt.high > qt.low ? (qt.ltp - qt.low) / (qt.high - qt.low) : 0.5;
  const rec = s ? iso(s.recordDate) : null;
  return (
    <Sheet
      open={!!code}
      onClose={onClose}
      title={c ?? "Stock"}
      footer={c && (s ? (
        <button type="button" className="cb-btn cb-btn-ink" onClick={() => onCalc(c)}><Coins size={16} aria-hidden="true" />Dividend calculator</button>
      ) : (
        <a className="cb-btn cb-btn-ink" href={dseLink(c)} target="_blank" rel="noreferrer">Company page on DSE <ExternalLink size={15} aria-hidden="true" /></a>
      ))}
    >
      {c && (
        <>
          <div className="cb-faint flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px]">
            {s && <span className="font-semibold text-[var(--cb-text)]">{s.name}</span>}
            {s && <span>{s.sector}</span>}
            {HALAL_CODES.has(c) ? <Badge tone="up"><ShieldCheck size={11} aria-hidden="true" />Shariah-screened</Badge> : s ? <Badge>Not on DSES</Badge> : null}
            <LiveBadge status={ctx.dseStatus} at={ctx.dseAt} />
          </div>
          <div className="flex items-end justify-between gap-3">
            <p className="text-[34px] font-semibold leading-none tracking-[-0.03em]"><Count value={price} format={tk2} duration={0.8} /></p>
            {qt && <p className="text-[14px]"><Change v={qt.change} /> ({signed(qt.pct)}%)</p>}
          </div>
          {qt && (
            <section className="grid gap-2" aria-label="Day range">
              <div className="cb-well relative h-2 rounded-full">
                <motion.span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--cb-pill)] shadow-[0_0_0_3px_var(--cb-float)]" initial={{ left: "50%" }} animate={{ left: `${range * 100}%` }} transition={{ duration: 0.8, ease: EXPO, delay: 0.2 }} />
              </div>
              <div className="cb-faint flex justify-between text-xs"><span>Low {tk2(qt.low)}</span><span>Yesterday {tk2(qt.ycp)}</span><span>High {tk2(qt.high)}</span></div>
              <dl className="m-0 mt-1 grid grid-cols-3 gap-3 text-[13px]">
                <div className="cb-well rounded-[14px] p-3"><dt className="cb-faint text-xs">Volume</dt><dd className="m-0 font-semibold">{num(qt.volume)}</dd></div>
                <div className="cb-well rounded-[14px] p-3"><dt className="cb-faint text-xs">Trades</dt><dd className="m-0 font-semibold">{num(qt.trade)}</dd></div>
                <div className="cb-well rounded-[14px] p-3"><dt className="cb-faint text-xs">Value</dt><dd className="m-0 font-semibold">৳{qt.value.toFixed(1)} mn</dd></div>
              </dl>
            </section>
          )}
          <TradePanel key={c} kind="stock" code={c} name={c} price={price} owned={h?.shares ?? 0} ctx={ctx} />
          <section className="grid gap-3 border-t border-[var(--cb-line)] pt-[18px]" aria-label="Price history">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15px] font-semibold">Price history</h3>
              <span className="ml-auto"><Segmented<"1m" | "3m" | "1y"> small label="Range" value={span} onChange={setSpan} items={[{ id: "1m", label: "1M" }, { id: "3m", label: "3M" }, { id: "1y", label: "1Y" }]} /></span>
            </div>
            {hist.loading ? <p className="cb-muted py-6 text-center text-[13px]">Loading price history…</p>
              : hist.error ? <p className="cb-muted py-6 text-center text-[13px]">Price history could not be loaded.</p>
              : allBars.length ? <PriceLine key={span} data={shownBars} />
              : <p className="cb-muted py-6 text-center text-[13px]">No DSE history for {c}.</p>}
          </section>
          <section className="grid gap-2 border-t border-[var(--cb-line)] pt-[18px]" aria-label="Other exchange and Shariah lists">
            <h3 className="text-[15px] font-semibold">CSE and Shariah lists</h3>
            <dl className="m-0 grid gap-1.5 text-[13.5px]">
              <div className="flex items-center justify-between gap-2"><dt className="cb-muted">Price on CSE</dt><dd className="m-0">{cq ? <>{tk2(cq.ltp)} <span className="text-[12.5px]"><Change v={cq.pct} suffix="%" /></span></> : cseOne.loading ? "Loading…" : cseOne.error ? "Unavailable" : "Not traded on CSE"}</dd></div>
              <div className="flex items-center justify-between gap-2"><dt className="cb-muted">CSE Shariah index (CSI)</dt><dd className="m-0">{csi.loading ? "Loading…" : csi.error ? "Unavailable" : inCsi ? <Badge tone="up"><ShieldCheck size={11} aria-hidden="true" />Included</Badge> : <Badge>Not included</Badge>}</dd></div>
              <div className="flex items-center justify-between gap-2"><dt className="cb-muted">Our halal list (DSES, curated)</dt><dd className="m-0">{HALAL_CODES.has(c) ? <Badge tone="up">Yes</Badge> : <Badge>No</Badge>} <Verify /></dd></div>
            </dl>
          </section>
          {h && (
            <section className="grid gap-2 border-t border-[var(--cb-line)] pt-[18px]" aria-label="Your holding">
              <h3 className="text-[15px] font-semibold">Your holding <Badge>simulated</Badge></h3>
              <dl className="m-0 grid gap-1.5 text-[13.5px]">
                <div className="cb-muted flex justify-between"><dt>Shares</dt><dd className="m-0">{fmtShares(h.shares)}</dd></div>
                <div className="cb-muted flex justify-between"><dt>Average cost</dt><dd className="m-0">{tk2(h.avgCost)}</dd></div>
                <div className="cb-muted flex justify-between"><dt>Value now</dt><dd className="m-0">{tk(h.shares * price)}</dd></div>
                <div className="flex justify-between border-t border-dashed border-[var(--cb-line-2)] pt-2 font-semibold"><dt>Gain</dt><dd className={`m-0 ${price >= h.avgCost ? "text-[var(--cb-up)]" : "text-[var(--cb-down)]"}`}>{price >= h.avgCost ? "+" : "−"}{tk(Math.abs(h.shares * (price - h.avgCost)))}</dd></div>
              </dl>
            </section>
          )}
          {s && rec && (
            <section className="grid gap-3 border-t border-[var(--cb-line)] pt-[18px]" aria-label="Dividends">
              <h3 className="flex items-center gap-2 text-[15px] font-semibold">Dividends <Verify /></h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="cb-well rounded-[14px] p-3.5"><h4 className="cb-faint mb-1 text-xs font-semibold">Latest declared</h4><p className="text-[13px]"><b className="text-[18px]">{s.cash}% cash</b><br /><span className="cb-muted">= {tk2((s.face * s.cash) / 100)} a share</span></p></div>
                <div className="cb-well rounded-[14px] p-3.5"><h4 className="cb-faint mb-1 text-xs font-semibold">Record date</h4><p className="text-[13px]"><b className="text-[18px]">{fmtDate(rec)}</b><br /><span className="cb-muted">{daysBetween(TODAY, rec) >= 0 ? `in ${daysBetween(TODAY, rec)} days` : "passed"}</span></p></div>
              </div>
              <div className="flex h-24 items-end gap-2" aria-label="Cash dividend history, % of face value" role="img">
                {s.history.map((y, i) => (
                  <span key={y.year} className="grid flex-1 justify-items-center gap-1">
                    <span className="cb-faint text-[11px]">{y.cash}%</span>
                    <span className="cb-well relative h-14 w-full overflow-hidden rounded-[8px]">
                      <motion.span className="absolute inset-0 rounded-[8px]" style={{ background: i === s.history.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)" }} initial={{ y: "100%" }} animate={{ y: `${fillY(y.cash, Math.max(...s.history.map((x) => x.cash)) * 1.05)}%` }} transition={{ duration: 0.9, ease: EXPO, delay: 0.2 + i * 0.06 }} />
                    </span>
                    <span className="cb-faint text-[11px]">{y.year}</span>
                  </span>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </Sheet>
  );
}

/* =========================================================================
   L1 Dividend calculator
   ========================================================================= */
type CalcMode = "shares" | "amount" | "holding";
function CalculatorView({ ctx, code, setCode, setTin }: { ctx: Ctx; code: string; setCode: (c: string) => void; setTin: (v: boolean) => void }) {
  const s = stockOf(code) ?? STOCKS[0]!;
  const h = ctx.holdings.find((x) => x.code === s.code);
  const [mode, setMode] = useState<CalcMode>(h ? "holding" : "shares");
  const [shares, setShares] = useState(100);
  const [amount, setAmount] = useState(10000);
  const price = ctx.price(s.code);
  const n = mode === "shares" ? shares : mode === "amount" ? Math.floor(amount / (price || 1)) : h?.shares ?? 0;
  const r = dividendCalc(s, n, price, ctx.tin);
  const rec = iso(s.recordDate);
  const days = daysBetween(TODAY, rec);
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <Land i={0} className="cb-pane grid content-start gap-[18px] p-5 max-sm:p-4" label="Inputs">
        <PaneHead title="Your stock" info="Dividend % and record dates are curated by us (the API has no dividend data)."><span className="ml-auto"><Verify /></span></PaneHead>
        <Field label="Stock">
          <select className={INPUT} value={s.code} onChange={(e) => { setCode(e.target.value); if (!ctx.holdings.some((x) => x.code === e.target.value) && mode === "holding") setMode("shares"); }}>
            {STOCKS.map((x) => <option key={x.code} value={x.code}>{x.code} · {x.name}</option>)}
          </select>
        </Field>
        <div className="grid gap-1.5">
          <span className="cb-muted text-[12.5px] font-semibold">Calculate from</span>
          <div><Segmented<CalcMode> label="Calculate from" value={mode} onChange={setMode} items={[{ id: "shares", label: "Shares" }, { id: "amount", label: "Amount" }, ...(h ? [{ id: "holding" as const, label: "My holding" }] : [])]} /></div>
        </div>
        {mode === "shares" && <NumIn label="Number of shares" value={shares} onChange={(v) => setShares(Math.floor(v))} min={0} max={1000000} />}
        {mode === "amount" && <NumIn label="Amount to invest" prefix="৳" value={amount} onChange={setAmount} min={0} step={500} hint={`Buys ${num(n)} shares at ${tk2(price)}`} />}
        {mode === "holding" && h && <p className="cb-well rounded-[14px] p-3.5 text-[13px]">You hold <b>{fmtShares(h.shares)} shares</b> of {s.code} in the simulated portfolio.</p>}
        <div className="border-t border-[var(--cb-line)] pt-4">
          <Row title="I have a TIN" desc={`Tax withheld on cash dividends: ${Math.round(TAX.withTin * 100)}% with a TIN, ${Math.round(TAX.noTin * 100)}% without.`}>
            <Switch on={ctx.tin} onChange={setTin} label="I have a TIN" />
          </Row>
        </div>
        <p className="cb-faint text-[12px]">DSE dividends are declared as a % of the face value (৳{s.face}), not of the price. Tax rates <Verify /></p>
      </Land>

      <Land i={1} className="cb-ocean grid content-start gap-4 p-5 max-sm:p-4" label="Result">
        <header className="flex min-h-8 flex-wrap items-center gap-2"><h2 className="text-[15px] font-semibold">Expected dividend</h2><span className="cb-muted text-[12.5px]">{num(n)} shares of {s.code} · {s.cash}% cash{s.bonus ? ` · ${s.bonus}% stock` : ""}</span></header>
        <div>
          <p className="text-[44px] font-semibold leading-none tracking-[-0.035em] max-sm:text-[36px]"><Count value={r.net} format={tk2} duration={0.9} /></p>
          <p className="cb-muted mt-2 text-[13px]">in your wallet after tax</p>
        </div>
        <dl className="m-0 grid gap-2 text-[13.5px]">
          <div className="flex justify-between"><dt className="cb-muted">Cash per share</dt><dd className="m-0">৳{s.face} × {s.cash}% = <b>{tk2(r.perShare)}</b></dd></div>
          <div className="flex justify-between"><dt className="cb-muted">Gross dividend</dt><dd className="m-0 font-semibold">{tk2(r.gross)}</dd></div>
          <div className="flex justify-between"><dt className="cb-muted">Tax withheld ({Math.round(r.rate * 100)}%)</dt><dd className="m-0 font-semibold">−{tk2(r.tax)}</dd></div>
          <div className="flex justify-between"><dt className="cb-muted">Bonus shares</dt><dd className="m-0 font-semibold">{r.bonusShares ? r.bonusShares.toFixed(2) : "None"}</dd></div>
          <div className="flex justify-between border-t border-dashed border-[var(--cb-line-2)] pt-2"><dt className="cb-muted">Dividend yield at {tk2(price)}</dt><dd className="m-0 font-semibold">{pct(r.yield, 2)}</dd></div>
        </dl>
        <div className="cb-well flex items-center gap-3 rounded-[16px] p-3.5">
          <CalendarDays size={20} aria-hidden="true" className="flex-none" />
          <p className="text-[13px]">{days >= 0 ? <>Hold the shares by the record date, <b>{fmtDate(rec)}</b> ({days} days).</> : <>The record date passed on <b>{fmtDate(rec)}</b>. This is next year&apos;s estimate at the same rate.</>}</p>
        </div>
        <div className="grid gap-2">
          <h3 className="text-[13px] font-semibold">Cash dividend history (% of face value)</h3>
          <div className="flex h-20 items-end gap-2">
            {s.history.map((y, i) => (
              <span key={`${s.code}-${y.year}`} className="grid flex-1 justify-items-center gap-1">
                <span className="cb-muted text-[11px]">{y.cash}%</span>
                <span className="cb-well relative h-10 w-full overflow-hidden rounded-[8px]">
                  <motion.span className="absolute inset-0 rounded-[8px]" style={{ background: i === s.history.length - 1 ? "var(--cb-c1)" : "var(--cb-c2)" }} initial={{ y: "100%" }} animate={{ y: `${fillY(y.cash, Math.max(...s.history.map((x) => x.cash)) * 1.05)}%` }} transition={{ duration: 0.9, ease: EXPO, delay: 0.2 + i * 0.06 }} />
                </span>
                <span className="cb-muted text-[11px]">{y.year}</span>
              </span>
            ))}
          </div>
        </div>
      </Land>
    </div>
  );
}

/* =========================================================================
   L2 Reinvesting
   ========================================================================= */
function ReinvestView({ ctx, setMode, rollover, setRollover }: {
  ctx: Ctx; setMode: (code: string, m: Mode) => void; rollover: Record<string, boolean>; setRollover: (id: string, v: boolean) => void;
}) {
  const [growth, setGrowth] = useState(5);
  const [years, setYears] = useState<"5" | "10" | "15">("10");
  const pf = portfolio(ctx, ctx.holdings);
  const tax = taxRate(ctx.tin);
  const netYearly = pf.rows.reduce((a, r) => a + r.yearly * (1 - tax) * (r.s?.halal ? 1 - ctx.ratioOf(r.code) : 1), 0);
  const y = pf.stockValue ? netYearly / pf.stockValue : 0;
  const N = Number(years);
  const c = compound(pf.stockValue, y, growth / 100, N);
  const endW = c.withR[N] ?? 0, endWo = c.without[N] ?? 0, paid = c.cash[N] ?? 0;
  const hi = Math.max(endW, endWo + paid, 1);
  const line = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${(i / N) * 300} ${100 - (v / hi) * 92}`).join(" ");
  const ledger = payments("cur", ctx.holdings).filter((p) => !p.expected && ctx.modes[p.code] === "reinvest").map((p, i) => {
    const s = stockOf(p.code);
    const net = p.gross * (1 - tax);
    const purify = s?.halal ? p.gross * ctx.ratioOf(p.code) : 0;
    return { id: `RI-${YEAR}-${String(i + 1).padStart(3, "0")}`, ref: `DV-${p.code}-${MONTHS[p.month]}`, code: p.code, month: p.month, amount: net - purify, units: (net - purify) / (ctx.price(p.code) || 1), purify };
  }).sort((a, b) => b.month - a.month);
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Land i={0} className="cb-pane overflow-hidden" label="Dividend settings">
          <div className="p-5 pb-2 max-sm:p-4 max-sm:pb-1"><PaneHead title="When a dividend arrives" info="Reinvest buys more of the same stock with fractional units. Halal holdings are purified first." /></div>
          <ul className="m-0 grid list-none p-0">
            {pf.rows.map((r) => (
              <li key={r.code} className="flex flex-wrap items-center gap-3 border-t border-[var(--cb-line)] px-5 py-3 max-sm:px-4">
                {stockAvatar(r.code, 32)}
                <span className="grid min-w-0 flex-1 basis-[150px]">
                  <b className="flex items-center gap-1.5 font-semibold">{r.code}{r.s?.halal && <ShieldCheck size={13} aria-label="Shariah-screened" className="text-[var(--cb-up)]" />}</b>
                  <small className="cb-faint text-[12px]">{tk(r.yearly)} a year{r.s?.halal && ctx.modes[r.code] === "reinvest" ? ` · purify ${pct(ctx.ratioOf(r.code))} first` : ""}</small>
                </span>
                <Segmented<Mode> small label={`${r.code}: dividend goes to`} items={MODES} value={ctx.modes[r.code] ?? "wallet"} onChange={(m) => { setMode(r.code, m); ctx.toast(`${r.code} dividends: ${m === "reinvest" ? "reinvest" : m === "wallet" ? "pay to wallet" : "send to Hajj goal"}`); }} />
              </li>
            ))}
            {ctx.bonds.map((h) => ({ ...h, name: bondOf(h.bondId)?.name ?? h.bondId, halal: !!bondOf(h.bondId)?.halal })).map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 border-t border-[var(--cb-line)] px-5 py-3 max-sm:px-4">
                <span className="cb-thumb h-8 w-8 rounded-[10px] text-[11px]" style={{ ["--h" as string]: String(hueOf(b.id)) } as CSSProperties} aria-hidden="true">{b.halal ? "SK" : "TB"}</span>
                <span className="grid min-w-0 flex-1 basis-[150px]"><b className="font-semibold">{b.name}</b><small className="cb-faint text-[12px]">{tk(b.amount)} at {pct(b.rate)} · matures {fmtDate(iso(b.maturity))}</small></span>
                <Segmented small label={`${b.name}: at maturity`} items={[{ id: "roll", label: "Roll over" }, { id: "out", label: "Pay out" }]} value={rollover[b.id] ? "roll" : "out"} onChange={(v) => { setRollover(b.id, v === "roll"); ctx.toast(`${b.name}: ${v === "roll" ? "roll over at maturity" : "pay out to wallet"}`); }} />
              </li>
            ))}
          </ul>
        </Land>

        <Land i={1} className="cb-ocean grid content-start gap-4 p-5 max-sm:p-4" label="Compounding">
          <header className="flex min-h-8 flex-wrap items-center gap-2"><h2 className="text-[15px] font-semibold">Reinvesting over time</h2>
            <span className="ml-auto"><Segmented<"5" | "10" | "15"> small label="Years" value={years} onChange={setYears} items={[{ id: "5", label: "5 yr" }, { id: "10", label: "10 yr" }, { id: "15", label: "15 yr" }]} /></span>
          </header>
          <div className="grid grid-cols-2 gap-3">
            <div><p className="cb-muted text-[12.5px]">With reinvesting</p><p className="text-[26px] font-semibold tracking-[-0.025em]"><Count value={endW} format={tk} /></p></div>
            <div><p className="cb-muted text-[12.5px]">Without</p><p className="text-[26px] font-semibold tracking-[-0.025em]"><Count value={endWo + paid} format={tk} /></p><p className="cb-faint text-[11.5px]">{tk(endWo)} + {tk(paid)} paid out</p></div>
          </div>
          <svg viewBox="0 0 300 100" preserveAspectRatio="none" className="h-[150px] w-full overflow-visible" role="img" aria-label={`With reinvesting ${tk(endW)}, without ${tk(endWo + paid)} after ${N} years`}>
            {[0, 1, 2, 3].map((i) => <line key={i} x1="0" x2="300" y1={8 + i * 30.7} y2={8 + i * 30.7} strokeDasharray="3 4" vectorEffect="non-scaling-stroke" style={{ stroke: "var(--cb-line-2)" }} />)}
            <motion.path key={`wo-${years}-${growth}`} d={line(c.without.map((v, i) => v + (c.cash[i] ?? 0)))} fill="none" strokeWidth={2} strokeDasharray="5 5" vectorEffect="non-scaling-stroke" style={{ stroke: "var(--cb-c2)" }} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: IN_OUT }} />
            <motion.path key={`w-${years}-${growth}`} d={line(c.withR)} fill="none" strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ stroke: "var(--cb-c1)" }} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.3, ease: IN_OUT, delay: 0.15 }} />
          </svg>
          <div className="cb-muted flex gap-4 text-[12px]"><span className="flex items-center gap-1.5"><i className="h-[3px] w-4 rounded bg-[var(--cb-c1)]" />Reinvest</span><span className="flex items-center gap-1.5"><i className="h-[2px] w-4 rounded border-t-2 border-dashed border-[var(--cb-c2)]" />Take cash</span></div>
          <div className="grid grid-cols-2 gap-3">
            <NumIn label="Price growth a year" suffix="%" value={growth} onChange={setGrowth} min={-10} max={20} step={0.5} />
            <div className="grid content-end gap-1 pb-1 text-[12px]"><span className="cb-muted">Dividend yield after tax{ctx.tin ? "" : " (no TIN)"} and purification</span><b className="text-[15px]">{pct(y, 2)}</b></div>
          </div>
          <p className="cb-muted text-[11.5px]">Assumptions: starts from today&apos;s stock value ({tk(pf.stockValue)}), no new deposits, dividends stay at today&apos;s rate, price grows {growth}% a year. Illustration only, not a forecast.</p>
        </Land>
      </div>

      <Land i={2} className="cb-pane overflow-hidden" label="Reinvestment ledger">
        <div className="p-5 pb-3 max-sm:p-4"><PaneHead title="Reinvestment ledger" info="Each reinvestment is its own entry, linked to the dividend it came from."><span className="cb-faint text-[12.5px]">{YEAR}, simulated</span></PaneHead></div>
        <div className="cb-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead><tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
              <th scope="col" className="border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3.5 font-semibold">Entry</th>
              <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">From dividend</th>
              <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold max-sm:hidden">Purified</th>
              <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">Reinvested</th>
              <th scope="col" className="border-b border-[var(--cb-line)] py-2.5 pl-3.5 pr-5 text-right font-semibold max-md:hidden">Units bought</th>
            </tr></thead>
            <tbody>
              {ledger.map((e) => (
                <tr key={e.id} className="cb-row border-b border-[var(--cb-line)] last:border-b-0">
                  <td className="h-[48px] whitespace-nowrap py-1.5 pl-5 pr-3.5 font-semibold">{e.id}</td>
                  <td className="cb-muted whitespace-nowrap px-3.5 py-1.5">{e.ref} <span className="cb-faint">· {MONTHS[e.month]} {YEAR}</span></td>
                  <td className="cb-muted whitespace-nowrap px-3.5 py-1.5 text-right max-sm:hidden">{e.purify ? tk2(e.purify) : "—"}</td>
                  <td className="whitespace-nowrap px-3.5 py-1.5 text-right font-semibold">{tk2(e.amount)}</td>
                  <td className="whitespace-nowrap py-1.5 pl-3.5 pr-5 text-right max-md:hidden">{e.units.toFixed(3)} {e.code}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!ledger.length && <p className="cb-muted px-5 py-10 text-center">No reinvestments yet. Set a holding to Reinvest above.</p>}
        </div>
      </Land>
    </div>
  );
}

/* =========================================================================
   L3 Purification
   ========================================================================= */
function PurifyView({ ctx, setRatio, given, toggleGiven }: { ctx: Ctx; setRatio: (code: string, r: number | null) => void; given: Set<string>; toggleGiven: (id: string, amount: number) => void }) {
  const rows = payments("cur", ctx.holdings).filter((p) => HALAL_CODES.has(p.code)).map((p) => {
    const ratio = ctx.ratioOf(p.code);
    const id = `${p.code}-${p.month}`;
    return { ...p, id, ratio, give: p.gross * ratio, net: p.gross * (1 - ratio), manual: ctx.ratios[p.code] !== undefined };
  }).sort((a, b) => a.month - b.month);
  const paid = rows.filter((r) => !r.expected);
  const received = paid.reduce((a, r) => a + r.gross, 0);
  const toGive = paid.reduce((a, r) => a + r.give, 0);
  const givenSum = paid.filter((r) => given.has(r.id)).reduce((a, r) => a + r.give, 0);
  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Purification totals" className="grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4">
        <Stat i={0} tone label={`Halal dividends ${YEAR}`} value={received} format={tk2} meta={`${paid.length} payments, before tax`} />
        <Stat i={1} label="To give away" value={toGive} format={tk2} meta="the non-halal part" />
        <Stat i={2} label="Yours to keep" value={received - toGive} format={tk2} meta="before tax" />
        <Stat i={3} label="Given so far" value={givenSum} format={tk2} meta={`${tk2(Math.max(0, toGive - givenSum))} still due`}>
          <Progress value={toGive ? givenSum / toGive : 0} label="Purification given" />
        </Stat>
      </section>
      <Land i={4} className="cb-pane overflow-hidden" label="Purification record">
        <div className="p-5 pb-3 max-sm:p-4">
          <PaneHead title="Purification record" info="Amount to give away = dividend × (company's non-halal income ÷ total income). Ratios are curated by us; type your own to override.">
            <span className="ml-auto"><Verify /></span>
          </PaneHead>
          <p className="cb-faint text-[12.5px]">Formula: dividend × (non-halal income ÷ total income). Change a ratio to use your own figure; clear it to go back to ours.</p>
        </div>
        <div className="cb-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead><tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
              <th scope="col" className="border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3.5 font-semibold">Dividend</th>
              <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">Received</th>
              <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">Non-halal ratio</th>
              <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">Give away</th>
              <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold max-md:hidden">Net</th>
              <th scope="col" className="border-b border-[var(--cb-line)] py-2.5 pl-3.5 pr-5 font-semibold">Given</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={`cb-row border-b border-[var(--cb-line)] last:border-b-0 ${r.expected ? "opacity-60" : ""}`}>
                  <td className="h-[56px] whitespace-nowrap py-1.5 pl-5 pr-3.5">
                    <span className="flex items-center gap-2.5">{stockAvatar(r.code)}<span><b className="block font-semibold">{r.code}</b><small className="cb-faint text-xs">{MONTHS[r.month]} {YEAR}{r.expected ? " · expected" : ""}</small></span></span>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-1.5 text-right">{tk2(r.gross)}</td>
                  <td className="whitespace-nowrap px-3.5 py-1.5">
                    <span className="flex items-center gap-2">
                      <label className="relative w-[92px]">
                        <span className="sr-only">Non-halal ratio for {r.code}, percent</span>
                        <input className={`${INPUT} h-9 pr-7 text-[13px]`} type="number" min={0} max={100} step={0.1} value={pctIn(r.ratio)}
                          onChange={(e) => { const x = parseFloat(e.target.value); setRatio(r.code, Number.isFinite(x) ? Math.min(100, Math.max(0, x)) / 100 : null); }} />
                        <span className="cb-faint pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px]">%</span>
                      </label>
                      {r.manual ? <button type="button" className="text-[11px] font-semibold underline" onClick={() => setRatio(r.code, null)}>Manual · reset</button> : <Badge>Curated</Badge>}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-1.5 text-right font-semibold">{tk2(r.give)}</td>
                  <td className="cb-muted whitespace-nowrap px-3.5 py-1.5 text-right max-md:hidden">{tk2(r.net)}</td>
                  <td className="whitespace-nowrap py-1.5 pl-3.5 pr-5">
                    {r.expected ? <span className="cb-faint text-[12px]">Not paid yet</span> : (
                      <button type="button" role="checkbox" aria-checked={given.has(r.id)} aria-label={`Mark ${r.code} ${MONTHS[r.month]} purification as given`}
                        onClick={() => { toggleGiven(r.id, r.give); ctx.toast(given.has(r.id) ? `${r.code}: marked as not given` : `${r.code}: ${tk2(r.give)} marked as given`); }}
                        className={`grid h-7 w-7 place-items-center rounded-full transition-colors ${given.has(r.id) ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "shadow-[inset_0_0_0_1.5px_var(--cb-line-2)] hover:bg-[var(--cb-well)]"}`}>
                        {given.has(r.id) && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Land>
    </div>
  );
}

/* =========================================================================
   L4 Hajj / Umrah planner
   ========================================================================= */
function HajjView({ plan, setPlan, toast }: { plan: HajjPlan; setPlan: (p: HajjPlan) => void; toast: (t: string) => void }) {
  const r = hajjNumbers(plan);
  const set = <K extends keyof HajjPlan>(k: K, v: HajjPlan[K]) => setPlan({ ...plan, [k]: v });
  const years = Array.from({ length: 8 }, (_, i) => YEAR + 1 + i);
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <Land i={0} className="cb-pane grid content-start gap-[18px] p-5 max-sm:p-4" label="Plan">
        <PaneHead title="Your trip" info="Package costs are the 2025 announcements by the Ministry of Religious Affairs." />
        <div className="flex flex-wrap gap-3">
          <Segmented<"hajj" | "umrah"> label="Trip" value={plan.trip} onChange={(v) => set("trip", v)} items={[{ id: "hajj", label: "Hajj" }, { id: "umrah", label: "Umrah" }]} />
          {plan.trip === "hajj" && <Segmented<"govt" | "private"> label="Package" value={plan.pkg} onChange={(v) => set("pkg", v)} items={[{ id: "govt", label: "Government" }, { id: "private", label: "Private" }]} />}
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Target year">
            <select className={INPUT} value={plan.year} onChange={(e) => set("year", Number(e.target.value))}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </Field>
          <div className="grid gap-1.5">
            <span className="cb-muted text-[12.5px] font-semibold">People</span>
            <span className="flex h-10 items-center gap-1 rounded-[14px] bg-[var(--cb-glass-2)] px-1 shadow-[inset_0_0_0_1px_var(--cb-line-2)]">
              <button type="button" aria-label="One fewer person" className="grid h-8 w-8 place-items-center rounded-full hover:bg-[var(--cb-well)]" onClick={() => set("people", Math.max(1, plan.people - 1))}><Minus size={15} aria-hidden="true" /></button>
              <b className="flex-1 text-center" aria-live="polite">{plan.people}</b>
              <button type="button" aria-label="One more person" className="grid h-8 w-8 place-items-center rounded-full hover:bg-[var(--cb-well)]" onClick={() => set("people", Math.min(8, plan.people + 1))}><Plus size={15} aria-hidden="true" /></button>
            </span>
          </div>
          <NumIn label="Cost rises each year" suffix="%" value={pctIn(plan.increase)} onChange={(v) => set("increase", v / 100)} min={0} max={30} step={0.5} hint="You can change this" />
          <NumIn label="Saved so far" prefix="৳" value={plan.saved} onChange={(v) => set("saved", v)} step={1000} />
          <NumIn label="You save each month" prefix="৳" value={plan.monthly} onChange={(v) => set("monthly", v)} step={500} />
        </div>
        <p className="cb-faint text-[12px]">Starting cost: {tk(r.base)} per person ({HAJJ_BASE_YEAR}{plan.trip === "hajj" ? `, ${plan.pkg === "govt" ? "government" : "private"} package` : ", typical private package"}) <Verify /></p>
      </Land>

      <Land i={1} className="cb-ocean grid content-start gap-4 p-5 max-sm:p-4" label="Target">
        <header className="flex min-h-8 items-center"><h2 className="text-[15px] font-semibold">{plan.trip === "hajj" ? "Hajj" : "Umrah"} {plan.year} for {plan.people}</h2></header>
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
          <div className="grid gap-1">
            <p className="cb-muted text-[12.5px]">Save each month</p>
            <p className="text-[40px] font-semibold leading-none tracking-[-0.035em] max-sm:text-[34px]"><Count value={r.need} format={tk} /></p>
            <p className="cb-muted mt-1.5 text-[12.5px]">for {r.months} months, to reach {tk(r.target)} by {MONTHS[r.by.getUTCMonth()]} {plan.year}</p>
          </div>
          <Gauge score={Math.round(r.funded * 100)} label="Funded" caption="% funded" />
        </div>
        <Progress value={r.funded} label="Saved against target" />
        <AnimatePresence mode="wait" initial={false}>
          {r.behind ? (
            <motion.div key="behind" className="flex flex-wrap items-center gap-3 rounded-[16px] bg-[var(--cb-warn-soft)] p-3.5 text-[var(--cb-warn)]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              <TriangleAlert size={18} aria-hidden="true" />
              <p className="min-w-0 flex-1 text-[13px] font-semibold">Behind schedule: {tk(plan.monthly)} a month falls short by {tk(r.need - plan.monthly)}.</p>
              <button type="button" className="cb-btn cb-btn-sm" onClick={() => { setPlan({ ...plan, monthly: Math.ceil(r.need / 100) * 100 }); toast(`Monthly saving set to ${tk(Math.ceil(r.need / 100) * 100)}`); }}>Save {tk(Math.ceil(r.need / 100) * 100)} a month</button>
            </motion.div>
          ) : (
            <motion.div key="ok" className="flex items-center gap-3 rounded-[16px] bg-[var(--cb-up-soft)] p-3.5 text-[var(--cb-up)]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              <Check size={18} aria-hidden="true" /><p className="text-[13px] font-semibold">On track: {tk(plan.monthly)} a month covers it.</p>
            </motion.div>
          )}
        </AnimatePresence>
        <ol className="m-0 grid list-none gap-2.5 p-0">
          {plan.trip === "hajj" && (
            <li className="flex items-center gap-3"><span className={`grid h-7 w-7 flex-none place-items-center rounded-full ${r.prereg ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "shadow-[inset_0_0_0_1.5px_var(--cb-line-2)]"}`}>{r.prereg ? <Check size={14} aria-hidden="true" /> : "1"}</span><span className="text-[13px]">Pre-registration deposit: {tk(PREREG * plan.people)} <Verify /></span></li>
          )}
          <li className="flex items-center gap-3"><span className="grid h-7 w-7 flex-none place-items-center rounded-full shadow-[inset_0_0_0_1.5px_var(--cb-line-2)]">{plan.trip === "hajj" ? "2" : "1"}</span><span className="text-[13px]">Fully funded: {tk(r.target)} by {MONTHS[r.by.getUTCMonth()]} {plan.year}</span></li>
        </ol>
        <div className="cb-well grid gap-1.5 rounded-[16px] p-3.5 text-[13px]">
          <b className="flex items-center gap-2"><ShieldCheck size={16} aria-hidden="true" />Halal plan: Govt. Sukuk and the halal basket</b>
          <span className="cb-muted text-[12.5px]">Target = cost × (1 + {pctIn(plan.increase)}%)^{r.years} × {plan.people}. Returns on your savings aren&apos;t counted, so the monthly figure is on the safe side.</span>
        </div>
      </Land>
    </div>
  );
}

/* =========================================================================
   L5 Qurbani goal
   ========================================================================= */
const SAFES: { id: Safe; label: string; desc: string }[] = [
  { id: "tbill", label: "T-bills", desc: "Government, 91 to 364 days" },
  { id: "sukuk", label: "Govt. Sukuk", desc: "Shariah-compliant, low risk" },
  { id: "basket", label: "Liquid bond basket", desc: "Pooled bonds, from ৳100" },
];
function QurbaniView({ plan, setPlan, toast }: { plan: QurbaniPlan; setPlan: (p: QurbaniPlan) => void; toast: (t: string) => void }) {
  const eid = useMemo(() => nextEidAdha(TODAY), []);
  const payout = new Date(eid.getTime() - 7 * 864e5);
  const days = daysBetween(TODAY, eid);
  const months = monthsBetween(TODAY, payout);
  const need = Math.max(0, (plan.price - plan.saved) / months);
  const set = <K extends keyof QurbaniPlan>(k: K, v: QurbaniPlan[K]) => setPlan({ ...plan, [k]: v });
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <Land i={0} className="cb-pane grid content-start gap-[18px] p-5 max-sm:p-4" label="Plan">
        <PaneHead title="Your Qurbani" />
        <Segmented<Animal> label="Animal" value={plan.animal} onChange={(a) => setPlan({ ...plan, animal: a, price: ANIMALS.find((x) => x.id === a)?.price ?? plan.price })} items={ANIMALS.map((a) => ({ id: a.id, label: a.label }))} />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <NumIn label="Expected price" prefix="৳" value={plan.price} onChange={(v) => set("price", v)} step={1000} hint="Your own estimate for this year" />
          <NumIn label="Saved so far" prefix="৳" value={plan.saved} onChange={(v) => set("saved", v)} step={500} />
        </div>
        <div className="grid gap-2">
          <span className="cb-muted text-[12.5px] font-semibold">Where the money waits</span>
          <div role="radiogroup" aria-label="Where the money waits" className="grid gap-2 sm:grid-cols-2">
            {SAFES.map((o) => {
              const on = plan.instrument === o.id;
              return (
                <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => set("instrument", o.id)}
                  className={`grid gap-0.5 rounded-[14px] p-3 text-left transition-[background-color,box-shadow] ${on ? "bg-[var(--cb-glass-3)] shadow-[inset_0_0_0_1.5px_var(--cb-text)]" : "bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:bg-[var(--cb-glass-3)]"}`}>
                  <b className="flex items-center justify-between text-[13.5px] font-semibold">{o.label}{on && <Check size={14} aria-hidden="true" />}</b>
                  <small className="cb-faint text-[12px]">{o.desc}</small>
                </button>
              );
            })}
            <span className="grid cursor-not-allowed gap-0.5 rounded-[14px] p-3 opacity-60 shadow-[inset_0_0_0_1px_var(--cb-line)]" aria-disabled="true">
              <b className="flex items-center justify-between text-[13.5px] font-semibold">Stocks <Lock size={13} aria-hidden="true" /></b>
              <small className="cb-faint text-[12px]">Not allowed: under a year away</small>
            </span>
          </div>
        </div>
      </Land>

      <Land i={1} className="cb-ocean grid content-start gap-4 p-5 max-sm:p-4" label="Target">
        <header className="flex min-h-8 items-center gap-2"><h2 className="text-[15px] font-semibold">Eid-ul-Adha {eid.getUTCFullYear()}</h2></header>
        <div className="cb-well flex items-center gap-3 rounded-[16px] p-3.5">
          <CalendarDays size={22} aria-hidden="true" className="flex-none" />
          <p className="text-[13px]">About <b>{fmtDate(eid)}</b>, ±1 day (moon sighting in Bangladesh). That&apos;s {days} days away.</p>
        </div>
        <div>
          <p className="cb-muted text-[12.5px]">Save each month</p>
          <p className="text-[40px] font-semibold leading-none tracking-[-0.035em] max-sm:text-[34px]"><Count value={need} format={tk} /></p>
          <p className="cb-muted mt-1.5 text-[12.5px]">for {months} months · {ANIMALS.find((a) => a.id === plan.animal)?.note}</p>
        </div>
        <Progress value={plan.price ? plan.saved / plan.price : 0} label="Saved against price" />
        <p className="cb-muted text-[12.5px]">{tk(plan.saved)} of {tk(plan.price)} saved</p>
        <ol className="m-0 grid list-none gap-2.5 p-0 text-[13px]">
          <li className="flex items-center gap-3"><span className="grid h-7 w-7 flex-none place-items-center rounded-full shadow-[inset_0_0_0_1.5px_var(--cb-line-2)]">1</span>Pays out to your wallet on {fmtDate(payout)}, a week before Eid</li>
          <li className="flex items-center gap-3"><span className="grid h-7 w-7 flex-none place-items-center rounded-full shadow-[inset_0_0_0_1.5px_var(--cb-line-2)]">2</span><Repeat size={14} aria-hidden="true" />Then starts again for Eid {eid.getUTCFullYear() + 1}</li>
        </ol>
        <button type="button" className="cb-btn justify-self-start" onClick={() => toast(`Qurbani plan saved: ${tk(need)} a month in ${SAFES.find((s) => s.id === plan.instrument)?.label}`)}>Save plan</button>
      </Land>
    </div>
  );
}

/* =========================================================================
   L6 Forex
   ========================================================================= */
const MAIN_FX = ["USD", "SAR", "AED", "MYR"];
function ForexView() {
  const [sel, setSel] = useState("SAR");
  const [amount, setAmount] = useState(500);
  const [toBdt, setToBdt] = useState(true);
  const fx = FX.find((f) => f.code === sel) ?? FX[0]!;
  const day = (f: typeof fx) => { const h = f.history; const a = h[h.length - 2] ?? f.rate; return (f.rate - a) / a; };
  const lo = Math.min(...fx.history), hi = Math.max(...fx.history);
  const sc = niceScale(lo, hi, false);
  const labels = fx.history.map((_, i) => { const d = new Date(TODAY.getTime() - (fx.history.length - 1 - i) * 864e5); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; });
  const result = toBdt ? amount * fx.rate : amount / fx.rate;
  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Main remittance currencies" className="grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4">
        {MAIN_FX.map((c, i) => {
          const f = FX.find((x) => x.code === c)!;
          return <Stat key={c} i={i} tone={i === 0} label={`1 ${c}`} value={f.rate} format={tk2} meta={<><Change v={day(f) * 100} suffix="%" /> today · {f.name}</>} />;
        })}
      </section>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="warn"><TriangleAlert size={11} aria-hidden="true" />Sample rates</Badge>
        <span className="cb-faint text-[12.5px]">Source to connect: Bangladesh Bank official rates. Times will show here once the feed is live.</span>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)]">
        <Land i={1} className="cb-pane overflow-hidden" label="All currencies">
          <div className="p-5 pb-2 max-sm:p-4"><PaneHead title="Against the taka" info="Mid rates, 1 unit of each currency in BDT." /></div>
          <ul className="m-0 grid list-none p-0">
            {FX.map((f) => (
              <li key={f.code}>
                <button type="button" aria-pressed={sel === f.code} onClick={() => setSel(f.code)}
                  className={`cb-row flex w-full items-center gap-3 border-t border-[var(--cb-line)] px-5 py-2.5 text-left max-sm:px-4 ${sel === f.code ? "bg-[var(--cb-surface-2)]" : ""}`}>
                  <Avatar m={{ initials: f.code.slice(0, 2), name: f.code, hue: f.hue }} size={30} />
                  <span className="grid min-w-0 flex-1"><b className="font-semibold">{f.code}</b><small className="cb-faint truncate text-xs">{f.name}</small></span>
                  <span className="grid justify-items-end"><b className="font-semibold">{tk2(f.rate)}</b><small className="text-xs"><Change v={day(f) * 100} suffix="%" /></small></span>
                  {sel === f.code && <span className="h-6 w-1 rounded-full bg-[var(--cb-primary)]" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        </Land>
        <div className="grid content-start gap-4">
          <Land i={2} className="cb-ocean grid gap-4 p-5 max-sm:p-4" label="Converter">
            <header className="flex min-h-8 items-center"><h2 className="text-[15px] font-semibold">Converter</h2></header>
            <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <NumIn label={toBdt ? fx.code : "BDT"} value={amount} onChange={setAmount} step={toBdt ? 50 : 1000} />
              <button type="button" aria-label="Swap direction" className="cb-btn h-10 w-10 p-0" onClick={() => { setToBdt((v) => !v); setAmount(Math.round(result)); }}><ArrowLeftRight size={16} aria-hidden="true" /></button>
              <Field label="Currency">
                <select className={INPUT} value={sel} onChange={(e) => setSel(e.target.value)}>{FX.map((f) => <option key={f.code} value={f.code}>{f.code} · {f.name}</option>)}</select>
              </Field>
            </div>
            <p className="text-[30px] font-semibold tracking-[-0.03em] max-sm:text-[24px]" aria-live="polite">
              {num(amount)} {toBdt ? fx.code : "BDT"} ≈ <Count value={result} format={(n) => (toBdt ? tk2(n) : `${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })} ${fx.code}`)} duration={0.6} />
            </p>
            <p className="cb-muted text-[12px]">At 1 {fx.code} = {tk2(fx.rate)}. Banks and exchange houses add their own margin.</p>
          </Land>
          <Land i={3} className="cb-pane p-5 max-sm:p-4" label="30-day trend">
            <PaneHead title={`${fx.code} · last 30 days`} info="Rates are cached daily, so the history builds up over time.">
              <span className="cb-faint text-[12.5px]">{tk2(lo)} – {tk2(hi)}</span>
            </PaneHead>
            <LensBars
              key={fx.code}
              data={fx.history}
              labels={labels}
              min={sc.min}
              max={sc.max}
              start={fx.history.length - 1}
              fmtAxis={(n) => n.toFixed(n >= 100 ? 0 : 1)}
              aria={`${fx.code} to taka, last 30 days`}
              sr={(i) => `${labels[i]}: ${tk2(fx.history[i] ?? 0)}`}
              tip={(i) => {
                const v = fx.history[i] ?? 0, p = fx.history[i - 1];
                const ch = p ? ((v - p) / p) * 100 : null;
                return { title: labels[i] ?? "", rows: [[`1 ${fx.code}`, tk2(v)], ["Day change", ch === null ? "—" : `${signed(ch)}%`, ch === null ? "" : ch >= 0 ? "is-up" : "is-down"]] };
              }}
            />
          </Land>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   L7 News and quarterly reports
   ========================================================================= */
type NewsTab = "all" | NewsKind;
const NEWS_TABS: { id: NewsTab; label: string }[] = [
  { id: "all", label: "All" }, { id: "psi", label: "Price-sensitive" }, { id: "quarterly", label: "Quarterly" }, { id: "dividend", label: "Dividends" }, { id: "agm", label: "AGM & record" },
];
const KIND_DOT: Record<NewsKind, string> = { psi: "var(--cb-warn)", quarterly: "var(--cb-primary)", dividend: "var(--cb-up)", agm: "var(--cb-sea)" };
const newsDate = (d: number) => fmtDate(new Date(TODAY.getTime() - d * 864e5));

function NewsView({ ctx, indices, onOpen }: { ctx: Ctx; indices: ReturnType<typeof useDse>["indices"]; onOpen: (id: string) => void }) {
  const [area, setArea] = useState<"company" | "market">("company");
  const [tab, setTab] = useState<NewsTab>("all");
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState("");
  const held = new Set(ctx.holdings.map((h) => h.code));
  const counts = useMemo(() => {
    const c: Partial<Record<NewsTab, number>> = { all: NEWS.length };
    (Object.keys(NEWS_KIND) as NewsKind[]).forEach((k) => { c[k] = NEWS.filter((n) => n.kind === k).length; });
    return c;
  }, []);
  const shown = NEWS.filter((n) => (tab === "all" || n.kind === tab) && (!mine || held.has(n.code)) && (!q.trim() || `${n.code} ${n.title}`.toLowerCase().includes(q.trim().toLowerCase())));
  const movers = [...ctx.quotes].filter((x) => x.value > 1);
  const up = [...movers].sort((a, b) => b.pct - a.pct).slice(0, 6), down = [...movers].sort((a, b) => a.pct - b.pct).slice(0, 6);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <Segmented<"company" | "market"> tabs label="News area" value={area} onChange={setArea} items={[{ id: "company", label: "Companies" }, { id: "market", label: "Market" }]} />
        {area === "company" ? <span className="ml-auto"><Badge tone="warn"><TriangleAlert size={11} aria-hidden="true" />Demo items, not real disclosures</Badge></span> : <span className="ml-auto"><LiveBadge status={ctx.dseStatus} at={ctx.dseAt} /></span>}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {area === "company" ? (
          <motion.div key="co" className="flex flex-col gap-4" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.18 } }}>
            <div className="cb-noscroll -m-[3px] overflow-x-auto p-[3px]"><div className="min-w-max"><Segmented tabs label="Type" items={NEWS_TABS} value={tab} onChange={setTab} counts={counts} /></div></div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Which companies">
                {([[false, "All companies"], [true, "My holdings"]] as const).map(([id, label]) => (
                  <button key={label} type="button" aria-pressed={mine === id} onClick={() => setMine(id)}
                    className={`h-8 rounded-full px-[13px] text-[12.5px] font-semibold transition-colors ${mine === id ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "cb-muted bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)]"}`}>{label}</button>
                ))}
              </div>
              <label className="relative ml-auto min-w-0 flex-[1_1_220px] sm:max-w-[320px]">
                <span className="sr-only">Search news</span>
                <Search size={16} className="cb-faint pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input className="cb-input rounded-full pl-9 max-md:text-base" placeholder="Company or headline" value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
            </div>
            <Land i={2} className="cb-pane overflow-hidden" label="Announcements">
              <div className="cb-scroll overflow-x-auto">
                <table className="w-full border-collapse text-[13.5px]">
                  <thead><tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                    <th scope="col" className="border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3.5 font-semibold">Company</th>
                    <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">Announcement</th>
                    <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold max-md:hidden">Type</th>
                    <th scope="col" className="border-b border-[var(--cb-line)] py-2.5 pl-3.5 pr-5 text-right font-semibold max-sm:hidden">Date</th>
                  </tr></thead>
                  <tbody key={`${tab}-${mine}`}>
                    {shown.map((n, i) => (
                      <motion.tr key={n.id} tabIndex={0} aria-label={`${n.code}: ${n.title}`} onClick={() => onOpen(n.id)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(n.id); } }}
                        className="cb-row cursor-pointer border-b border-[var(--cb-line)] last:border-b-0 focus-visible:outline-offset-[-2px]"
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: Math.min(i, 10) * 0.035 + 0.1 }}>
                        <td className="h-[56px] whitespace-nowrap py-1.5 pl-5 pr-3.5">
                          <span className="flex items-center gap-2.5">{stockAvatar(n.code)}<span><b className="block font-semibold">{n.code}</b>{held.has(n.code) && <small className="cb-faint text-xs">You hold this</small>}</span></span>
                        </td>
                        <td className="min-w-[220px] px-3.5 py-1.5 font-medium">{n.title}</td>
                        <td className="whitespace-nowrap px-3.5 py-1.5 max-md:hidden"><span className="inline-flex items-center gap-1.5 text-[12.5px]"><span className="h-2 w-2 rounded-full" style={{ background: KIND_DOT[n.kind] }} aria-hidden="true" />{NEWS_KIND[n.kind]}</span></td>
                        <td className="cb-muted whitespace-nowrap py-1.5 pl-3.5 pr-5 text-right max-sm:hidden">{newsDate(n.daysAgo)}</td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
                {!shown.length && <div className="cb-muted grid place-items-center gap-1.5 px-4 py-14 text-center"><b className="font-semibold text-[var(--cb-text)]">No announcements here</b><span>Try another type or clear the search.</span></div>}
              </div>
            </Land>
          </motion.div>
        ) : (
          <motion.div key="mk" className="flex flex-col gap-4" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.18 } }}>
            <section aria-label="Indices" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[indices.dsex, indices.dses, indices.ds30].map((x, i) => (
                <Stat key={x.name} i={i} tone={i === 0} label={x.name === "DSES" ? "DSES (Shariah)" : x.name} value={x.value} format={(n) => n.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 })} meta={<><Change v={x.change} /> ({signed(x.changePercent)}%)</>} />
              ))}
            </section>
            <div className="grid gap-4 md:grid-cols-2">
              {([["Top gainers", up], ["Top losers", down]] as const).map(([title, list], li) => (
                <Land key={title} i={3 + li} className="cb-pane overflow-hidden" label={title}>
                  <div className="p-5 pb-2 max-sm:p-4"><PaneHead title={title} info="Among stocks that traded more than ৳1 mn today." /></div>
                  <ul className="m-0 grid list-none p-0">
                    {list.map((x) => (
                      <li key={x.code} className="flex items-center gap-3 border-t border-[var(--cb-line)] px-5 py-2.5 max-sm:px-4">
                        {stockAvatar(x.code)}<b className="flex-1 font-semibold">{x.code}</b><span className="cb-muted">{tk2(x.ltp)}</span><span className="w-16 text-right"><Change v={x.pct} suffix="%" /></span>
                      </li>
                    ))}
                    {!list.length && <li className="cb-muted px-5 py-6">No data yet.</li>}
                  </ul>
                </Land>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NewsSheet({ id, onClose, onCalc }: { id: string | null; onClose: () => void; onCalc: (code: string) => void }) {
  const [held, setHeld] = useState<string | null>(id);
  useEffect(() => { if (id) setHeld(id); }, [id]);
  const n = NEWS.find((x) => x.id === (id ?? held));
  const rowsQ = n?.quarter ? ([
    ["Earnings per share (EPS)", n.quarter.eps, n.quarter.epsPrev],
    ["Net asset value per share", n.quarter.nav, n.quarter.navPrev],
    ["Operating cash flow per share", n.quarter.nocfps, n.quarter.nocfpsPrev],
  ] as const) : [];
  return (
    <Sheet open={!!id} onClose={onClose} title={n ? n.code : "News"}
      footer={n && (<>
        <a className="cb-btn" href={dseLink(n.code)} target="_blank" rel="noreferrer">Original on DSE <ExternalLink size={15} aria-hidden="true" /></a>
        {n.kind === "dividend" && stockOf(n.code) && <button type="button" className="cb-btn cb-btn-ink" onClick={() => onCalc(n.code)}><Coins size={16} aria-hidden="true" />Dividend calculator</button>}
      </>)}
    >
      {n && (
        <>
          <div className="cb-faint flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px]">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: KIND_DOT[n.kind] }} aria-hidden="true" />{NEWS_KIND[n.kind]}</span>
            <span>{newsDate(n.daysAgo)}</span>
            <Badge tone="warn">Demo item</Badge>
          </div>
          <h3 className="text-[19px] font-semibold leading-snug tracking-[-0.01em]">{n.title}</h3>
          <section className="cb-well grid gap-1.5 rounded-[16px] p-4" aria-label="Plain-language summary">
            <h4 className="cb-faint text-xs font-semibold">Plain-language summary</h4>
            <p className="text-[14px] leading-relaxed">{n.summary}</p>
            <p className="cb-faint text-[11.5px]">Facts only, never buy or sell advice. Always check the original announcement.</p>
          </section>
          {n.quarter && (
            <section className="grid gap-3 border-t border-[var(--cb-line)] pt-[18px]" aria-label="Quarterly report card">
              <h3 className="text-[15px] font-semibold">Report card · {n.quarter.label}</h3>
              <ul className="m-0 grid list-none gap-2.5 p-0">
                {rowsQ.map(([label, now, before], i) => {
                  const up = now >= before;
                  return (
                    <motion.li key={label} className="flex items-center gap-3 rounded-[14px] bg-[var(--cb-well)] p-3" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, delay: 0.15 + i * 0.06 }}>
                      <span className={`grid h-8 w-8 flex-none place-items-center rounded-full ${up ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]" : "bg-[var(--cb-down-soft)] text-[var(--cb-down)]"}`}><ArrowUp size={15} className={up ? "" : "rotate-180"} aria-hidden="true" /></span>
                      <span className="grid min-w-0 flex-1"><b className="text-[13.5px] font-semibold">{label}</b><small className="cb-faint text-xs">same quarter last year: {tk2(before)}</small></span>
                      <b className="text-[15px]">{tk2(now)}</b>
                    </motion.li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </Sheet>
  );
}

/* =========================================================================
   Settings: Profile with Appearance, Investing, Notifications.
   Profile, Investing and Notifications edit a draft; a save bar rises with
   Save and Discard. Appearance acts straight away.
   ========================================================================= */
type SetTab = "profile" | "investing" | "notifications" | "data";
const SET_TABS: { id: SetTab; label: string }[] = [{ id: "profile", label: "Profile" }, { id: "investing", label: "Investing" }, { id: "notifications", label: "Notifications" }, { id: "data", label: "Data sources" }];
type NotifyKey = "declared" | "record" | "purify" | "goal" | "fx" | "weekly";
const NOTIFY: { id: NotifyKey; label: string; desc: string }[] = [
  { id: "declared", label: "Dividend declared", desc: "When a company you hold declares a dividend." },
  { id: "record", label: "Record date reminder", desc: "Three days before you must hold the shares." },
  { id: "purify", label: "Purification due", desc: "When a dividend arrives on a halal holding." },
  { id: "goal", label: "Goal behind schedule", desc: "If your Hajj or Qurbani saving falls behind." },
  { id: "fx", label: "Forex moves", desc: "When SAR, AED or USD moves more than 1% in a day." },
  { id: "weekly", label: "Weekly summary", desc: "Your portfolio and dividends, every Friday morning." },
];
/** The palettes on offer; each swatch shows its four tile colours. */
const PALETTE_OPTS: { id: CorbelPalette; label: string; sw: string[] }[] = [
  { id: "mono", label: "Mono", sw: ["#121212", "#ffffff", "#e2e2de", "#a6a6a1"] },
  { id: "pastel", label: "Pastel", sw: ["#a9d2f1", "#a7e1ca", "#f1e08f", "#f6b4a3"] },
  { id: "ocean", label: "Ocean", sw: ["#173f5f", "#9fcbef", "#9fdce0", "#8fc6d6"] },
  { id: "sage", label: "Sage", sw: ["#234a3a", "#bfe0c4", "#ece2a8", "#e9c9a7"] },
];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CALM: [number, number, number, number] = [0.22, 1, 0.36, 1];
interface SetDraft { name: string; phone: string; email: string; tin: boolean; halal: boolean; action: Mode; notify: Record<NotifyKey, boolean> }

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-7 w-12 flex-none items-center rounded-full p-[3px] transition-colors duration-300 ${on ? "bg-[var(--cb-pill)]" : "bg-[var(--cb-line-2)]"}`}
    >
      <motion.span
        aria-hidden="true"
        className={`block h-[22px] w-[22px] rounded-full shadow-[0_1px_3px_rgba(0,0,0,.2)] ${on ? "bg-[var(--cb-on-pill)]" : "bg-white"}`}
        initial={false}
        animate={{ x: on ? 20 : 0 }}
        transition={{ duration: 0.4, ease: CALM }}
      />
    </button>
  );
}

function Field({ label, children, hint, err, wide = false }: { label: string; children: ReactNode; hint?: string; err?: string | null; wide?: boolean }) {
  return (
    <label className={`grid min-w-0 content-start gap-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="cb-muted text-[12.5px] font-semibold">{label}</span>
      {children}
      {err ? <span className="text-[12px] font-semibold text-[var(--cb-down)]">{err}</span> : hint ? <span className="cb-faint text-[12px]">{hint}</span> : null}
    </label>
  );
}

function SetCard({ i, title, sub, children, action }: { i: number; title: string; sub: string; children: ReactNode; action?: ReactNode }) {
  return (
    <motion.section
      aria-label={title}
      className="cb-pane grid gap-[18px] p-4 sm:px-[22px] sm:py-5"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: CALM, delay: 0.05 + i * 0.07 }}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
          <p className="cb-faint mt-0.5 text-[13px]">{sub}</p>
        </div>
        {action}
      </header>
      {children}
    </motion.section>
  );
}

function Row({ title, desc, children, id }: { title: string; desc: string; children: ReactNode; id?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <span className="grid min-w-0 flex-1 basis-[220px] gap-px">
        <b id={id} className="font-semibold">{title}</b>
        <small className="cb-faint text-[12.5px]">{desc}</small>
      </span>
      {children}
    </div>
  );
}

function PalettePicker({ value, onChange }: { value: CorbelPalette; onChange: (p: CorbelPalette) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (i: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + PALETTE_OPTS.length) % PALETTE_OPTS.length;
    const opt = PALETTE_OPTS[n];
    if (!opt) return;
    onChange(opt.id);
    refs.current[n]?.focus();
  };
  return (
    <div role="radiogroup" aria-labelledby="cb-set-pal" className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:grid-cols-4">
      {PALETTE_OPTS.map((p, i) => {
        const on = p.id === value;
        return (
          <button
            key={p.id}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(p.id)}
            onKeyDown={onKey(i)}
            className={`relative flex items-center gap-2.5 rounded-[14px] p-2 pr-3.5 text-[13px] font-semibold transition-[background-color,box-shadow] duration-300 ${on ? "bg-[var(--cb-glass-3)] shadow-[inset_0_0_0_1.5px_var(--cb-text)]" : "bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:bg-[var(--cb-glass-3)]"}`}
          >
            <span aria-hidden="true" className="grid h-8 w-8 flex-none grid-cols-2 overflow-hidden rounded-[10px] shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]">
              {p.sw.map((c) => <i key={c} style={{ background: c }} />)}
            </span>
            {p.label}
            <AnimatePresence initial={false}>
              {on && (
                <motion.span
                  aria-hidden="true"
                  className="ml-auto grid h-[18px] w-[18px] place-items-center rounded-full bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.35, ease: CALM }}
                >
                  <Check size={11} strokeWidth={3} />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        );
      })}
    </div>
  );
}

const INPUT = "cb-input";

/** Pages that open in this preview; every other page shows the panel below. */
const OPEN_VIEWS = new Set<View>(["dashboard"]);

function Unavailable({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <Land i={0} className="cb-pane grid max-w-[560px] gap-3 p-6 max-sm:p-5" label={`${title}: not available`}>
      <Badge tone="warn"><Lock size={11} aria-hidden="true" />Not in this preview</Badge>
      <h2 className="text-[20px] font-semibold tracking-[-0.02em]">{title} isn&apos;t available yet</h2>
      <p className="cb-muted text-[14px] leading-[1.6]">This preview only shows the dashboard overview. The other pages arrive in the full version.</p>
      <button type="button" className="cb-btn cb-btn-ink justify-self-start" onClick={onBack}>Back to the overview</button>
    </Land>
  );
}

/** Settings → Data sources. This build has none: every figure is made up in the browser. */
function DataSources() {
  return (
    <SetCard i={0} title="Data sources" sub="Made-up data: this version of Nuvora doesn't connect to anything.">
      <p className="cb-muted text-[13.5px] leading-[1.6]">
        Prices, charts, the CSE lists and the market summary are generated in your browser from fixed sample figures. Index values and the CSE Shariah list are taken from early December 2026. Nothing is fetched, and nothing you do is saved.
      </p>
    </SetCard>
  );
}

/** Saved settings of the signed-in user; the demo uses sample values. */
interface Prefs { phone: string; email: string; action: Mode; notify: Record<NotifyKey, boolean>; /** the email is the account's login */ emailLocked?: boolean }
const DEMO_PREFS: Prefs = {
  phone: "01712-345678", email: "investor@example.com", action: "reinvest",
  notify: { declared: true, record: true, purify: true, goal: true, fx: false, weekly: true },
};

function SettingsView({ theme, palette, onTheme, onPalette, owner, tin, halal, prefs, onSave, toast }: {
  theme: CorbelTheme; palette: CorbelPalette;
  onTheme: (t: CorbelTheme, el?: HTMLElement | null) => void; onPalette: (p: CorbelPalette) => void;
  owner: string; tin: boolean; halal: boolean; prefs: Prefs;
  onSave: (v: { name: string; tin: boolean; halal: boolean; action: Mode; phone: string; notify: Record<NotifyKey, boolean> }) => void; toast: (t: string) => void;
}) {
  const [tab, setTab] = useState<SetTab>("profile");
  const seed = useCallback((): SetDraft => ({
    name: owner, phone: prefs.phone, email: prefs.email, tin, halal, action: prefs.action, notify: prefs.notify,
  }), [owner, tin, halal, prefs]);
  const [saved, setSaved] = useState<SetDraft>(seed);
  const [draft, setDraft] = useState<SetDraft>(seed);
  const [errs, setErrs] = useState<{ email?: string; phone?: string }>({});
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = <K extends keyof SetDraft>(k: K, v: SetDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const save = () => {
    const e: { email?: string; phone?: string } = {};
    if (draft.email.trim() && !EMAIL_RE.test(draft.email.trim())) e.email = "Enter an email like name@example.com";
    if (draft.phone.trim() && !/^01\d{3}-?\d{6}$/.test(draft.phone.trim())) e.phone = "Enter a Bangladeshi mobile number, e.g. 01712-345678";
    setErrs(e);
    if (e.email || e.phone) {
      setTab("profile");
      toast("Check the highlighted field");
      window.setTimeout(() => document.getElementById(e.phone ? "cb-set-phone" : "cb-set-email")?.focus(), 80);
      return;
    }
    const next = { ...draft, name: draft.name.trim() || saved.name, email: draft.email.trim(), phone: draft.phone.trim() };
    setSaved(next); setDraft(next);
    onSave({ name: next.name, tin: next.tin, halal: next.halal, action: next.action, phone: next.phone, notify: next.notify });
    toast("Settings saved");
  };
  const discard = () => { setDraft(saved); setErrs({}); toast("Changes discarded"); };
  return (
    <div className="grid gap-4 pb-2">
      <div className="cb-noscroll -mx-1 overflow-x-auto px-1 py-0.5">
        <Segmented<SetTab> items={SET_TABS} value={tab} onChange={setTab} label="Settings sections" tabs />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} role="tabpanel" aria-label={SET_TABS.find((t) => t.id === tab)?.label} className="grid gap-4"
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.18 } }} transition={{ duration: 0.45, ease: CALM }}>
          {tab === "profile" && (
            <>
              <SetCard i={0} title="Your profile" sub="Simulated account for the demo." action={<Badge tone="up"><ShieldCheck size={11} aria-hidden="true" />eKYC verified (simulated)</Badge>}>
                <div className="flex items-center gap-3.5">
                  <Avatar m={{ initials: initialsOf(draft.name) || "NJ", name: draft.name, hue: 206 }} size={56} />
                  <span className="grid min-w-0"><b className="truncate text-[16px] font-semibold">{draft.name || " "}</b><small className="cb-faint text-[12.5px]">Investor · BO account via partner broker</small></span>
                </div>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Field label="Full name"><input className={INPUT} value={draft.name} maxLength={60} autoComplete="name" onChange={(e) => set("name", e.target.value)} /></Field>
                  <Field label="Mobile number" err={errs.phone}>
                    <input id="cb-set-phone" className={INPUT} type="tel" value={draft.phone} autoComplete="tel" aria-invalid={!!errs.phone} onChange={(e) => { set("phone", e.target.value); if (errs.phone) setErrs((x) => ({ ...x, phone: undefined })); }} />
                  </Field>
                  <Field label={prefs.emailLocked ? "Email (your login)" : "Email (optional)"} err={errs.email}>
                    <input id="cb-set-email" className={INPUT} type="email" value={draft.email} autoComplete="email" readOnly={prefs.emailLocked} aria-invalid={!!errs.email} onChange={(e) => { set("email", e.target.value); if (errs.email) setErrs((x) => ({ ...x, email: undefined })); }} />
                  </Field>
                </div>
              </SetCard>
              <SetCard i={1} title="Appearance" sub="Applies straight away, on this device.">
                <Row title="Theme" desc="Dark is easier on the eyes in the evening.">
                  <Segmented<CorbelTheme> items={[{ id: "light", label: "Light" }, { id: "dark", label: "Dark" }]} value={theme} label="Theme" onChange={(t) => onTheme(t, document.activeElement instanceof HTMLElement ? document.activeElement : null)} />
                </Row>
                <div className="border-t border-[var(--cb-line)] pt-4">
                  <Row id="cb-set-pal" title="Colour" desc="Black and white by default. Up and down colours keep their meaning in every palette.">
                    <PalettePicker value={palette} onChange={onPalette} />
                  </Row>
                </div>
              </SetCard>
            </>
          )}
          {tab === "investing" && (
            <SetCard i={0} title="Investing" sub="Used by the dividend calculator, reinvesting and the dashboard.">
              <Row title="I have a TIN" desc={`Tax withheld on cash dividends: ${Math.round(TAX.withTin * 100)}% with a TIN, ${Math.round(TAX.noTin * 100)}% without.`}>
                <Switch on={draft.tin} label="I have a TIN" onChange={(v) => set("tin", v)} />
              </Row>
              <div className="border-t border-[var(--cb-line)] pt-4">
                <Row title="Halal mode" desc="Open the dashboard on Shariah-screened holdings only.">
                  <Switch on={draft.halal} label="Halal mode" onChange={(v) => set("halal", v)} />
                </Row>
              </div>
              <div className="border-t border-[var(--cb-line)] pt-4">
                <Row title="New holdings: dividends go to" desc="You can still change each holding on the Reinvest page.">
                  <Segmented<Mode> label="Default dividend action" items={MODES} value={draft.action} onChange={(v) => set("action", v)} />
                </Row>
              </div>
            </SetCard>
          )}
          {tab === "data" && <DataSources />}
          {tab === "notifications" && (
            <SetCard i={0} title="Tell me about" sub="Sent as SMS and in-app notifications.">
              <ul className="m-0 grid list-none p-0">
                {NOTIFY.map((n) => (
                  <li key={n.id} className="border-b border-[var(--cb-line)] py-3.5 first:pt-0 last:border-b-0 last:pb-0">
                    <Row title={n.label} desc={n.desc}><Switch on={draft.notify[n.id]} label={n.label} onChange={(v) => set("notify", { ...draft.notify, [n.id]: v })} /></Row>
                  </li>
                ))}
              </ul>
            </SetCard>
          )}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>
        {dirty && (
          <motion.div role="region" aria-label="Unsaved changes" className="cb-float sticky bottom-[96px] z-20 flex items-center gap-2 rounded-full p-1.5 pl-4 lg:bottom-3"
            initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30, transition: { duration: 0.25 } }} transition={{ duration: 0.5, ease: CALM }}>
            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">You have unsaved changes</span>
            <button type="button" className="cb-btn cb-btn-ghost cb-btn-sm" onClick={discard}>Discard</button>
            <button type="button" className="cb-btn cb-btn-ink cb-btn-sm" onClick={save}>Save</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* =========================================================================
   Invest: index funds, baskets, bonds, and where savings go furthest
   ========================================================================= */
/** The current time, refreshed every 30 seconds (market open/closed labels). */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(t); }, []);
  return now;
}
const fmtWhen = (d: Date) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(d);
const fundAvatar = (code: string, size = 32) => <Avatar m={{ initials: code.replace(/^(NV|BK)-/, "").slice(0, 2), name: code, hue: hueOf(code) }} size={size} />;
const term = (months: number) => (months < 12 ? `${months} months` : months === 12 ? "1 year" : `${months / 12} years`);
const fundValue = (ctx: Ctx, list = ctx.funds) => list.reduce((a, p) => a + p.units * ctx.fundPrice(p.code), 0);

function FundsView({ ctx, onOpen }: { ctx: Ctx; onOpen: (code: string) => void }) {
  const [filter, setFilter] = useState<"all" | "index" | "basket" | "halal">("all");
  const list = FUNDS.filter((f) => f.kind !== "bonds" && (filter === "all" || (filter === "halal" ? f.halal : f.kind === filter)));
  const value = fundValue(ctx);
  const cost = ctx.funds.reduce((a, p) => a + p.units * p.avgCost, 0);
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-3 gap-4 max-md:grid-cols-1 max-md:gap-3">
        <Stat i={0} tone label="In funds and baskets" value={value} format={tk} meta={cost ? <Change v={((value - cost) / cost) * 100} suffix="% vs what you paid" /> : "Nothing yet: start from ৳100"} />
        <Stat i={1} label="Cash to invest" value={ctx.cash} format={tk2} meta={<button type="button" className="underline underline-offset-2" onClick={() => ctx.onGo("wallet")}>Add money</button>} />
        <Stat i={2} label="Smallest order" value={FUND_MIN} format={tk} meta="Fractional units, filled at once" />
      </div>
      <Land i={1} className="cb-pane overflow-hidden" label="Funds and baskets">
        <div className="p-5 pb-3 max-sm:p-4 max-sm:pb-2">
          <PaneHead title="Funds and baskets" info="An index fund owns every company in an index. A basket is a short list of stocks Nuvora picked, in fixed weights. Both are simulated and priced from live DSE and CSE data.">
            <span className="ml-auto"><Segmented small label="Show" value={filter} onChange={setFilter}
              items={[{ id: "all", label: "All" }, { id: "index", label: "Index funds" }, { id: "basket", label: "Baskets" }, { id: "halal", label: "Halal" }]} /></span>
          </PaneHead>
        </div>
        <ul className="m-0 grid list-none p-0">
          {list.map((f) => {
            const price = ctx.fundPrice(f.code);
            const own = ctx.funds.find((p) => p.code === f.code);
            return (
              <li key={f.code} className="border-t border-[var(--cb-line)]">
                <button type="button" onClick={() => onOpen(f.code)} className="flex w-full flex-wrap items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[var(--cb-well)] max-sm:px-4">
                  {fundAvatar(f.code, 36)}
                  <span className="grid min-w-0 flex-1 basis-[200px]">
                    <b className="flex items-center gap-1.5 font-semibold">{f.name}{f.halal && <ShieldCheck size={13} aria-label="Shariah-screened" className="text-[var(--cb-up)]" />}</b>
                    <small className="cb-faint text-[12px]">{f.kind === "index" ? "Index fund" : "Basket"} · {f.risk} risk · {pct(f.fee, 1)} yearly fee</small>
                  </span>
                  <span className="grid text-right">
                    <b className="font-semibold">{price > 0 ? tk2(price) : "—"}</b>
                    <small className="text-[12px]"><Change v={ctx.fundPct(f.code)} suffix="%" /></small>
                  </span>
                  <span className="grid w-[110px] text-right max-sm:w-auto">
                    <small className="cb-faint text-[12px]">You own</small>
                    <b className="font-semibold">{own ? tk(own.units * price) : "—"}</b>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Land>
      <p className="cb-faint text-[12.5px] leading-[1.6]">Simulated products: Nuvora is not a licensed fund. Unit prices follow the real indices and stocks; fees are taken out of the price.</p>
    </div>
  );
}

function FundSheet({ code, ctx, onClose }: { code: string | null; ctx: Ctx; onClose: () => void }) {
  const [held, setHeld] = useState(code);
  if (code && code !== held) setHeld(code); // keep showing the fund while the sheet slides away
  const f = held ? fundOf(held) : undefined;
  if (!f) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const price = ctx.fundPrice(f.code);
  const own = ctx.funds.find((p) => p.code === f.code);
  const idx = f.index ? (f.index === "cse30" || f.index === "csi" ? ctx.cse[f.index] : ctx.indices[f.index]) : undefined;
  return (
    <Sheet open={!!code} onClose={onClose} title={f.name}>
      <div className="flex items-center gap-3">
        {fundAvatar(f.code, 44)}
        <div className="grid">
          <p className="text-[28px] font-semibold leading-none tracking-[-0.025em]">{price > 0 ? tk2(price) : "—"}</p>
          <p className="cb-faint text-[12.5px]">a unit · <Change v={ctx.fundPct(f.code)} suffix="% today" /></p>
        </div>
        <span className="ml-auto flex flex-wrap justify-end gap-1.5">{f.halal && <Badge tone="up"><ShieldCheck size={11} aria-hidden="true" />Halal</Badge>}<Badge tone={f.risk === "Low" ? "sea" : f.risk === "High" ? "warn" : "well"}>{f.risk} risk</Badge></span>
      </div>
      <p className="cb-muted text-[14px] leading-[1.6]">{f.blurb}</p>
      <div className="cb-well grid gap-1.5 rounded-[14px] p-3.5 text-[13.5px]">
        <b className="font-semibold">How the price is set</b>
        {f.kind === "index" && idx && <p className="cb-muted">{idx.name} is at {num(idx.value)}. One unit is the index ÷ {f.divisor}, so {tk2(price)}.</p>}
        {f.kind === "basket" && <p className="cb-muted">Started at ৳10 a unit on 4 Dec 2026. It moves with the stocks inside it, in the weights below.</p>}
        {f.kind === "bonds" && <p className="cb-muted">Started at ৳10 a unit on 1 Jan 2026 and grows about {pct(BOND_BASKET_YIELD - f.fee, 2)} a year (the bonds&apos; average yield, less the {pct(f.fee, 1)} fee). It never falls in this simulation.</p>}
        <p className="cb-faint text-[12px]">Yearly fee {pct(f.fee, 1)}, already inside the unit price.</p>
      </div>
      {(f.parts || f.kind === "bonds") && (
        <section aria-label="What's inside" className="grid gap-2">
          <h3 className="text-[15px] font-semibold">What&apos;s inside</h3>
          <ul className="m-0 grid list-none gap-2 p-0">
            {(f.kind === "bonds" ? BOND_BASKET_PARTS.map((p) => ({ key: p.id, label: `${bondOf(p.id)?.name ?? p.id} · ${pct(bondOf(p.id)?.rate ?? 0, 2)}`, w: p.w }))
              : (f.parts ?? []).map((p) => ({ key: "fund" in p ? p.fund : p.code, label: partLabel(p), w: p.w }))).map((p) => (
              <li key={p.key} className="grid gap-1">
                <span className="flex justify-between text-[13.5px]"><span>{p.label}</span><b className="font-semibold">{pct(p.w, 0)}</b></span>
                <span className="cb-well h-1.5 overflow-hidden rounded-full"><span className="block h-full rounded-full bg-[var(--cb-primary)]" style={{ width: `${p.w * 100}%` }} /></span>
              </li>
            ))}
          </ul>
          {f.kind === "bonds" && <Verify />}
        </section>
      )}
      {own && (
        <dl className="m-0 grid grid-cols-3 gap-2 text-[13px]">
          <div className="cb-well rounded-[14px] p-3"><dt className="cb-faint text-xs">You own</dt><dd className="m-0 font-semibold">{fmtShares(own.units)} units</dd></div>
          <div className="cb-well rounded-[14px] p-3"><dt className="cb-faint text-xs">Worth</dt><dd className="m-0 font-semibold">{tk2(own.units * price)}</dd></div>
          <div className="cb-well rounded-[14px] p-3"><dt className="cb-faint text-xs">Gain</dt><dd className="m-0"><Change v={((price - own.avgCost) / (own.avgCost || 1)) * 100} suffix="%" /></dd></div>
        </dl>
      )}
      <TradePanel key={f.code} kind="fund" code={f.code} name={f.name} price={price} owned={own?.units ?? 0} ctx={ctx} />
    </Sheet>
  );
}

function BondsView({ ctx, onOpenFund, onOpenBond }: { ctx: Ctx; onOpenFund: (code: string) => void; onOpenBond: (id: string) => void }) {
  const basket = fundOf("NV-BONDS")!;
  const price = ctx.fundPrice(basket.code);
  const own = ctx.funds.find((p) => p.code === basket.code);
  const tax = taxRate(ctx.tin);
  return (
    <div className="grid gap-4">
      <Land i={0} className="cb-tile cb-sky grid gap-4 p-6 max-sm:p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center" label="Government bond basket">
        <div className="grid gap-2">
          <p className="cb-muted text-[12.5px] font-semibold">Government bond basket · from {tk(FUND_MIN)}</p>
          <h2 className="text-[clamp(24px,3vw,34px)] font-bold leading-[1.1] tracking-[-0.03em]">About {pct(BOND_BASKET_YIELD - basket.fee, 1)} a year from T-bills and Treasury bonds</h2>
          <p className="cb-muted max-w-[60ch] text-[14px] leading-[1.6]">A single bond needs ৳1 lakh at auction. The basket pools everyone&apos;s money, so ৳100 buys a slice of four government bonds. Sell any day; no lock-in.</p>
          <p className="cb-faint text-[12.5px]">{tk2(price)} a unit{own ? ` · you own ${tk(own.units * price)}` : ""}</p>
        </div>
        <button type="button" className="cb-btn justify-center !bg-white !text-[#14202a]" onClick={() => onOpenFund(basket.code)}>Invest from {tk(FUND_MIN)}<ArrowRight size={16} aria-hidden="true" /></button>
      </Land>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Land i={1} className="cb-pane overflow-hidden" label="Bond catalog">
          <div className="p-5 pb-3 max-sm:p-4 max-sm:pb-2">
            <PaneHead title="Single bonds" info={`Buy a slice from ${tk(BOND_MIN)} and hold it to maturity. Yields are sample auction results.`}><Verify /></PaneHead>
          </div>
          <ul className="m-0 grid list-none p-0">
            {BOND_CATALOG.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 border-t border-[var(--cb-line)] px-5 py-3 max-sm:px-4">
                <span className="cb-thumb h-9 w-9 flex-none rounded-[10px] text-[11px]" style={{ ["--h" as string]: String(hueOf(b.id)) } as CSSProperties} aria-hidden="true">{b.type === "Sukuk" ? "SK" : b.type === "T-bill" ? "TB" : "BD"}</span>
                <span className="grid min-w-0 flex-1 basis-[110px]">
                  <b className="flex items-center gap-1.5 font-semibold">{b.name}{b.halal && <ShieldCheck size={13} aria-label="Shariah-compliant" className="text-[var(--cb-up)]" />}</b>
                  <small className="cb-faint text-[12px]">{term(b.months)} · {b.pays.toLowerCase()}</small>
                </span>
                <span className="grid text-right"><b className="font-semibold">{pct(b.rate, 2)}</b><small className="cb-faint text-[12px]">{b.halal ? "rental rate" : "yield"}</small></span>
                <button type="button" className="cb-btn" onClick={() => onOpenBond(b.id)}>Buy</button>
              </li>
            ))}
          </ul>
        </Land>

        <Land i={2} className="cb-pane overflow-hidden" label="Your bonds">
          <div className="p-5 pb-3 max-sm:p-4 max-sm:pb-2"><PaneHead title="Your bonds" info="Interest shown after tax. Choose roll over or pay out for each in Dividends → Reinvest." /></div>
          {ctx.bonds.length === 0 ? (
            <p className="cb-muted border-t border-[var(--cb-line)] px-5 py-6 text-[13.5px]">No single bonds yet. Pick one from the list to start from {tk(BOND_MIN)}.</p>
          ) : (
            <ul className="m-0 grid list-none p-0">
              {ctx.bonds.map((h) => {
                const b = bondOf(h.bondId);
                const months = monthsBetween(iso(h.boughtOn), iso(h.maturity));
                const interest = h.amount * h.rate * (months / 12) * (1 - tax);
                return (
                  <li key={h.id} className="grid gap-0.5 border-t border-[var(--cb-line)] px-5 py-3 max-sm:px-4">
                    <span className="flex justify-between gap-3"><b className="font-semibold">{b?.name ?? h.bondId}</b><b className="font-semibold">{tk(h.amount)}</b></span>
                    <small className="cb-faint text-[12px]">{pct(h.rate, 2)} · matures {fmtDate(iso(h.maturity))} · about {tk(interest)} interest after tax</small>
                  </li>
                );
              })}
            </ul>
          )}
        </Land>
      </div>
    </div>
  );
}

function BondSheet({ id, ctx, onClose }: { id: string | null; ctx: Ctx; onClose: () => void }) {
  const [held, setHeld] = useState(id);
  if (id && id !== held) setHeld(id);
  const b = held ? bondOf(held) : undefined;
  return (
    <Sheet open={!!id && !!b} onClose={onClose} title={b?.name ?? ""}>
      {b && <BondBuy key={b.id} b={b} ctx={ctx} onDone={onClose} />}
    </Sheet>
  );
}

function BondBuy({ b, ctx, onDone }: { b: BondInfo; ctx: Ctx; onDone: () => void }) {
  const [amount, setAmount] = useState(BOND_MIN);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const tax = taxRate(ctx.tin);
  const interest = amount * b.rate * (b.months / 12);
  const problem = amount < BOND_MIN ? `The smallest order is ${tk(BOND_MIN)}.` : amount > ctx.cash + 1e-6 ? `You have ${tk2(ctx.cash)} cash. Add money in Wallet.` : "";
  const buy = async () => {
    if (problem || busy) return;
    setBusy(true); setErr("");
    const e = await ctx.order({ kind: "bond", code: b.id, side: "buy", amount });
    setBusy(false);
    if (e) setErr(e); else onDone();
  };
  return (
    <>
      <div className="flex flex-wrap gap-1.5"><Badge>{b.type}</Badge><Badge>{term(b.months)}</Badge>{b.halal && <Badge tone="up"><ShieldCheck size={11} aria-hidden="true" />Shariah-compliant</Badge>}<Verify /></div>
      <p className="cb-muted text-[14px] leading-[1.6]">{b.blurb}</p>
      <dl className="m-0 grid grid-cols-2 gap-2 text-[13px]">
        <div className="cb-well rounded-[14px] p-3"><dt className="cb-faint text-xs">{b.halal ? "Rental rate" : "Yield"}</dt><dd className="m-0 font-semibold">{pct(b.rate, 2)} a year</dd></div>
        <div className="cb-well rounded-[14px] p-3"><dt className="cb-faint text-xs">Pays</dt><dd className="m-0 font-semibold">{b.pays}</dd></div>
      </dl>
      <NumIn label="Amount" prefix="৳" value={amount} onChange={setAmount} min={0} max={1000000} step={1000} hint={`From ${tk(BOND_MIN)}. You have ${tk2(ctx.cash)} cash.`} />
      <dl className="cb-well m-0 grid gap-1.5 rounded-[14px] p-3.5 text-[13.5px]">
        <div className="flex justify-between"><dt className="cb-muted">Interest over {term(b.months)}</dt><dd className="m-0">{tk2(interest)}</dd></div>
        <div className="flex justify-between"><dt className="cb-muted">Tax at source ({Math.round(tax * 100)}%)</dt><dd className="m-0">−{tk2(interest * tax)}</dd></div>
        <div className="flex justify-between border-t border-dashed border-[var(--cb-line-2)] pt-2 font-semibold"><dt>Back at maturity</dt><dd className="m-0">{tk2(amount + interest * (1 - tax))}</dd></div>
      </dl>
      {(problem || err) && <p className="text-[13px] text-[var(--cb-down)]" role="alert">{err || problem}</p>}
      <button type="button" className="cb-btn cb-btn-ink justify-center" disabled={!!problem || busy} onClick={buy}><Plus size={16} aria-hidden="true" />{busy ? "Buying…" : `Buy ${tk(amount)}`}</button>
      <p className="cb-faint text-[12px] leading-[1.5]">Held to maturity: single bonds can&apos;t be sold early here. Simple interest, before any reinvestment. {ctx.signedIn ? "Simulated: no real money moves." : "Demo: lasts until you leave the page."}</p>
    </>
  );
}

function CompareView({ ctx, onOpenFund }: { ctx: Ctx; onOpenFund: (code: string) => void }) {
  const [amount, setAmount] = useState(50000);
  const [years, setYears] = useState(5);
  const [infl, setInfl] = useState(INFLATION * 100);
  const rows = SAVING_OPTIONS.map((o) => {
    const t = o.tax(ctx.tin);
    const net = o.rate * (1 - t);
    const end = amount * Math.pow(1 + net, years);
    const real = end / Math.pow(1 + infl / 100, years);
    return { ...o, t, net, end, real, realRate: (1 + net) / (1 + infl / 100) - 1 };
  });
  const hi = Math.max(amount, ...rows.map((r) => r.end));
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
      <Land i={0} className="cb-pane grid content-start gap-4 p-5 max-sm:p-4" label="Your numbers">
        <PaneHead title="Your numbers" info="Interest is taxed at source: 10% with a TIN, 15% without (change it in Settings). Sanchayapatra is shown at a flat 10%." />
        <NumIn label="Amount" prefix="৳" value={amount} onChange={setAmount} min={100} max={10000000} step={5000} />
        <NumIn label="Years" value={years} onChange={setYears} min={1} max={20} step={1} suffix="yrs" />
        <NumIn label="Inflation a year" value={infl} onChange={setInfl} min={0} max={30} step={0.5} suffix="%" hint="Prices rising eat into interest. The default is a recent figure." />
        <p className="cb-faint flex items-center gap-1.5 text-[12px]">Tax: {ctx.tin ? "TIN on file, 10%" : "no TIN, 15%"} · rates are samples <Verify /></p>
      </Land>
      <Land i={1} className="cb-pane overflow-hidden" label="Real return comparison">
        <div className="p-5 pb-3 max-sm:p-4 max-sm:pb-2"><PaneHead title={`${tk(amount)} after ${years} year${years > 1 ? "s" : ""}`} info="Dark bar: what you'd have. Light bar inside it: what that buys in today's prices. A real return below zero means your savings lose buying power." /></div>
        <ul className="m-0 grid list-none p-0">
          {rows.map((r) => (
            <li key={r.id} className="grid gap-2 border-t border-[var(--cb-line)] px-5 py-4 max-sm:px-4">
              <span className="flex flex-wrap items-baseline justify-between gap-2">
                <b className="font-semibold">{r.name}</b>
                <span className="text-[13px]">Real return <Change v={r.realRate * 100} suffix="% a year" /></span>
              </span>
              <span className="relative block h-3 overflow-hidden rounded-full bg-[var(--cb-well)]" aria-hidden="true">
                <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--cb-c1)]" style={{ width: `${(r.end / hi) * 100}%` }} />
                <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--cb-c3)]" style={{ width: `${(r.real / hi) * 100}%` }} />
              </span>
              <small className="cb-faint text-[12px]">
                {pct(r.rate, 2)} → {pct(r.net, 2)} after {Math.round(r.t * 100)}% tax → {tk(r.end)}, worth {tk(r.real)} in today&apos;s money. {r.note}
              </small>
              {r.id === "basket" && <button type="button" className="justify-self-start text-[12.5px] font-semibold underline underline-offset-[3px]" onClick={() => onOpenFund("NV-BONDS")}>Invest in the bond basket</button>}
            </li>
          ))}
        </ul>
      </Land>
    </div>
  );
}

/* =========================================================================
   Wallet and orders
   ========================================================================= */
function WalletView({ ctx }: { ctx: Ctx }) {
  const [action, setAction] = useState<"topup" | "withdraw">("topup");
  const [method, setMethod] = useState<Method>("bkash");
  const [amount, setAmount] = useState(1000);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const heldCash = ctx.orders.filter((o) => o.status === "queued" && o.side === "buy").reduce((a, o) => a + o.amount, 0);
  const invested = portfolio(ctx, ctx.holdings).stockValue + fundValue(ctx) + ctx.bonds.reduce((a, b) => a + b.amount, 0);
  const problem = amount < 100 ? "The smallest amount is ৳100."
    : action === "topup" && amount > TOPUP_MAX ? `You can add up to ${tk(TOPUP_MAX)} at a time.`
    : action === "withdraw" && amount > ctx.cash + 1e-6 ? `You have ${tk2(ctx.cash)} to withdraw.` : "";
  const submit = async () => {
    if (problem || busy) return;
    setBusy(true); setErr("");
    const e = await ctx.moveCash(action, amount, method);
    setBusy(false);
    if (e) setErr(e);
  };
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="grid content-start gap-4">
          <Stat i={0} tone label="Cash" value={ctx.cash} format={tk2} meta={heldCash ? `${tk(heldCash)} more is held for waiting orders` : "Ready to invest"} />
          <Stat i={1} label="Invested" value={invested} format={tk} meta="Stocks, funds and bonds at today's prices" />
        </div>
        <Land i={1} className="cb-pane grid content-start gap-4 p-5 max-sm:p-4" label="Add or withdraw money">
          <PaneHead title={action === "topup" ? "Add money" : "Withdraw"} info="Simulated: no real money moves and nothing connects to bKash, Nagad, Rocket or your bank yet.">
            <span className="ml-auto"><Segmented small label="Add or withdraw" value={action} onChange={(v) => { setAction(v); setErr(""); }} items={[{ id: "topup", label: "Add money" }, { id: "withdraw", label: "Withdraw" }]} /></span>
          </PaneHead>
          <div className="flex flex-wrap gap-2" role="group" aria-label={action === "topup" ? "Pay from" : "Send to"}>
            {(Object.keys(METHODS) as Method[]).map((m) => (
              <button key={m} type="button" onClick={() => setMethod(m)} aria-pressed={method === m}
                className={`rounded-full px-3.5 py-2 text-[13px] font-semibold ${method === m ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "cb-well hover:bg-[var(--cb-line)]"}`}>{m === "bank" ? "Bank" : METHODS[m]}</button>
            ))}
          </div>
          <NumIn label="Amount" prefix="৳" value={amount} onChange={setAmount} min={0} max={action === "topup" ? TOPUP_MAX : Math.max(0, Math.floor(ctx.cash))} step={500} />
          <div className="flex flex-wrap gap-2" aria-label="Quick amounts">
            {[500, 1000, 5000, 10000].map((v) => (
              <button key={v} type="button" onClick={() => setAmount(v)} aria-pressed={amount === v}
                className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold ${amount === v ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "cb-well hover:bg-[var(--cb-line)]"}`}>{tk(v)}</button>
            ))}
            {action === "withdraw" && <button type="button" onClick={() => setAmount(Math.floor(ctx.cash))} className="cb-well rounded-full px-3 py-1.5 text-[12.5px] font-semibold hover:bg-[var(--cb-line)]">All</button>}
          </div>
          {(problem || err) && <p className="text-[13px] text-[var(--cb-down)]" role="alert">{err || problem}</p>}
          <button type="button" className="cb-btn cb-btn-ink justify-center" disabled={!!problem || busy} onClick={submit}>
            {action === "topup" ? <ArrowDownLeft size={16} aria-hidden="true" /> : <ArrowUpRight size={16} aria-hidden="true" />}
            {busy ? "Working…" : action === "topup" ? `Add ${tk(amount)} from ${METHODS[method]}` : `Withdraw ${tk(amount)} to ${METHODS[method]}`}
          </button>
        </Land>
      </div>
      <Land i={2} className="cb-pane overflow-hidden" label="Cash history">
        <div className="p-5 pb-3 max-sm:p-4 max-sm:pb-2"><PaneHead title="Cash history" info="Every taka in and out: top-ups, withdrawals, and money spent or received on orders. The 50 most recent." /></div>
        <ul className="m-0 grid list-none p-0">
          {ctx.ledger.map((l, i) => (
            <li key={`${l.at}-${i}`} className="flex items-center gap-3 border-t border-[var(--cb-line)] px-5 py-3 max-sm:px-4">
              <span className={`grid h-8 w-8 flex-none place-items-center rounded-full ${l.amount >= 0 ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]" : "cb-well"}`} aria-hidden="true">
                {l.amount >= 0 ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
              </span>
              <span className="grid min-w-0 flex-1"><b className="truncate text-[13.5px] font-semibold">{l.note}</b><small className="cb-faint text-[12px]">{fmtWhen(new Date(l.at))}</small></span>
              <b className={`whitespace-nowrap text-[13.5px] font-semibold ${l.amount >= 0 ? "text-[var(--cb-up)]" : ""}`}>{l.amount >= 0 ? "+" : "−"}{tk2(Math.abs(l.amount))}</b>
            </li>
          ))}
        </ul>
      </Land>
    </div>
  );
}

const STATUS: Record<Order["status"], { label: string; tone: "warn" | "up" | "well" | "down" }> = {
  queued: { label: "Waiting", tone: "warn" }, filled: { label: "Filled", tone: "up" }, cancelled: { label: "Cancelled", tone: "well" }, rejected: { label: "Rejected", tone: "down" },
};

function OrdersView({ ctx }: { ctx: Ctx }) {
  const now = useNow();
  const [filter, setFilter] = useState<"all" | "queued" | "filled">("all");
  const open = marketOpen(now);
  const list = ctx.orders.filter((o) => filter === "all" || o.status === filter);
  const waiting = ctx.orders.filter((o) => o.status === "queued").length;
  return (
    <div className="grid gap-4">
      <Land i={0} className="cb-pane flex flex-wrap items-center gap-3 p-5 max-sm:p-4" label="Market status">
        <span className={`relative h-2.5 w-2.5 rounded-full ${open ? "cb-ping bg-[var(--cb-up)]" : "bg-[var(--cb-warn)]"}`} aria-hidden="true" />
        <div className="grid min-w-0 flex-1">
          <b className="font-semibold">{open ? "The DSE is open until 14:30" : `The DSE is closed. Next session: ${fmtWhen(nextOpen(now))}`}</b>
          <small className="cb-muted text-[12.5px]">{open ? "Stock orders fill at once at the last traded price." : "Stock orders wait and fill at the opening price. Funds, baskets and bonds fill at any time."} Trading hours: Sunday to Thursday, 10:00–14:30.</small>
        </div>
        {waiting > 0 && <Badge tone="warn">{waiting} waiting</Badge>}
      </Land>
      <Land i={1} className="cb-pane overflow-hidden" label="Orders">
        <div className="p-5 pb-3 max-sm:p-4 max-sm:pb-2">
          <PaneHead title="Orders" info="A waiting buy holds its cash until it fills; cancel it to get the cash back. A waiting sell holds the shares.">
            <span className="ml-auto"><Segmented small label="Show" value={filter} onChange={setFilter} items={[{ id: "all", label: "All" }, { id: "queued", label: "Waiting" }, { id: "filled", label: "Filled" }]} /></span>
          </PaneHead>
        </div>
        {list.length === 0 ? (
          <p className="cb-muted border-t border-[var(--cb-line)] px-5 py-6 text-[13.5px]">{filter === "queued" ? "Nothing waiting." : "No orders yet. Buy a stock from Market, or a fund or bond from Invest."}</p>
        ) : (
          <ul className="m-0 grid list-none p-0">
            {list.map((o) => {
              const st = STATUS[o.status];
              const unit = o.kind === "stock" ? "shares" : "units";
              return (
                <li key={o.id} className="flex flex-wrap items-center gap-3 border-t border-[var(--cb-line)] px-5 py-3 max-sm:px-4">
                  {o.kind === "stock" ? stockAvatar(o.code, 32) : fundAvatar(o.code, 32)}
                  <span className="grid min-w-0 flex-1 basis-[180px]">
                    <b className="truncate font-semibold">{o.side === "buy" ? "Buy" : "Sell"} {assetName(o.kind, o.code)}</b>
                    <small className="cb-faint text-[12px]">
                      {fmtWhen(new Date(o.createdAt))}
                      {o.kind === "bond" ? ` · ${tk(o.amount)}` : o.status === "filled" ? ` · ${fmtShares(o.units)} ${unit} at ${tk2(o.price ?? 0)}` : o.side === "buy" ? ` · ${tk(o.amount)}` : ` · ${fmtShares(o.units)} ${unit}`}
                      {o.note ? ` · ${o.note}` : ""}
                    </small>
                  </span>
                  {o.status === "filled" && o.kind !== "bond" && <b className="text-[13.5px] font-semibold">{o.side === "buy" ? "−" : "+"}{tk2(o.amount)}</b>}
                  <Badge tone={st.tone}>{st.label}</Badge>
                  {o.status === "queued" && <button type="button" className="cb-btn" onClick={() => ctx.cancel(o.id)}>Cancel</button>}
                </li>
              );
            })}
          </ul>
        )}
      </Land>
    </div>
  );
}

/* =========================================================================
   The nav
   ========================================================================= */
type View = "dashboard" | "market" | "funds" | "bonds" | "compare" | "wallet" | "orders" | "dividends" | "reinvest" | "purify" | "goals" | "qurbani" | "forex" | "news" | "settings";
interface NavItem { id: View; label: string; icon: LucideIcon; full?: boolean }
const PAGES: Record<View, NavItem> = {
  dashboard: { id: "dashboard", label: "Dashboard", icon: LayoutGrid },
  market: { id: "market", label: "Market", icon: ChartLine },
  funds: { id: "funds", label: "Funds & baskets", icon: Coins },
  bonds: { id: "bonds", label: "Bonds", icon: Landmark },
  compare: { id: "compare", label: "Compare savings", icon: Scale },
  wallet: { id: "wallet", label: "Wallet", icon: Wallet },
  orders: { id: "orders", label: "Orders", icon: ListChecks },
  dividends: { id: "dividends", label: "Dividends", icon: Coins },
  reinvest: { id: "reinvest", label: "Reinvesting", icon: Repeat },
  purify: { id: "purify", label: "Purification", icon: HandHeart },
  goals: { id: "goals", label: "Hajj & Umrah", icon: Plane },
  qurbani: { id: "qurbani", label: "Qurbani", icon: CalendarDays },
  forex: { id: "forex", label: "Forex rates", icon: ArrowLeftRight },
  news: { id: "news", label: "News", icon: Newspaper },
  settings: { id: "settings", label: "Settings", icon: Settings },
};
const TITLES: Record<View, string> = { ...Object.fromEntries(Object.values(PAGES).map((p) => [p.id, p.label])), dividends: "Dividend calculator" } as Record<View, string>;

type TabId = "dashboard" | "market" | "funds" | "wallet" | "dividends" | "goals" | "forex" | "news";
const TABS: TabId[] = ["dashboard", "market", "funds", "wallet", "dividends", "goals", "forex", "news"];
const TAB_LABEL: Record<TabId, string> = { dashboard: "Dashboard", market: "Market", funds: "Invest", wallet: "Wallet", dividends: "Dividends", goals: "Goals", forex: "Forex", news: "News" };
const SUBS: Partial<Record<TabId, { id: View; label: string }[]>> = {
  funds: [{ id: "funds", label: "Funds" }, { id: "bonds", label: "Bonds" }, { id: "compare", label: "Compare" }],
  wallet: [{ id: "wallet", label: "Wallet" }, { id: "orders", label: "Orders" }],
  dividends: [{ id: "dividends", label: "Calculator" }, { id: "reinvest", label: "Reinvest" }, { id: "purify", label: "Purification" }],
  goals: [{ id: "goals", label: "Hajj & Umrah" }, { id: "qurbani", label: "Qurbani" }],
};
const GROUP_OF: Partial<Record<View, TabId>> = { bonds: "funds", compare: "funds", orders: "wallet", reinvest: "dividends", purify: "dividends", qurbani: "goals" };
const tabOf = (v: View): TabId | null => GROUP_OF[v] ?? (TABS.includes(v as TabId) ? (v as TabId) : null);
const TABS_NARROW = 4;
const PHONE_MORE: { id: string; label: string; items: { id: View; sub?: boolean }[] }[] = [
  { id: "primary", label: "Pages", items: [{ id: "funds" }, { id: "bonds", sub: true }, { id: "compare", sub: true }, { id: "wallet" }, { id: "orders", sub: true }, { id: "dividends" }, { id: "reinvest", sub: true }, { id: "purify", sub: true }, { id: "goals" }, { id: "qurbani", sub: true }, { id: "forex" }, { id: "news" }] },
  { id: "tools", label: "Account", items: [{ id: "settings" }] },
];

function useMedia(query: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const sync = () => setOn(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [query]);
  return on;
}

/* ── The top bar's More menu (lg+, under 1440px) ───────────────────────── */
function MoreMenu({ items, view, onGo, onClose, triggerRef }: { items: TabId[]; view: View; onGo: (v: View) => void; onClose: () => void; triggerRef: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLDivElement>(null);
  const current = tabOf(view);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { onClose(); triggerRef.current?.focus(); } };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !triggerRef.current?.contains(t)) onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown); };
  }, [onClose, triggerRef]);
  return (
    <motion.div
      ref={ref}
      id="cb-more-menu"
      className="cb-float absolute right-0 top-[calc(100%+10px)] z-50 w-[248px] rounded-[20px] p-1.5"
      initial={{ opacity: 0, y: -6, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.14 } }}
      transition={{ duration: 0.3, ease: BACK }}
      style={{ transformOrigin: "top right" }}
    >
      <ul className="m-0 grid list-none gap-0.5 p-0">
        {items.map((id) => {
          const p = PAGES[id];
          const on = current === id;
          return (
            <li key={id}>
              <button
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => { onGo(id); onClose(); }}
                className={`flex h-11 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[14px] font-semibold transition-colors ${on ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "hover:bg-[var(--cb-well)]"}`}
              >
                <p.icon size={18} aria-hidden="true" className={on ? "" : "cb-muted"} />
                {p.label}
                {p.full ? <><Lock size={13} strokeWidth={2.2} aria-hidden="true" className="ml-auto opacity-55" /><span className="sr-only">, full template page</span></> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </motion.div>
  );
}

/* ── The phone's More sheet ────────────────────────────────────────────── */
function MoreSheet({ view, onGo, onClose, triggerRef }: { view: View; onGo: (v: View) => void; onClose: () => void; triggerRef: RefObject<HTMLButtonElement | null> }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => { onClose(); triggerRef.current?.focus(); }, [onClose, triggerRef]);
  useEffect(() => {
    (ref.current?.querySelector<HTMLElement>("[aria-current=page]") ?? ref.current?.querySelector<HTMLElement>("[data-sheet-item]"))?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key !== "Tab" || !ref.current) return;
      const els = [...ref.current.querySelectorAll<HTMLElement>("button")];
      const first = els[0], last = els[els.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    const mq = window.matchMedia("(min-width: 1024px)");
    const wide = () => { if (mq.matches) onClose(); };
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", wide);
    return () => { document.removeEventListener("keydown", onKey); mq.removeEventListener("change", wide); };
  }, [close, onClose]);
  return (
    <>
      <motion.button
        type="button"
        tabIndex={-1}
        aria-label="Close more pages"
        onClick={close}
        className="fixed inset-0 z-[44] cursor-default bg-[rgba(10,16,20,.32)] backdrop-blur-[2px] lg:hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />
      <motion.div
        ref={ref}
        id="cb-more-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="More pages"
        className="cb-float cb-scroll fixed inset-x-3 bottom-[calc(max(12px,env(safe-area-inset-bottom))+68px)] z-[45] mx-auto max-h-[calc(100dvh-110px)] max-w-[380px] overflow-y-auto rounded-[24px] p-2 text-[var(--cb-text)] lg:hidden"
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98, transition: { duration: 0.16 } }}
        transition={{ duration: 0.35, ease: BACK }}
        style={{ transformOrigin: "bottom center" }}
      >
        <div className="flex items-center justify-between px-2.5 pb-0.5 pt-1">
          <p className="text-[15px] font-bold">More</p>
          <button type="button" onClick={close} aria-label="Close" className="cb-muted grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {PHONE_MORE.map((g) => (
          <nav key={g.id} aria-labelledby={`cb-more-${g.id}`} className="mt-0.5">
            <p id={`cb-more-${g.id}`} className="cb-faint px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em]">{g.label}</p>
            <ul className="m-0 grid list-none gap-0.5 p-0">
              {g.items.map(({ id, sub }) => {
                const p = PAGES[id];
                const on = id === view;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      data-sheet-item=""
                      aria-current={on ? "page" : undefined}
                      onClick={() => { onGo(id); close(); }}
                      className={`flex h-11 w-full items-center gap-3 rounded-[14px] pr-3 text-left text-[14.5px] font-semibold transition-colors ${sub ? "pl-9" : "pl-3"} ${on ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "hover:bg-[var(--cb-well)]"}`}
                    >
                      <p.icon size={sub ? 16 : 18} aria-hidden="true" className={on ? "" : "cb-muted"} />
                      {p.label}
                      {p.full ? <><Lock size={13} strokeWidth={2.2} aria-hidden="true" className="ml-auto opacity-55" /><span className="sr-only">, full template page</span></> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        ))}
      </motion.div>
    </>
  );
}

/* =========================================================================
   The shell
   ========================================================================= */
interface Notice { id: string; icon: LucideIcon; text: string; when: string; go: View }

/** The demo's starting book: the sample portfolio and ৳10,000 cash. */
const DEMO_BOOK: Book = { cash: START_CASH, holdings: HOLDINGS, funds: [], bonds: SAMPLE_BOND_HOLDINGS, orders: [] };
/** Dated midnight Dhaka time of the demo's day: a fixed value, so the page can be prerendered. */
const DEMO_LEDGER: LedgerEntry[] = [{ at: new Date(TODAY.getTime() - 6 * 3600e3).toISOString(), kind: "start", amount: START_CASH, note: "Welcome balance (simulated)", orderId: null }];

export default function InvestDashboard({
  appName: appProp = "Nuvora",
  ownerName: ownerProp = "Nusrat Jahan",
  palette: paletteProp = "mono",
  theme: themeProp = "light",
  className = "",
}: InvestDashboardProps) {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [theme, setTheme] = useState<CorbelTheme>(themeProp);
  useEffect(() => { setTheme(themeProp); }, [themeProp]);
  const [palette, setPalette] = useState<CorbelPalette>(paletteProp);
  useEffect(() => { setPalette(paletteProp); }, [paletteProp]);
  const [ownerName, setOwnerName] = useState(ownerProp);
  useEffect(() => { setOwnerName(ownerProp); }, [ownerProp]);
  const [view, setView] = useState<View>("dashboard");
  const [tin, setTin] = useState(true);
  const [halalMode, setHalalMode] = useState(false);
  const [modes, setModes] = useState<Record<string, Mode>>(() => Object.fromEntries(HOLDINGS.map((h) => [h.code, HALAL_CODES.has(h.code) ? "reinvest" : "wallet"])));
  const [rollover, setRollover] = useState<Record<string, boolean>>({ tbill91: true, sukuk: true });
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const [given, setGiven] = useState<Set<string>>(() => new Set(["SQURPHARMA-0"]));
  const [hajj, setHajj] = useState<HajjPlan>(HAJJ_DEFAULT);
  const [qurbani, setQurbani] = useState<QurbaniPlan>(QURBANI_DEFAULT);
  const [book, setBook] = useState<Book>(DEMO_BOOK);
  const [ledger, setLedger] = useState<LedgerEntry[]>(DEMO_LEDGER);
  const holdings = book.holdings;
  const [prefs, setPrefs] = useState<Prefs>(DEMO_PREFS);
  const [calcCode, setCalcCode] = useState("SQURPHARMA");
  const [openStock, setOpenStock] = useState<string | null>(null);
  const [openFund, setOpenFund] = useState<string | null>(null);
  const [openBond, setOpenBond] = useState<string | null>(null);
  const [openNews, setOpenNews] = useState<string | null>(null);
  const [bell, setBell] = useState(false);
  const [unread, setUnread] = useState<Set<string>>(() => new Set(["n1", "n2", "n3"]));
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [moreMenu, setMoreMenu] = useState(false);
  const [moreSheet, setMoreSheet] = useState(false);
  const tabsWrap = useRef<HTMLDivElement>(null);
  const moreTabRef = useRef<HTMLElement | null>(null);
  const sheetBtnRef = useRef<HTMLButtonElement | null>(null);
  const wideTabs = useMedia("(min-width: 1440px)");
  const closeMenu = useCallback(() => setMoreMenu(false), []);
  const closeSheet = useCallback(() => setMoreSheet(false), []);
  useEffect(() => { if (wideTabs) setMoreMenu(false); }, [wideTabs]);
  const dse = useDse();

  const priceMap = useMemo(() => new Map(dse.quotes.map((q) => [q.code, q.ltp])), [dse.quotes]);
  const price = useCallback((code: string) => priceMap.get(code) || stockOf(code)?.samplePrice || 0, [priceMap]);
  const ratioOf = useCallback((code: string) => ratios[code] ?? stockOf(code)?.nonHalal ?? 0, [ratios]);
  const cseIdx = useApi<CseIndices>("/v1/cse/indices");
  const priceSrc = useMemo<PriceSource>(() => ({ stock: price, indices: dse.indices, cse: cseIdx.data ?? SAMPLE_CSE }), [price, dse.indices, cseIdx.data]);
  const fundPx = useCallback((code: string) => fundPrice(code, priceSrc, new Date()), [priceSrc]);
  const fundPct = useCallback((code: string) => fundChange(code, priceSrc, (c) => dse.quotes.find((q) => q.code === c)?.pct ?? 0), [priceSrc, dse.quotes]);

  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  /* Frontend-only build: everything runs in the browser on made-up data and nothing is saved. */
  const enginePrices = useMemo(() => ({ stock: price, fund: fundPx }), [price, fundPx]);
  const announce = useCallback((o: Order) => {
    const name = assetName(o.kind, o.code);
    if (o.side === "buy" && o.kind === "stock") setModes((m) => ({ ...m, [o.code]: m[o.code] ?? prefs.action }));
    toast(o.status === "queued" ? `${o.side === "buy" ? "Buy" : "Sell"} ${name}: waiting for the DSE to open (demo)`
      : o.kind === "bond" ? `Bought ${name} · ${tk(o.amount)} (demo)`
      : `${o.side === "buy" ? "Bought" : "Sold"} ${fmtShares(o.units)} ${o.kind === "stock" ? name : `units of ${name}`} · ${tk2(o.amount)} (demo)`);
  }, [prefs.action, toast]);

  const order = useCallback(async (req: OrderReq) => {
    const out = placeOrder(book, req, enginePrices, new Date(), `demo-${Date.now().toString(36)}`);
    if ("error" in out) return out.error;
    setBook(out.book); setLedger((l) => [...[...out.ledger].reverse(), ...l]); announce(out.order);
    return null;
  }, [announce, book, enginePrices]);

  const cancel = useCallback(async (id: string) => {
    const out = cancelOrder(book, id, new Date());
    if ("error" in out) { toast(out.error); return; }
    setBook(out.book); setLedger((l) => [...out.ledger, ...l]); toast("Order cancelled (demo)");
  }, [book, toast]);

  const cash = useCallback(async (action: "topup" | "withdraw", amount: number, method: Method) => {
    const out = moveCash(book, action, amount, method, new Date());
    if ("error" in out) return out.error;
    setBook(out.book); setLedger((l) => [...out.ledger, ...l]);
    toast(`${action === "topup" ? `Added ${tk(amount)} from` : `Withdrew ${tk(amount)} to`} ${METHODS[method]} (demo)`);
    return null;
  }, [book, toast]);

  /* waiting stock orders fill once the DSE opens: check every minute */
  useEffect(() => {
    const t = window.setInterval(() => {
      if (!book.orders.some((o) => o.status === "queued") || !marketOpen(new Date())) return;
      const s = settle(book, enginePrices, new Date());
      if (s.changed.length) { setBook(s.book); setLedger((l) => [...[...s.ledger].reverse(), ...l]); }
    }, 60000);
    return () => window.clearInterval(t);
  }, [book, enginePrices]);

  const go = useCallback((v: View) => {
    setView(v);
    setBell(false);
    setMoreMenu(false);
    mainRef.current?.scrollTo({ top: 0 });
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 1023.98px)").matches) {
      const top = rootRef.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) window.scrollBy({ top, behavior: reduce ? "auto" : "smooth" });
    }
  }, [reduce]);

  const toggleTheme = (btn: HTMLElement | null) => setThemeTo(theme === "dark" ? "light" : "dark", btn);
  const setThemeTo = (next: CorbelTheme, btn?: HTMLElement | null) => {
    if (next === theme) return;
    const flip = () => { if (rootRef.current) rootRef.current.dataset.theme = next; setTheme(next); };
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || reduce || !btn) { flip(); return; }
    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    doc.startViewTransition(flip).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 620, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" },
      );
    }).catch(() => { /* the wipe is decoration */ });
  };

  useEffect(() => {
    if (!bell) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setBell(false); };
    const onDown = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest("[data-cb-bell]")) setBell(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown); };
  }, [bell]);

  const ctx: Ctx = {
    price, quotes: dse.quotes, dseStatus: dse.status, dseAt: dse.at, tin, modes, ratios, ratioOf, hajj, holdings,
    cash: book.cash, funds: book.funds, bonds: book.bonds, orders: book.orders, ledger, indices: dse.indices, cse: priceSrc.cse,
    fundPrice: fundPx, fundPct, order, cancel, moveCash: cash, signedIn: false, onGo: go, toast,
  };

  /* notifications from the live state */
  const notices: Notice[] = useMemo(() => {
    const soon = holdings.map((h) => stockOf(h.code)).filter((s): s is NonNullable<typeof s> => !!s)
      .map((s) => ({ s, d: daysBetween(TODAY, iso(s.recordDate)) })).filter((x) => x.d >= 0).sort((a, b) => a.d - b.d)[0];
    const due = payments("cur", holdings).filter((p) => HALAL_CODES.has(p.code) && !p.expected && !given.has(`${p.code}-${p.month}`)).reduce((a, p) => a + p.gross * ratioOf(p.code), 0);
    const hj = hajjNumbers(hajj);
    const list: Notice[] = [];
    if (soon) list.push({ id: "n1", icon: CalendarDays, text: `${soon.s.code} record date: ${fmtDate(iso(soon.s.recordDate))}. Hold your shares by then.`, when: `in ${soon.d} days`, go: "dividends" });
    if (due > 0) list.push({ id: "n2", icon: HandHeart, text: `Purification due: ${tk2(due)} from halal dividends`, when: "this year", go: "purify" });
    list.push(hj.behind
      ? { id: "n3", icon: TriangleAlert, text: `${hajj.trip === "hajj" ? "Hajj" : "Umrah"} goal is behind: save ${tk(hj.need)} a month`, when: "today", go: "goals" }
      : { id: "n3", icon: Plane, text: `${hajj.trip === "hajj" ? "Hajj" : "Umrah"} goal on track: ${Math.round(hj.funded * 100)}% funded`, when: "today", go: "goals" });
    list.push({ id: "n4", icon: Newspaper, text: "SQURPHARMA published Q1 results", when: "3 days ago", go: "news" });
    return list;
  }, [given, ratioOf, hajj, holdings]);

  const unreadN = notices.filter((n) => unread.has(n.id)).length;

  const curTab = tabOf(view);
  const shownTabs = wideTabs ? TABS : TABS.slice(0, TABS_NARROW);
  const overTabs = wideTabs ? [] : TABS.slice(TABS_NARROW);
  const curInMore = curTab !== null && overTabs.includes(curTab);
  const tabValue: TabId | "more" | null = curInMore ? "more" : curTab;
  const tabItems: PillItem<TabId | "more">[] = [
    ...shownTabs.map((id) => ({ id, label: TAB_LABEL[id] })),
    ...(overTabs.length
      ? [{
          id: "more" as const,
          label: "More",
          current: false,
          trail: <ChevronDown size={14} strokeWidth={2.4} aria-hidden="true" className={`-ml-0.5 transition-transform ${moreMenu ? "rotate-180" : ""}`} />,
          sr: curInMore && curTab ? `, showing ${PAGES[curTab].label}` : undefined,
          attrs: { "aria-expanded": moreMenu, "aria-controls": moreMenu ? "cb-more-menu" : undefined },
        }]
      : []),
  ];
  const subs = curTab ? SUBS[curTab] : undefined;

  const inSheet = !["dashboard", "market"].includes(view);
  const dockBtns: { id: string; label: string; icon: LucideIcon; onClick: (el: HTMLButtonElement) => void; current?: boolean; expanded?: boolean; bell?: boolean; className?: string }[] = [
    { id: "settings", label: "Settings", icon: Settings, onClick: () => go("settings"), current: view === "settings", className: "max-lg:hidden" },
    { id: "more", label: "More pages", icon: MoreHorizontal, onClick: () => { setBell(false); setMoreSheet((o) => !o); }, expanded: moreSheet, className: "lg:hidden" },
    { id: "bell", label: "Notifications", icon: Bell, onClick: () => setBell((b) => !b), expanded: bell, bell: true },
    { id: "theme", label: theme === "dark" ? "Switch to light theme" : "Switch to dark theme", icon: theme === "dark" ? Sun : Moon, onClick: (el) => toggleTheme(el) },
  ];
  const openCalc = (code: string) => { setCalcCode(code); setOpenStock(null); setOpenNews(null); go("dividends"); };
  const dsex = dse.indices.dsex;

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} data-theme={theme} data-palette={palette} className={`cb relative isolate w-full min-w-0 overflow-x-clip lg:h-[100dvh] lg:overflow-hidden ${className}`}>
        <style>{STYLE}</style>
        <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden lg:absolute" aria-hidden="true"><i /><i /><i /></div>

        <div className="relative mx-auto flex w-full max-w-[100rem] flex-col lg:h-full">
          {/* the dock: a dark pill at the left edge (lg+), a bar at the bottom below */}
          <div className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:absolute lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center">
            <motion.nav
              aria-label="Tools"
              data-cb-bell=""
              className="relative flex gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,.5)] lg:flex-col lg:p-2 [.cb[data-theme=dark]_&]:shadow-[inset_0_0_0_1px_var(--cb-line),0_20px_40px_-18px_rgba(0,0,0,.6)] [.cb[data-theme=dark]_&]:backdrop-blur-[18px]"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, ease: EXPO, delay: 0.1 }}
            >
              <button type="button" onClick={() => go("dashboard")} aria-current={view === "dashboard" ? "page" : undefined} aria-label="Dashboard" className="cb-dock-btn lg:hidden"><Logo className="h-[18px] w-[18px]" /></button>
              <button type="button" onClick={() => go("market")} aria-current={view === "market" ? "page" : undefined} aria-label="Market" className="cb-dock-btn lg:hidden"><ChartLine size={18} aria-hidden="true" /></button>
              <span className="mx-1 my-2.5 w-px bg-white/15 lg:hidden" aria-hidden="true" />
              {dockBtns.map((b) => (
                <div key={b.id} className="contents">
                  {b.id === "bell" && <span className="mx-1 my-2.5 w-px bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto" aria-hidden="true" />}
                  <button
                    type="button"
                    ref={b.id === "more" ? sheetBtnRef : undefined}
                    onClick={(e) => b.onClick(e.currentTarget)}
                    aria-label={b.id === "more" && inSheet ? `${b.label}, showing ${PAGES[view].label}` : b.label}
                    aria-current={b.current ? "page" : undefined}
                    aria-expanded={b.bell || b.id === "more" ? b.expanded : undefined}
                    aria-haspopup={b.bell || b.id === "more" ? "dialog" : undefined}
                    aria-controls={b.id === "more" && b.expanded ? "cb-more-sheet" : undefined}
                    data-on={b.id === "more" && inSheet ? "true" : undefined}
                    className={`cb-dock-btn ${b.className ?? ""}`}
                  >
                    <motion.span key={b.id === "theme" ? theme : b.id} className="inline-flex" initial={b.id === "theme" ? { opacity: 0, scale: 0.8 } : false} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: BACK }}>
                      <b.icon size={18} aria-hidden="true" />
                    </motion.span>
                    {b.bell && unreadN > 0 && <span className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-[var(--cb-down)] shadow-[0_0_0_2px_var(--cb-dock)]" aria-hidden="true" />}
                    <span className="cb-tipr">{b.id === "theme" ? "Theme" : b.label}</span>
                  </button>
                </div>
              ))}

              <AnimatePresence>
                {bell && (
                  <div className="absolute bottom-[calc(100%+10px)] left-1/2 w-[min(360px,calc(100vw-24px))] -translate-x-1/2 lg:bottom-auto lg:left-[calc(100%+14px)] lg:top-1/2 lg:translate-x-0 lg:-translate-y-1/2">
                    <motion.div role="dialog" aria-label="Notifications" className="cb-float overflow-hidden rounded-[22px] text-[var(--cb-text)]"
                      initial={{ opacity: 0, scale: 0.95, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: 4, transition: { duration: 0.15 } }} transition={{ duration: 0.35, ease: BACK }}>
                      <div className="flex items-center justify-between border-b border-[var(--cb-line)] px-4 py-3.5">
                        <b className="text-sm font-bold">Notifications</b>
                        <button type="button" className="text-[12.5px] font-semibold text-[var(--cb-primary-ink)] hover:underline" onClick={() => setUnread(new Set())}>Mark all read</button>
                      </div>
                      <ul className="m-0 list-none p-0">
                        {notices.map((n, i) => {
                          const on = unread.has(n.id);
                          return (
                            <motion.li key={n.id} className={`border-b border-[var(--cb-line)] transition-colors last:border-b-0 ${on ? "bg-[color-mix(in_srgb,var(--cb-primary-soft)_55%,transparent)]" : ""}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.04, duration: 0.4 }}>
                              <button type="button" className="flex w-full gap-[11px] px-4 py-3 text-left hover:bg-[var(--cb-well)]" onClick={() => { setUnread((u) => { const x = new Set(u); x.delete(n.id); return x; }); go(n.go); }}>
                                <span className="cb-well grid h-8 w-8 flex-none place-items-center rounded-full text-[var(--cb-primary)]"><n.icon size={16} aria-hidden="true" /></span>
                                <span className="min-w-0"><p className="text-[13.5px]">{n.text}</p><small className="cb-faint text-xs">{n.when}{on ? " · new" : ""}</small></span>
                              </button>
                            </motion.li>
                          );
                        })}
                      </ul>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </motion.nav>
          </div>

          {/* top bar */}
          <motion.header
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-4 pb-3 pt-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-5 lg:pb-5 lg:pl-[104px] lg:pr-7 lg:pt-[22px]"
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EXPO }}
          >
            <button type="button" onClick={() => go("dashboard")} className="inline-flex min-w-0 items-center gap-2.5 rounded-[14px] text-left" aria-label={`${appProp}: dashboard`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo.png" alt="" width={57} height={36} className="h-9 w-auto flex-none select-none" />
              <span className="grid min-w-0 leading-[1.2]">
                <b className="truncate text-[17px] font-bold tracking-[-0.02em] max-md:text-[15px]">{appProp}</b>
                <small className="cb-muted whitespace-nowrap text-xs max-xl:hidden">Simulated portfolio · DSE</small>
              </span>
            </button>
            <div ref={tabsWrap} className="relative hidden min-w-0 justify-self-center lg:block">
              <PillTabs<TabId | "more">
                variant="ink"
                label="Primary"
                value={tabValue}
                onSelect={(v) => {
                  if (v !== "more") { go(v); return; }
                  moreTabRef.current = tabsWrap.current?.querySelector<HTMLElement>('[data-tab="more"]') ?? null;
                  setMoreMenu((o) => !o);
                }}
                items={tabItems}
              />
              <AnimatePresence>
                {moreMenu && overTabs.length > 0 && <MoreMenu items={overTabs} view={view} onGo={go} onClose={closeMenu} triggerRef={moreTabRef} />}
              </AnimatePresence>
            </div>
            <div className="flex items-center gap-2.5 justify-self-end">
              <button type="button" onClick={() => go("wallet")} title="Cash in your wallet. Opens Wallet."
                className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-[var(--cb-glass-2)] px-4 text-[13.5px] font-semibold shadow-[inset_0_0_0_1px_var(--cb-rim)] max-md:hidden">
                <Wallet size={16} aria-hidden="true" />{tk(book.cash)}<span className="sr-only"> cash</span>
              </button>
              <span className="max-xl:hidden"><Badge tone={tin ? "up" : "warn"}>{tin ? "TIN on file" : "No TIN: 15% tax"}</Badge></span>
            </div>
          </motion.header>

          <main ref={mainRef} className="cb-scroll min-w-0 flex-1 px-4 pb-[120px] sm:px-6 lg:overflow-y-auto lg:pb-10 lg:pl-[104px] lg:pr-7">
            <div className="mb-5 flex min-h-12 flex-wrap items-center gap-x-[clamp(20px,2.4vw,36px)] gap-y-3 max-md:mb-4">
              <RiseTitle key={view} text={TITLES[view]} />
              {subs && (
                <motion.div key={`sub-${curTab}`} className="min-w-0 max-w-full max-md:order-3" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, ease: EXPO }}>
                  <PillTabs<View> variant="glass" label="In this section" value={view} onSelect={go} items={subs.map((x) => ({ id: x.id, label: x.label }))} />
                </motion.div>
              )}
              <button type="button" onClick={() => go("market")}
                className="ml-auto inline-flex h-[34px] items-center gap-[7px] rounded-full bg-[var(--cb-mint)] pl-3 pr-[13px] text-[13.5px] font-semibold text-[#14202a] [.cb[data-palette=mono][data-theme=dark]_&]:bg-[var(--cb-glass-2)] [.cb[data-palette=mono][data-theme=dark]_&]:text-[var(--cb-text)] [.cb[data-palette=mono]:not([data-theme=dark])_&]:shadow-[inset_0_0_0_1px_var(--cb-line)]"
                title={dse.status === "live" ? "DSEX index, delayed. Opens the market." : "DSEX index, sample value"}>
                <span className={`${dse.status === "live" ? "cb-ping" : ""} relative h-[7px] w-[7px] rounded-full bg-current`} aria-hidden="true" />
                <span className="font-medium">DSEX</span>
                <Odometer value={dsex.value} />
                <span className="sr-only">DSEX {num(dsex.value)}, {signed(dsex.changePercent)}%</span>
                <span className={`font-medium max-md:hidden ${dsex.change < 0 ? "text-[#8f3220]" : "text-[#1b5e4a]"} [.cb[data-palette=mono][data-theme=dark]_&]:text-[var(--cb-text)]`} aria-hidden="true">{signed(dsex.changePercent)}%</span>
              </button>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={view} exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}>
                {!OPEN_VIEWS.has(view) ? <Unavailable title={TITLES[view]} onBack={() => go("dashboard")} /> : <>
                {view === "dashboard" && <DashboardView key={halalMode ? "halal" : "all"} ctx={ctx} initialScope={halalMode ? "halal" : "all"} />}
                {view === "market" && <MarketView ctx={ctx} indices={dse.indices} onOpen={setOpenStock} />}
                {view === "funds" && <FundsView ctx={ctx} onOpen={setOpenFund} />}
                {view === "bonds" && <BondsView ctx={ctx} onOpenFund={setOpenFund} onOpenBond={setOpenBond} />}
                {view === "compare" && <CompareView ctx={ctx} onOpenFund={setOpenFund} />}
                {view === "wallet" && <WalletView ctx={ctx} />}
                {view === "orders" && <OrdersView ctx={ctx} />}
                {view === "dividends" && <CalculatorView ctx={ctx} code={calcCode} setCode={setCalcCode} setTin={setTin} />}
                {view === "reinvest" && <ReinvestView ctx={ctx}
                  setMode={(c, m) => { setModes((x) => ({ ...x, [c]: m })); }}
                  rollover={rollover}
                  setRollover={(id, v) => { setRollover((x) => ({ ...x, [id]: v })); }} />}
                {view === "purify" && (
                  <PurifyView ctx={ctx}
                    setRatio={(c, r) => {
                      const y = { ...ratios }; if (r === null) delete y[c]; else y[c] = r;
                      setRatios(y);
                    }}
                    given={given}
                    toggleGiven={(id) => {
                      const x = new Set(given); const nowGiven = !x.has(id); if (nowGiven) x.add(id); else x.delete(id);
                      setGiven(x);
                    }} />
                )}
                {view === "goals" && <HajjView plan={hajj} setPlan={setHajj} toast={toast} />}
                {view === "qurbani" && <QurbaniView plan={qurbani} setPlan={setQurbani} toast={toast} />}
                {view === "forex" && <ForexView />}
                {view === "news" && <NewsView ctx={ctx} indices={dse.indices} onOpen={setOpenNews} />}
                {view === "settings" && (
                  <SettingsView theme={theme} palette={palette} onTheme={setThemeTo} onPalette={setPalette} owner={ownerName} tin={tin} halal={halalMode} prefs={prefs}
                    onSave={({ name, tin: t, halal, action, phone, notify }) => {
                      setOwnerName(name); setTin(t); setHalalMode(halal);
                      setPrefs((p) => ({ ...p, phone, notify, action })); /* action: the default for holdings bought later */
                    }}
                    toast={toast} />
                )}
                </>}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <AnimatePresence>
          {moreSheet && <MoreSheet view={view} onGo={go} onClose={closeSheet} triggerRef={sheetBtnRef} />}
        </AnimatePresence>

        <StockSheet code={openStock} ctx={ctx} onClose={() => setOpenStock(null)} onCalc={openCalc} />
        <NewsSheet id={openNews} onClose={() => setOpenNews(null)} onCalc={openCalc} />
        <FundSheet code={openFund} ctx={ctx} onClose={() => setOpenFund(null)} />
        <BondSheet id={openBond} ctx={ctx} onClose={() => setOpenBond(null)} />

        <div className="pointer-events-none fixed inset-x-3 bottom-[92px] z-[90] grid justify-items-center gap-2 lg:bottom-[18px]" role="status" aria-live="polite">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div key={t.id} layout
                className="pointer-events-auto flex max-w-[min(400px,calc(100vw-36px))] items-center gap-2.5 rounded-full bg-[var(--cb-pill)] py-2.5 pl-2.5 pr-4 text-[13.5px] font-semibold text-[var(--cb-on-pill)] shadow-[var(--cb-shadow-pop)]"
                initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.2 } }} transition={{ duration: 0.45, ease: BACK }}>
                <span className="grid h-[26px] w-[26px] flex-none place-items-center rounded-full bg-[var(--cb-mint)] text-[#14202a] shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]"><Check size={14} strokeWidth={2.4} aria-hidden="true" /></span>
                {t.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
