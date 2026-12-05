/* =========================================================================
   The simulated brokerage: cash, orders and what you own. Pure functions on
   a "book", run by the server for signed-in users (inside a transaction,
   with prices it fetches itself) and by the browser for the demo.

   Rules
   - Stocks fill at the last price while the DSE is open; otherwise the
     order waits ("queued") for the next session. A queued buy holds its
     cash until it fills or is cancelled.
   - Funds and baskets fill at once at the current unit price.
   - Single bonds are bought at once and held to maturity.
   ========================================================================= */
import type { Holding } from "./invest";
import { BOND_MIN, FUND_MIN, addMonths, bondOf, fundOf, marketOpen } from "./products";

export type AssetKind = "stock" | "fund" | "bond";
export type Side = "buy" | "sell";
export type OrderStatus = "queued" | "filled" | "cancelled" | "rejected";

export interface Order {
  id: string;
  kind: AssetKind;
  code: string;
  side: Side;
  /** Taka: what a buy spends, or what a sell received once filled. */
  amount: number;
  /** Units bought once filled, or units a sell asks to sell. */
  units: number;
  price: number | null;
  status: OrderStatus;
  createdAt: string;
  filledAt: string | null;
  note: string;
}
export interface Position { code: string; units: number; avgCost: number }
export interface BondHolding { id: string; bondId: string; amount: number; rate: number; boughtOn: string; maturity: string }
export type LedgerKind = "start" | "topup" | "withdraw" | "order";
export interface LedgerEntry { at: string; kind: LedgerKind; amount: number; note: string; orderId: string | null }

export interface Book { cash: number; holdings: Holding[]; funds: Position[]; bonds: BondHolding[]; orders: Order[] }
/** Unit prices now; 0 means no price is available. */
export interface Prices { stock: (code: string) => number; fund: (code: string) => number }
export interface OrderReq { kind: AssetKind; code: string; side: Side; amount?: number; units?: number }
export type Outcome = { book: Book; order: Order; ledger: LedgerEntry[] } | { error: string };

export const START_CASH = 10000;
export const TOPUP_MAX = 100000;
export const ORDER_MAX = 1000000;
export const METHODS = { bkash: "bKash", nagad: "Nagad", rocket: "Rocket", bank: "bank account" } as const;
export type Method = keyof typeof METHODS;

const r2 = (n: number) => Math.round(n * 100) / 100;
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;
const r6 = (n: number) => Math.round(n * 1e6) / 1e6;
const EPS = 1e-6;
const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const assetName = (kind: AssetKind, code: string) => (kind === "fund" ? fundOf(code)?.name : kind === "bond" ? bondOf(code)?.name : undefined) ?? code;

/** Shares or units owned that are not already promised to a queued sell. */
export function available(book: Book, kind: AssetKind, code: string) {
  const owned = kind === "stock" ? book.holdings.find((h) => h.code === code)?.shares ?? 0
    : kind === "fund" ? book.funds.find((p) => p.code === code)?.units ?? 0 : 0;
  const promised = book.orders.filter((o) => o.status === "queued" && o.side === "sell" && o.kind === kind && o.code === code).reduce((a, o) => a + o.units, 0);
  return Math.max(0, owned - promised);
}

function addUnits<T extends { code: string; avgCost: number }>(list: T[], code: string, units: number, price: number, make: (u: number, c: number) => T, unitsOf: (x: T) => number): T[] {
  const cur = list.find((x) => x.code === code);
  const have = cur ? unitsOf(cur) : 0;
  const total = have + units;
  const next = make(r6(total), r4(((have * (cur?.avgCost ?? 0)) + units * price) / total));
  return cur ? list.map((x) => (x.code === code ? next : x)) : [...list, next];
}
function removeUnits<T extends { code: string }>(list: T[], code: string, units: number, unitsOf: (x: T) => number, set: (x: T, u: number) => T): T[] {
  return list.flatMap((x) => {
    if (x.code !== code) return [x];
    const left = r6(unitsOf(x) - units);
    return left > EPS ? [set(x, left)] : [];
  });
}

/** Adds bought units to the book (cash is handled by the caller). */
function credit(book: Book, kind: AssetKind, code: string, units: number, price: number): Book {
  if (kind === "stock") return { ...book, holdings: addUnits(book.holdings, code, units, price, (u, c) => ({ code, shares: u, avgCost: c }), (h) => h.shares) };
  return { ...book, funds: addUnits(book.funds, code, units, price, (u, c) => ({ code, units: u, avgCost: c }), (p) => p.units) };
}
function debit(book: Book, kind: AssetKind, code: string, units: number): Book {
  if (kind === "stock") return { ...book, holdings: removeUnits(book.holdings, code, units, (h) => h.shares, (h, u) => ({ ...h, shares: u })) };
  return { ...book, funds: removeUnits(book.funds, code, units, (p) => p.units, (p, u) => ({ ...p, units: u })) };
}

export function placeOrder(book: Book, req: OrderReq, prices: Prices, now: Date, id: string): Outcome {
  const at = now.toISOString();
  const name = assetName(req.kind, req.code);
  const order: Order = { id, kind: req.kind, code: req.code, side: req.side, amount: 0, units: 0, price: null, status: "filled", createdAt: at, filledAt: at, note: "" };

  if (req.side === "buy") {
    const amount = r2(req.amount ?? 0);
    const min = req.kind === "bond" ? BOND_MIN : req.kind === "fund" ? FUND_MIN : 100;
    if (!(amount >= min)) return { error: `The smallest order is ${tk(min)}.` };
    if (amount > ORDER_MAX) return { error: `The largest order is ${tk(ORDER_MAX)}.` };
    if (amount > book.cash + EPS) return { error: `Not enough cash: you have ${tk(book.cash)}. Add money in Wallet.` };
    order.amount = amount;

    if (req.kind === "bond") {
      const b = bondOf(req.code);
      if (!b) return { error: "Unknown bond." };
      const dk = new Date(now.getTime() + 6 * 3600e3); // the date in Dhaka
      const today = new Date(Date.UTC(dk.getUTCFullYear(), dk.getUTCMonth(), dk.getUTCDate()));
      const holding: BondHolding = { id: `${b.id}-${id}`, bondId: b.id, amount, rate: b.rate, boughtOn: today.toISOString().slice(0, 10), maturity: addMonths(today, b.months).toISOString().slice(0, 10) };
      Object.assign(order, { units: amount, price: 1, note: `Matures ${holding.maturity}` });
      return { book: { ...book, cash: r2(book.cash - amount), bonds: [...book.bonds, holding], orders: [order, ...book.orders] }, order, ledger: [{ at, kind: "order", amount: -amount, note: `Bought ${name}`, orderId: id }] };
    }
    const price = req.kind === "fund" ? prices.fund(req.code) : prices.stock(req.code);
    if (req.kind === "fund" && !fundOf(req.code)) return { error: "Unknown fund." };
    if (!(price > 0)) return { error: `No price for ${name} right now. Try again shortly.` };
    if (req.kind === "stock" && !marketOpen(now)) {
      Object.assign(order, { status: "queued", filledAt: null, note: "Waiting for the DSE to open" });
      return { book: { ...book, cash: r2(book.cash - amount), orders: [order, ...book.orders] }, order, ledger: [{ at, kind: "order", amount: -amount, note: `Held for ${name} order`, orderId: id }] };
    }
    const units = r6(amount / price);
    Object.assign(order, { units, price: r4(price) });
    const next = credit({ ...book, cash: r2(book.cash - amount) }, req.kind, req.code, units, price);
    return { book: { ...next, orders: [order, ...book.orders] }, order, ledger: [{ at, kind: "order", amount: -amount, note: `Bought ${name}`, orderId: id }] };
  }

  /* sell */
  if (req.kind === "bond") return { error: "Single bonds are held to maturity. The bond basket can be sold any day." };
  const units = r6(req.units ?? 0);
  if (!(units > 0)) return { error: "Enter how many units to sell." };
  const free = available(book, req.kind, req.code);
  if (units > free + EPS) return { error: `You can sell up to ${free.toLocaleString("en-IN", { maximumFractionDigits: 4 })}.` };
  order.units = units;
  const price = req.kind === "fund" ? prices.fund(req.code) : prices.stock(req.code);
  if (!(price > 0)) return { error: `No price for ${name} right now. Try again shortly.` };
  if (req.kind === "stock" && !marketOpen(now)) {
    Object.assign(order, { status: "queued", filledAt: null, note: "Waiting for the DSE to open" });
    return { book: { ...book, orders: [order, ...book.orders] }, order, ledger: [] };
  }
  const proceeds = r2(units * price);
  Object.assign(order, { amount: proceeds, price: r4(price) });
  const next = debit({ ...book, cash: r2(book.cash + proceeds) }, req.kind, req.code, units);
  return { book: { ...next, orders: [order, ...book.orders] }, order, ledger: [{ at, kind: "order", amount: proceeds, note: `Sold ${name}`, orderId: id }] };
}

export function cancelOrder(book: Book, id: string, now: Date): Outcome {
  const o = book.orders.find((x) => x.id === id);
  if (!o) return { error: "Order not found." };
  if (o.status !== "queued") return { error: "Only waiting orders can be cancelled." };
  const order: Order = { ...o, status: "cancelled", note: "Cancelled by you" };
  const refund = o.side === "buy" ? o.amount : 0;
  const ledger: LedgerEntry[] = refund ? [{ at: now.toISOString(), kind: "order", amount: refund, note: `Refund: ${assetName(o.kind, o.code)} order cancelled`, orderId: id }] : [];
  return { book: { ...book, cash: r2(book.cash + refund), orders: book.orders.map((x) => (x.id === id ? order : x)) }, order, ledger };
}

/** Fills waiting stock orders when the DSE is open, oldest first. */
export function settle(book: Book, prices: Prices, now: Date): { book: Book; changed: Order[]; ledger: LedgerEntry[] } {
  if (!marketOpen(now)) return { book, changed: [], ledger: [] };
  let b = book;
  const changed: Order[] = [];
  const ledger: LedgerEntry[] = [];
  const at = now.toISOString();
  for (const o of [...book.orders].filter((x) => x.status === "queued").sort((x, y) => x.createdAt.localeCompare(y.createdAt))) {
    const price = prices.stock(o.code);
    if (!(price > 0)) continue;
    let done: Order;
    if (o.side === "buy") {
      const units = r6(o.amount / price);
      b = credit(b, o.kind, o.code, units, price);
      done = { ...o, units, price: r4(price), status: "filled", filledAt: at, note: "" };
    } else {
      const owned = b.holdings.find((h) => h.code === o.code)?.shares ?? 0;
      if (o.units > owned + EPS) {
        done = { ...o, status: "rejected", note: "You no longer had enough shares" };
      } else {
        const proceeds = r2(o.units * price);
        b = debit({ ...b, cash: r2(b.cash + proceeds) }, o.kind, o.code, o.units);
        done = { ...o, amount: proceeds, price: r4(price), status: "filled", filledAt: at, note: "" };
        ledger.push({ at, kind: "order", amount: proceeds, note: `Sold ${o.code}`, orderId: o.id });
      }
    }
    b = { ...b, orders: b.orders.map((x) => (x.id === o.id ? done : x)) };
    changed.push(done);
  }
  return { book: b, changed, ledger };
}

export function moveCash(book: Book, action: "topup" | "withdraw", amount: number, method: Method, now: Date): { book: Book; ledger: LedgerEntry[] } | { error: string } {
  const a = r2(amount);
  if (!(a >= 100)) return { error: "The smallest amount is ৳100." };
  if (action === "topup") {
    if (a > TOPUP_MAX) return { error: `You can add up to ${tk(TOPUP_MAX)} at a time.` };
    return { book: { ...book, cash: r2(book.cash + a) }, ledger: [{ at: now.toISOString(), kind: "topup", amount: a, note: `Added from ${METHODS[method]}`, orderId: null }] };
  }
  if (a > book.cash + EPS) return { error: `You have ${tk(book.cash)} to withdraw.` };
  return { book: { ...book, cash: r2(book.cash - a) }, ledger: [{ at: now.toISOString(), kind: "withdraw", amount: -a, note: `Withdrawn to ${METHODS[method]}`, orderId: null }] };
}
