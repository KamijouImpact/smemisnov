// Small shared tools: money (₱), dates, product names, search and the "run an action" helper.
import { Named } from "../types";

export const money = (v: number | null | undefined) => (v === null || v === undefined ? "-" : `₱${v.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
/* the database stores times as "2026-11-18 14:30:00" in Philippine time */
export const ts = (s: string | null | undefined) => (s ? Date.parse(s.replace(" ", "T") + "+08:00") : 0);
export const fmtDate = (s: string | null | undefined) => (s ? new Date(ts(s)).toLocaleDateString("en-PH", { day: "numeric", month: "short", year: "numeric" }) : "-");
export const whenText = (s: string | null | undefined) => (s ? new Date(ts(s)).toLocaleString("en-PH", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "-");
export const DAY = 864e5;
export const daysSince = (s: string) => Math.floor((Date.now() - ts(s)) / DAY);
export const today = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
export const daysAgo = (n: number) => new Date(Date.now() + 8 * 36e5 - n * DAY).toISOString().slice(0, 10);

/* "Mega Sardines in Tomato Sauce · 155 g · case" style label: brand + product, then the variation unless it is Standard */
export const itemName = (x: { product_name: string; brand_name: string | null }) => `${x.brand_name ? x.brand_name + " " : ""}${x.product_name}`;
export const itemLabel = (x: Named) => `${itemName(x)}${x.variation_name && x.variation_name !== "Standard" ? " · " + x.variation_name : ""}${x.unit_name ? " · " + x.unit_name : ""}`;

/* search ignores capital letters, extra spaces and accents (same idea as BRAND.search_key in the database) */
export const searchKey = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export const businessTypes = ["Sari-sari store", "Grocery", "Convenience store", "Clothing and footwear shop", "Gadget and computer shop", "School and office supply store", "Beauty store", "Hardware store", "Pet supply store", "Gift, toy or homeware shop", "Gardening supplies", "Vehicle accessories", "Other retailer"];
export const productTypes = ["Packaged Product", "Clothing", "Gadget", "General Retail"];

/* which variation fields each product type uses (must match tc.type_fields in the database) */
export const typeFields: Record<string, string[]> = {
  "Packaged Product": ["flavor", "net", "other_details"],
  Clothing: ["size", "color", "other_details"],
  Gadget: ["color", "capacity", "condition", "other_details"],
  "General Retail": ["size", "color", "other_details", "condition"],
};

/* Runs an action, then reloads the data and shows a message. Used by every button that changes something. */
export const makeRun = (reload: () => Promise<void>, notify: (m: string) => void) => async (fn: () => Promise<unknown>, ok: string): Promise<boolean> => {
  try { await fn(); await reload(); if (ok) notify(ok); return true; } catch (e) { notify((e as Error).message); return false; }
};

type Tone = "green" | "amber" | "red" | "blue" | "neutral";
const tones: Record<string, Tone> = { Approved: "green", Active: "green", Open: "blue", "Under Review": "amber", Pending: "amber", "Pending Price Review": "amber", "Pending Product Review": "amber", Rejected: "red", Withdrawn: "neutral", Closed: "neutral", Cancelled: "red", Inactive: "red", Archived: "neutral" };
export const statusTone = (s: string): Tone => tones[s] || "neutral";
