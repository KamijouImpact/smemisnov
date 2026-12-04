// Product selection and listing changes (processes 2.2, 2.3): add products from the shared list, request a missing one,
// and archive or restore the store's listings.
import { useState } from "react";
import { ownerAct } from "../lib/api";
import { Button, Chip, Field, Modal, PageHead, Row, Table } from "../components/ui";
import { fmtDate, itemName, makeRun, money, searchKey, statusTone } from "../lib/helpers";
import { emptyPF, PF, pfBody, ProductForm } from "../shared/ProductForm";
import { CatProduct, Listing, OwnerProps } from "../types";

export function MyProducts({ db, store, reload, notify }: OwnerProps) {
  const run = makeRun(reload, notify);
  const sme = store.sme_id;
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  const [prod, setProd] = useState<CatProduct | null>(null);
  const [varId, setVarId] = useState(0);
  const [unitIds, setUnitIds] = useState<number[]>([]);
  const [requesting, setRequesting] = useState(false);
  const [pf, setPf] = useState<PF>(emptyPF());
  const [manage, setManage] = useState<number | null>(null);
  const reset = () => { setAdding(false); setQ(""); setProd(null); setVarId(0); setUnitIds([]); };
  const hits = db.catalog.products.filter((p) => searchKey(`${p.product_name} ${p.brand_name || ""} ${p.model_or_style || ""} ${p.category_name}`).includes(searchKey(q))).slice(0, 12);
  const variation = prod?.variations.find((v) => v.variation_id === varId);
  const listing = db.listings.find((l) => l.store_product_id === manage);
  const listedUnits = (l: Listing) => new Set(l.prices.map((p) => p.unit_id));
  const listedVar = new Set(db.listings.map((l) => l.variation_id));

  return <>
    <PageHead eyebrow="PRODUCTS" title="My products" copy="Choose products from the shared list. Each product is listed with the selling units your store offers, such as piece or box." action={<div className="head-actions"><Button variant="secondary" onClick={() => setRequesting(true)}>Request a missing product</Button><Button onClick={() => setAdding(true)}>+ Add product</Button></div>} />
    <section className="panel"><Table cols="2.2fr 1.6fr .8fr .8fr .8fr" head={["Product", "Selling units", "In stock", "Status", ""]} empty="No products yet. Add one from the shared list.">
      {db.listings.map((l) => <Row key={l.store_product_id} cols="2.2fr 1.6fr .8fr .8fr .8fr">
        <span><b>{itemName(l)}</b><br /><small>{l.variation_name === "Standard" ? l.category_name : l.variation_name + " · " + l.category_name}</small></span>
        <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{l.prices.map((p) => <Chip key={p.store_price_id} tone={p.status !== "Active" ? "neutral" : p.regular_price === null ? "amber" : "blue"}>{p.unit_name}{p.stock_units > 1 ? ` (${p.stock_units})` : ""} · {p.status !== "Active" ? "archived" : p.regular_price === null ? "no price" : money(p.regular_price)}</Chip>)}</span>
        <span>{l.stock_quantity} {l.stock_unit}</span>
        <Chip tone={statusTone(l.status)}>{l.status}</Chip>
        <Button variant="ghost" onClick={() => setManage(l.store_product_id)}>Manage</Button>
      </Row>)}
    </Table></section>

    <h3 style={{ marginTop: 28 }}>My product requests</h3>
    <section className="panel"><Table cols="2fr 1fr 2fr 1fr" head={["Requested product", "Status", "Administrator’s note", ""]} empty="You haven’t requested any missing products.">
      {db.product_requests.map((r) => <Row key={r.product_request_id} cols="2fr 1fr 2fr 1fr">
        <span><b>{r.details.brand_name} {r.details.product_name}</b><br /><small>{r.details.category_name} · sent {fmtDate(r.submitted_at)}</small></span>
        <Chip tone={statusTone(r.status)}>{r.status === "Pending Product Review" ? "Pending review" : r.status}</Chip>
        <span>{r.decision_reason || "Waiting for the Administrator."}</span>
        {r.status === "Approved" && r.approved_variation_id && !listedVar.has(r.approved_variation_id)
          ? <Button onClick={() => run(() => ownerAct(sme, "add_listing", { variation_id: r.approved_variation_id, unit_ids: [r.approved_unit_id] }), "Added to your store. Now submit a price.")}>Add to my store</Button> : <span />}
      </Row>)}
    </Table></section>

    {adding && <Modal title="Add a product from the shared list" onClose={reset} wide>
      <div className="modal-form">
        {!prod ? <>
          <Field label="Search the shared list" value={q} onChange={setQ} placeholder="Product name, brand or model" />
          <div style={{ display: "grid", gap: 8 }}>{hits.map((p) => <button key={p.product_id} className="pick-row" onClick={() => { setProd(p); setVarId(p.variations[0].variation_id); setUnitIds([]); }}><b>{itemName(p)}</b><span>{p.category_name}{p.model_or_style ? " · " + p.model_or_style : ""} · {p.variations.length} variation{p.variations.length === 1 ? "" : "s"}</span></button>)}
            {!hits.length && <p className="muted-note">Nothing matches. Choose “Other / not listed” to ask the Administrator to add it.</p>}</div>
          <Button variant="secondary" onClick={() => { reset(); setRequesting(true); }}>Other / not listed</Button>
        </> : <>
          <p><b>{itemName(prod)}</b> · {prod.category_name}</p>
          <Field label="Variation" value={String(varId)} onChange={(v) => { setVarId(Number(v)); setUnitIds([]); }} options={prod.variations.map((v) => ({ value: String(v.variation_id), label: v.variation_name + (listedVar.has(v.variation_id) ? " (already in your store)" : "") }))} />
          {variation && <><span className="eyebrow">SELLING UNITS YOUR STORE OFFERS</span>
            {variation.units.map((u) => <label className="check" key={u.unit_id}><input type="checkbox" checked={unitIds.includes(u.unit_id)} onChange={(e) => setUnitIds(e.target.checked ? [...unitIds, u.unit_id] : unitIds.filter((x) => x !== u.unit_id))} /> {u.unit_name} {u.stock_units > 1 ? `· ${u.stock_units} ${variation.stock_unit}` : `· 1 ${variation.stock_unit}`}</label>)}</>}
          <div className="modal-actions"><Button variant="secondary" onClick={() => setProd(null)}>Back</Button>
            <Button disabled={!unitIds.length} onClick={async () => { if (await run(() => ownerAct(sme, "add_listing", { variation_id: varId, unit_ids: unitIds }), "Added to your store. Now submit a regular price.")) reset(); }}>Add to my store</Button></div>
        </>}
      </div></Modal>}

    {requesting && <Modal title="Request a missing product" onClose={() => setRequesting(false)} wide>
      <p className="muted-note">The Administrator will check whether it matches something already in the list, or add it. You can’t sell it until then.</p>
      <ProductForm catalog={db.catalog} f={pf} setF={setPf} owner />
      <div className="modal-actions"><Button variant="secondary" onClick={() => setRequesting(false)}>Cancel</Button>
        <Button onClick={async () => { if (await run(() => ownerAct(sme, "request_product", pfBody(pf)), "Request sent to the Administrator.")) { setRequesting(false); setPf(emptyPF()); } }}>Send request</Button></div>
    </Modal>}

    {listing && <Modal title={itemName(listing)} onClose={() => setManage(null)}>
      <div className="modal-form">
        <p>{listing.variation_name} · {listing.category_name}</p>
        <span className="eyebrow">SELLING UNITS</span>
        {listing.prices.map((p) => <div className="split-row" key={p.store_price_id}><span><b>{p.unit_name}</b> {p.stock_units > 1 ? `(${p.stock_units} ${listing.stock_unit})` : ""} · {p.regular_price === null ? "no price yet" : money(p.regular_price)}</span>
          <Button variant="ghost" onClick={() => run(() => ownerAct(sme, "set_listing_status", { kind: "price", id: p.store_price_id, status: p.status === "Active" ? "Archived" : "Active" }), p.status === "Active" ? "Selling unit archived." : "Selling unit restored.")}>{p.status === "Active" ? "Archive" : "Restore"}</Button></div>)}
        {listing.units.filter((u) => !listedUnits(listing).has(u.unit_id)).map((u) => <div className="split-row" key={u.unit_id}><span><b>{u.unit_name}</b> {u.stock_units > 1 ? `(${u.stock_units} ${listing.stock_unit})` : ""} · not offered</span>
          <Button variant="ghost" onClick={() => run(() => ownerAct(sme, "add_listing", { variation_id: listing.variation_id, unit_ids: [u.unit_id] }), "Selling unit added.")}>Offer</Button></div>)}
        <p className="muted-note">Archiving hides an item from customers and from price comparisons. Its history is kept.</p>
        <div className="modal-actions"><Button variant={listing.status === "Active" ? "danger" : "primary"} onClick={() => run(() => ownerAct(sme, "set_listing_status", { kind: "product", id: listing.store_product_id, status: listing.status === "Active" ? "Archived" : "Active" }), listing.status === "Active" ? "Product archived." : "Product restored.")}>{listing.status === "Active" ? "Archive this product" : "Restore this product"}</Button><Button variant="secondary" onClick={() => setManage(null)}>Close</Button></div>
      </div></Modal>}
  </>;
}
