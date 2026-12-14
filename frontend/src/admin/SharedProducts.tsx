// Shared product list (process 2.1): categories, brands, products, variations and selling units. Identifying details are never
// edited after saving (old stock and price records must keep meaning the same goods); only status and the price-reference decision change.
import { useState } from "react";
import { adminAct } from "../lib/api";
import { ProductImage } from "../components/ProductImage";
import { Button, Chip, Field, Modal, PageHead } from "../components/ui";
import { makeRun, productTypes, searchKey, statusTone } from "../lib/helpers";
import { emptyPF, PF, pfBody, ProductForm } from "../shared/ProductForm";
import { AdminProps, CatProduct, Variation } from "../types";

export function SharedProducts({ ad, reload, notify }: AdminProps) {
  const run = makeRun(reload, notify);
  const cat = ad.catalog;
  const [q, setQ] = useState("");
  const [form, setForm] = useState<{ productId?: number } | null>(null);
  const [pf, setPf] = useState<PF>(emptyPF());
  const [err, setErr] = useState("");
  const [unitFor, setUnitFor] = useState<Variation | null>(null);
  const [u, setU] = useState({ unit_name: "", stock_units: "1", gtin: "" });
  const [catOpen, setCatOpen] = useState(false);
  const [c, setC] = useState({ category_name: "", product_type: "Packaged Product" });
  const shown = cat.products.filter((p) => searchKey(`${p.product_name} ${p.brand_name || ""} ${p.model_or_style || ""} ${p.category_name}`).includes(searchKey(q))).slice(0, 40);
  const save = async () => {
    try { await adminAct("create_product", pfBody(pf, form?.productId)); await reload(); notify(form?.productId ? "Variation added." : "Product added to the shared list."); setForm(null); setPf(emptyPF()); setErr(""); } catch (e) { setErr((e as Error).message); }
  };
  const status = (p: CatProduct) => run(() => adminAct("set_product_status", { product_id: p.product_id, status: p.status === "Active" ? "Archived" : "Active" }), p.status === "Active" ? "Product archived." : "Product restored.");
  return <>
    <PageHead eyebrow="PRODUCTS" title="Shared products" copy="One list of products for every store. Each product has variations (such as flavor, size or color) and selling units (such as piece or box)." action={<div className="head-actions"><Button variant="secondary" onClick={() => { setCatOpen(true); setErr(""); }}>+ Category</Button><Button onClick={() => { setForm({}); setPf(emptyPF()); setErr(""); }}>+ Product</Button></div>} />
    <div className="panel pad" style={{ marginBottom: 14 }}><Field label="Search the shared list" value={q} onChange={setQ} placeholder="Product, brand, model or category" hint={`${cat.products.length} products · ${cat.brands.length} brands · ${cat.categories.length} categories`} /></div>
    <div style={{ display: "grid", gap: 12 }}>{shown.map((p) => <article className="panel pad" key={p.product_id} style={p.status !== "Active" ? { opacity: 0.65 } : undefined}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><div className="shared-product-name"><ProductImage name={p.product_name} className="shared-product-image" /><div><b>{p.brand_name ? p.brand_name + " " : ""}{p.product_name}</b>{p.model_or_style ? ` · ${p.model_or_style}` : ""}<br /><small>{p.category_name} · {p.product_type}</small></div></div>
        <div className="head-actions"><Chip tone={statusTone(p.status)}>{p.status}</Chip>{p.status === "Active" && <Button variant="secondary" onClick={() => { setForm({ productId: p.product_id }); setPf(emptyPF()); setErr(""); }}>+ Variation</Button>}<Button variant="ghost" onClick={() => status(p)}>{p.status === "Active" ? "Archive" : "Restore"}</Button></div></div>
      {p.variations.map((v) => <div key={v.variation_id} className="split-row" style={{ alignItems: "flex-start", opacity: v.status === "Active" ? 1 : 0.6 }}>
        <span><b>{v.variation_name}</b> <small>· counted in {v.stock_unit}</small><br />
          <span style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>{v.units.map((x) => <Chip key={x.unit_id} tone={x.status === "Active" ? "blue" : "neutral"}>{x.unit_name} · {x.stock_units}{x.gtin ? ` · ${x.gtin}` : ""}{x.status !== "Active" ? " (archived)" : ""}</Chip>)}</span></span>
        <span style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <label className="check" style={{ margin: 0 }}><input type="checkbox" checked={v.allow_price_reference} onChange={(e) => run(() => adminAct("set_variation", { variation_id: v.variation_id, allow_price_reference: e.target.checked }), "Price-reference setting saved.")} /> Reliable for price checks</label>
          <Button variant="ghost" onClick={() => { setUnitFor(v); setU({ unit_name: "", stock_units: "1", gtin: "" }); setErr(""); }}>+ Unit</Button>
          <Button variant="ghost" onClick={() => run(() => adminAct("set_variation", { variation_id: v.variation_id, status: v.status === "Active" ? "Archived" : "Active" }), v.status === "Active" ? "Variation archived." : "Variation restored.")}>{v.status === "Active" ? "Archive" : "Restore"}</Button></span></div>)}
    </article>)}{!shown.length && <p className="empty-note">No products match.</p>}</div>

    {form && <Modal title={form.productId ? "Add a variation" : "Add a product"} onClose={() => setForm(null)} wide><ProductForm catalog={cat} f={pf} setF={setPf} productId={form.productId} />
      {err && <div className="alert alert-error"><span>{err}</span></div>}<div className="modal-actions"><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button onClick={save}>Save</Button></div></Modal>}
    {unitFor && <Modal title={`Add a selling unit · ${unitFor.variation_name}`} onClose={() => setUnitFor(null)}><div className="modal-form">
      <Field label="Selling unit name" value={u.unit_name} onChange={(v) => setU({ ...u, unit_name: v })} hint="e.g. box, case, pack" /><Field label={`Stock units (${unitFor.stock_unit}) in one`} type="number" value={u.stock_units} onChange={(v) => setU({ ...u, stock_units: v })} /><Field label="Barcode / GTIN (optional, verified)" value={u.gtin} onChange={(v) => setU({ ...u, gtin: v })} />
      <p className="muted-note">Package sizes are never edited later. If a package changes, add a new selling unit.</p>{err && <div className="alert alert-error"><span>{err}</span></div>}
      <div className="modal-actions"><Button variant="secondary" onClick={() => setUnitFor(null)}>Cancel</Button><Button onClick={async () => { try { await adminAct("add_unit", { variation_id: unitFor.variation_id, ...u, stock_units: Number(u.stock_units) || 0 }); await reload(); notify("Selling unit added."); setUnitFor(null); } catch (e) { setErr((e as Error).message); } }}>Add unit</Button></div></div></Modal>}
    {catOpen && <Modal title="Add a category" onClose={() => setCatOpen(false)}><div className="modal-form"><Field label="Category name" value={c.category_name} onChange={(v) => setC({ ...c, category_name: v })} /><Field label="Product type (decides which variation fields are used)" value={c.product_type} onChange={(v) => setC({ ...c, product_type: v })} options={productTypes} />
      {err && <div className="alert alert-error"><span>{err}</span></div>}<div className="modal-actions"><Button variant="secondary" onClick={() => setCatOpen(false)}>Cancel</Button><Button onClick={async () => { try { await adminAct("add_category", c); await reload(); notify("Category added."); setCatOpen(false); setC({ category_name: "", product_type: "Packaged Product" }); } catch (e) { setErr((e as Error).message); } }}>Add category</Button></div></div></Modal>}
  </>;
}
