// Product requests (process 2.3, Administrator part): match an existing product, approve new details, or reject with a reason.
import { useState } from "react";
import { adminAct } from "../lib/api";
import { Button, Chip, Field, Modal, PageHead, Tabs } from "../components/ui";
import { fmtDate, searchKey, statusTone } from "../lib/helpers";
import { emptyPF, PF, pfBody, ProductForm } from "../shared/ProductForm";
import { AdminProps, ProductDetails, ProductRequest } from "../types";

const fromDetails = (d: ProductDetails): PF => ({ ...emptyPF(), category_id: String(d.category_id), brand_name: d.brand_name || "", product_name: d.product_name, model_or_style: d.model_or_style || "", size: d.size || "", color: d.color || "",
  flavor: d.flavor || "", capacity: d.capacity || "", net_quantity: d.net_quantity === null ? "" : String(d.net_quantity), net_unit: d.net_unit || "", condition: d.condition || "New", other_details: d.other_details || "", stock_unit: d.stock_unit || "piece",
  unit_name: d.unit_name || "piece", stock_units: String(d.stock_units || 1), gtin: d.gtin || "" });
const summary = (d: ProductDetails) => [d.flavor, d.size, d.color, d.capacity, d.net_quantity !== null ? `${d.net_quantity} ${d.net_unit}` : null, d.other_details].filter(Boolean).join(" · ") || "Standard";

export function ProductRequests({ ad, reload, notify }: AdminProps) {
  const [tab, setTab] = useState("Pending");
  const [r, setR] = useState<ProductRequest | null>(null);
  const [mode, setMode] = useState<"match" | "new" | "reject">("match");
  const [pf, setPf] = useState<PF>(emptyPF());
  const [prod, setProd] = useState("");
  const [vari, setVari] = useState("");
  const [unit, setUnit] = useState("");
  const [addTo, setAddTo] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const list = ad.product_requests.filter((x) => (tab === "Pending") === (x.status === "Pending Product Review"));
  const products = ad.catalog.products.filter((p) => p.status === "Active");
  const open = (x: ProductRequest) => {
    const key = searchKey(x.details.product_name);
    const guess = products.find((p) => searchKey(p.product_name).includes(key) || key.includes(searchKey(p.product_name)));
    setR(x); setMode(guess ? "match" : "new"); setPf(fromDetails(x.details)); setProd(guess ? String(guess.product_id) : ""); setVari(""); setUnit(""); setAddTo(""); setReason(""); setErr("");
  };
  const chosen = products.find((p) => String(p.product_id) === prod);
  const cv = chosen?.variations.find((v) => String(v.variation_id) === vari);
  const submit = async () => {
    if (!r) return;
    let body: Record<string, unknown> = { product_request_id: r.product_request_id, reason };
    if (mode === "reject") body = { ...body, decision: "reject" };
    else if (mode === "match") body = { ...body, decision: "match", variation_id: Number(vari) || 0, unit_id: Number(unit) || 0 };
    else body = { ...body, ...pfBody(pf, Number(addTo) || undefined), decision: "new", reason };
    try { await adminAct("review_product_request", body); await reload(); notify(mode === "reject" ? "Request rejected." : "Request approved. The Owner can now add the product."); setR(null); } catch (e) { setErr((e as Error).message); }
  };
  return <>
    <PageHead eyebrow="PRODUCTS" title="Product requests" copy="Owners ask for products that are not in the shared list. Check whether it already exists before adding it." />
    <Tabs tabs={["Pending", "Decided"]} value={tab} onChange={setTab} />
    <div style={{ display: "grid", gap: 12 }}>{list.map((x) => <article className="panel pad" key={x.product_request_id}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><div><b>{x.details.brand_name} {x.details.product_name}</b>{x.details.model_or_style ? ` · ${x.details.model_or_style}` : ""}<br /><small>{x.details.category_name} · {summary(x.details)} · sold per {x.details.unit_name} ({x.details.stock_units} {x.details.stock_unit}){x.details.gtin ? ` · barcode ${x.details.gtin}` : ""}</small></div><Chip tone={statusTone(x.status)}>{x.status === "Pending Product Review" ? "Pending" : x.status}</Chip></div>
      <p><small>From {x.store_name} ({x.submitted_by_name}) · {fmtDate(x.submitted_at)}{x.details.note ? ` · “${x.details.note}”` : ""}</small></p>
      {x.status === "Pending Product Review" ? <Button onClick={() => open(x)}>Review</Button> : <p><small>{x.reviewed_by_name}: {x.decision_reason}</small></p>}
    </article>)}{!list.length && <p className="empty-note">{tab === "Pending" ? "No requests are waiting." : "No decided requests yet."}</p>}</div>

    {r && <Modal title="Review product request" onClose={() => setR(null)} wide><div className="modal-form">
      <p><b>{r.details.brand_name} {r.details.product_name}</b> · {r.details.category_name} · {summary(r.details)} · per {r.details.unit_name} ({r.details.stock_units} {r.details.stock_unit})</p>
      <Field label="Your decision" value={mode} onChange={(v) => setMode(v as typeof mode)} options={[{ value: "match", label: "It matches a product already in the shared list" }, { value: "new", label: "Add it as new product details" }, { value: "reject", label: "Reject the request" }]} />
      {mode === "match" && <><Field label="Existing product" value={prod} onChange={(v) => { setProd(v); setVari(""); setUnit(""); }} options={products.map((p) => ({ value: String(p.product_id), label: `${p.brand_name ? p.brand_name + " " : ""}${p.product_name} (${p.category_name})` }))} />
        {chosen && <Field label="Variation" value={vari} onChange={(v) => { setVari(v); setUnit(""); }} options={chosen.variations.filter((v) => v.status === "Active").map((v) => ({ value: String(v.variation_id), label: v.variation_name }))} />}
        {cv && <Field label="Selling unit" value={unit} onChange={setUnit} options={cv.units.filter((x) => x.status === "Active").map((x) => ({ value: String(x.unit_id), label: `${x.unit_name} (${x.stock_units} ${cv.stock_unit})` }))} />}</>}
      {mode === "new" && <><Field label="Add as a variation of an existing product (optional)" value={addTo} onChange={setAddTo} options={products.map((p) => ({ value: String(p.product_id), label: `${p.brand_name ? p.brand_name + " " : ""}${p.product_name}` }))} hint="Leave blank to create a new product." />
        <ProductForm catalog={ad.catalog} f={pf} setF={setPf} productId={Number(addTo) || undefined} /></>}
      <Field label={mode === "reject" ? "Reason (required)" : "Note for the Owner (optional)"} multiline value={reason} onChange={setReason} />
      {err && <div className="alert alert-error"><span>{err}</span></div>}
      <div className="modal-actions"><Button variant="secondary" onClick={() => setR(null)}>Cancel</Button><Button variant={mode === "reject" ? "danger" : "primary"} onClick={submit}>{mode === "reject" ? "Reject request" : "Approve request"}</Button></div></div></Modal>}
  </>;
}
