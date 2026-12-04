// Stock (process 4.0): balances, receipts, losses, corrections and reversals. Earlier entries are never edited or deleted;
// a mistake is fixed with a correction or a reversal.
import { useState } from "react";
import { ownerAct } from "../lib/api";
import { Button, Chip, Field, Modal, PageHead, Row, Table, Tabs } from "../components/ui";
import { itemLabel, itemName, makeRun, money, whenText } from "../lib/helpers";
import { OwnerProps, Tx } from "../types";

const kinds = [
  { v: "Opening", t: "Opening stock", help: "The stock you already had when you started recording. Recorded once per product." },
  { v: "Restock", t: "Restock (received from supplier)", help: "Stock you received. Add what you paid so profit can be estimated." },
  { v: "Loss", t: "Loss", help: "Stock that went missing. A reason is required." },
  { v: "Spoilage", t: "Spoilage", help: "Stock that spoiled or expired. A reason is required." },
  { v: "Damage", t: "Damage", help: "Stock that was damaged. A reason is required." },
  { v: "Count", t: "Stock count correction", help: "Enter what you actually counted. The difference is recorded as a correction." },
  { v: "Cost", t: "Purchase cost correction", help: "Change the recorded purchase cost per stock unit without changing the quantity." },
];

export function Stock({ db, store, reload, notify }: OwnerProps) {
  const run = makeRun(reload, notify);
  const sme = store.sme_id;
  const [tab, setTab] = useState("Balances");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ product: "", kind: "Restock", unit: "", qty: "", cost: "", reason: "", counted: "", unit_cost: "" });
  const [err, setErr] = useState("");
  const [level, setLevel] = useState<{ id: number; name: string; value: string } | null>(null);
  const [rev, setRev] = useState<Tx | null>(null);
  const [revReason, setRevReason] = useState("");
  const active = db.listings.filter((l) => l.status === "Active");
  const l = active.find((x) => String(x.store_product_id) === f.product);
  const low = active.filter((x) => x.stock_quantity <= x.low_stock_level);
  const kind = kinds.find((k) => k.v === f.kind)!;
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const start = (id?: number) => { setF({ product: id ? String(id) : "", kind: "Restock", unit: "", qty: "", cost: "", reason: "", counted: "", unit_cost: "" }); setErr(""); setOpen(true); };

  const submit = async () => {
    if (!l) return setErr("Choose a product.");
    let body: Record<string, unknown> = { store_product_id: l.store_product_id, reason: f.reason };
    if (f.kind === "Opening" || f.kind === "Restock") body = { ...body, type: f.kind, unit_id: Number(f.unit) || 0, quantity: f.qty, total_cost: f.cost };
    else if (f.kind === "Loss" || f.kind === "Spoilage" || f.kind === "Damage") body = { ...body, type: f.kind, quantity: f.qty };
    else if (f.kind === "Count") { if (f.counted === "" || isNaN(Number(f.counted))) return setErr("Enter the quantity you counted."); body = { ...body, type: "Correction", change: Number(f.counted) - l.stock_quantity }; }
    else body = { ...body, type: "Correction", change: 0, unit_cost: f.unit_cost };
    setErr("");
    try { await ownerAct(sme, "record_stock", body); await reload(); notify("Stock entry recorded."); setOpen(false); } catch (e) { setErr((e as Error).message); }
  };
  const canReverse = (t: Tx) => t.transaction_type !== "Reversal" && !t.reversed && !(t.transaction_type === "Correction" && t.quantity_change === 0);
  const detail = (t: Tx) => {
    const bits: string[] = [];
    if (t.entered_quantity !== null && t.units_per_package !== null) bits.push(`${t.entered_quantity} × ${t.units_per_package > 1 ? t.units_per_package + " " + t.stock_unit : t.stock_unit}${t.unit_name ? " (" + t.unit_name + ")" : ""}`);
    if (t.total_sale_amount !== null) bits.push(`sale ${money(t.total_sale_amount)}`);
    if (t.total_purchase_cost !== null) bits.push(`cost ${money(t.total_purchase_cost)}`);
    if (t.transaction_type === "Correction" && t.quantity_change === 0 && t.unit_purchase_cost !== null) bits.push(`new cost ${t.unit_purchase_cost} per ${t.stock_unit}`);
    return bits.join(" · ");
  };

  return <>
    <PageHead eyebrow="STOCK" title="Stock" copy="Stock is counted in the product’s stock unit. A box of 24 sachets adds 24 sachets." action={<Button onClick={() => start()}>+ Record stock entry</Button>} />
    {low.length > 0 && <div className="alert alert-warn" style={{ marginBottom: 14 }}><b>{low.length} product{low.length === 1 ? " is" : "s are"} at or below the warning level</b><span>{low.slice(0, 4).map((x) => itemName(x) + " (" + x.stock_quantity + ")").join(", ")}{low.length > 4 ? "…" : ""}</span></div>}
    <Tabs tabs={["Balances", "Transactions"]} value={tab} onChange={setTab} />

    {tab === "Balances" && <section className="panel"><Table cols="2.3fr 1fr 1fr 1fr 1.2fr" head={["Product", "In stock", "Warning level", "Cost per unit", ""]} empty="No active products.">
      {active.map((x) => <Row key={x.store_product_id} cols="2.3fr 1fr 1fr 1fr 1.2fr">
        <span><b>{itemName(x)}</b><br /><small>{x.variation_name}</small></span>
        <span><b>{x.stock_quantity}</b> {x.stock_unit} {x.stock_quantity <= x.low_stock_level && <Chip tone="red">{x.stock_quantity <= 0 ? "Out" : "Low"}</Chip>}</span>
        <span>{x.low_stock_level} <button className="text-btn" onClick={() => setLevel({ id: x.store_product_id, name: itemName(x), value: String(x.low_stock_level) })}>change</button></span>
        <span>{x.latest_unit_cost === null ? <small>not recorded</small> : money(x.latest_unit_cost)}</span>
        <Button variant="secondary" onClick={() => start(x.store_product_id)}>Record</Button>
      </Row>)}</Table></section>}

    {tab === "Transactions" && <section className="panel"><Table cols="1.1fr .9fr 2fr .7fr 2fr 1fr" head={["When", "Type", "Product", "Change", "Details · reason", ""]} empty="No stock entries yet.">
      {db.transactions.map((t) => <Row key={t.stock_transaction_id} cols="1.1fr .9fr 2fr .7fr 2fr 1fr">
        <span>{whenText(t.recorded_at)}</span><Chip tone={t.transaction_type === "Sale" ? "blue" : t.transaction_type === "Reversal" ? "neutral" : t.quantity_change < 0 ? "amber" : "green"}>{t.transaction_type}</Chip>
        <span><b>{itemName(t)}</b><br /><small>{t.variation_name}</small></span>
        <b style={{ color: t.quantity_change < 0 ? "var(--red)" : t.quantity_change > 0 ? "var(--green)" : undefined }}>{t.quantity_change > 0 ? "+" : ""}{t.quantity_change}</b>
        <span><small>{detail(t)}{t.reason ? (detail(t) ? " · " : "") + t.reason : ""}</small></span>
        {t.reversed ? <Chip>Reversed</Chip> : canReverse(t) ? <Button variant="ghost" onClick={() => { setRev(t); setRevReason(""); }}>Reverse</Button> : <span />}
      </Row>)}</Table></section>}

    {open && <Modal title="Record a stock entry" onClose={() => setOpen(false)}><div className="modal-form">
      <Field label="Product" value={f.product} onChange={(v) => setF({ ...f, product: v, unit: "" })} options={active.map((x) => ({ value: String(x.store_product_id), label: `${itemName(x)} · ${x.variation_name} (${x.stock_quantity} in stock)` }))} />
      <Field label="What happened?" value={f.kind} onChange={set("kind")} options={kinds.map((k) => ({ value: k.v, label: k.t }))} />
      <p className="muted-note">{kind.help}</p>
      {l && (f.kind === "Opening" || f.kind === "Restock") && <>
        <Field label="Unit received" value={f.unit} onChange={set("unit")} options={l.units.map((u) => ({ value: String(u.unit_id), label: `${u.unit_name}${u.stock_units > 1 ? ` (${u.stock_units} ${l.stock_unit})` : ""}` }))} />
        <Field label="How many of that unit?" type="number" value={f.qty} onChange={set("qty")} hint={(() => { const u = l.units.find((x) => String(x.unit_id) === f.unit); return u && Number(f.qty) > 0 ? `Adds ${Number(f.qty) * u.stock_units} ${l.stock_unit}` : undefined; })()} />
        <Field label="Total amount you paid (₱, optional)" value={f.cost} onChange={set("cost")} hint="Leave blank if you don’t know. It stays blank; it is never treated as zero." />
        <Field label="Note (optional)" value={f.reason} onChange={set("reason")} placeholder="e.g. Supplier delivery" /></>}
      {l && (f.kind === "Loss" || f.kind === "Spoilage" || f.kind === "Damage") && <>
        <Field label={`How many ${l.stock_unit}?`} type="number" value={f.qty} onChange={set("qty")} />
        <Field label="Reason (required)" multiline value={f.reason} onChange={set("reason")} /></>}
      {l && f.kind === "Count" && <>
        <p>Recorded: <b>{l.stock_quantity}</b> {l.stock_unit}</p>
        <Field label={`Counted ${l.stock_unit}`} type="number" value={f.counted} onChange={set("counted")} hint={f.counted !== "" && !isNaN(Number(f.counted)) ? `Change recorded: ${Number(f.counted) - l.stock_quantity > 0 ? "+" : ""}${Number(f.counted) - l.stock_quantity}` : undefined} />
        <Field label="Reason (required)" multiline value={f.reason} onChange={set("reason")} placeholder="e.g. Monthly count" /></>}
      {l && f.kind === "Cost" && <>
        <Field label={`New purchase cost per ${l.stock_unit} (₱)`} value={f.unit_cost} onChange={set("unit_cost")} />
        <Field label="Reason (required)" multiline value={f.reason} onChange={set("reason")} /></>}
      {err && <div className="alert alert-error"><span>{err}</span></div>}
      <div className="modal-actions"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={submit}>Record entry</Button></div></div></Modal>}

    {level && <Modal title="Low-stock warning level" onClose={() => setLevel(null)}><div className="modal-form"><p><b>{level.name}</b>: you’ll be warned when stock reaches or falls below this number.</p>
      <Field label="Warning level (stock units)" type="number" value={level.value} onChange={(v) => setLevel({ ...level, value: v })} />
      <div className="modal-actions"><Button variant="secondary" onClick={() => setLevel(null)}>Cancel</Button><Button onClick={async () => { if (await run(() => ownerAct(sme, "set_low_stock", { store_product_id: level.id, level: level.value }), "Warning level saved.")) setLevel(null); }}>Save</Button></div></div></Modal>}

    {rev && <Modal title="Reverse this entry?" onClose={() => setRev(null)}><div className="modal-form"><p>{rev.transaction_type} of <b>{itemLabel(rev)}</b> ({rev.quantity_change > 0 ? "+" : ""}{rev.quantity_change}). A reversal records the opposite change; the original entry stays in the history.</p>
      <Field label="Reason (required)" multiline value={revReason} onChange={setRevReason} />
      <div className="modal-actions"><Button variant="secondary" onClick={() => setRev(null)}>Cancel</Button><Button variant="danger" onClick={async () => { if (await run(() => ownerAct(sme, "record_stock", { type: "Reversal", transaction_id: rev.stock_transaction_id, reason: revReason }), "Entry reversed.")) setRev(null); }}>Reverse entry</Button></div></div></Modal>}
  </>;
}
