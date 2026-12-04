// The product / variation / selling-unit form. The fields shown depend on the product type of the category
// (Packaged Product, Clothing, Gadget, General Retail), as in the proposal's Manage Products process.
import { Field } from "../components/ui";
import { typeFields } from "../lib/helpers";
import { Catalog } from "../types";

export type PF = Record<string, string>;
export const emptyPF = (): PF => ({ category_id: "", brand_name: "", product_name: "", model_or_style: "", size: "", color: "", flavor: "", capacity: "", net_quantity: "", net_unit: "", condition: "New", other_details: "", stock_unit: "piece", unit_name: "piece", stock_units: "1", gtin: "", allow_price_reference: "", note: "" });

/* turns the form values into what the api_admin database function expects */
export const pfBody = (f: PF, productId?: number) => ({ ...f, category_id: Number(f.category_id) || 0, stock_units: Number(f.stock_units) || 0, allow_price_reference: f.allow_price_reference === "1", ...(productId ? { product_id: productId } : {}) });

export function ProductForm({ catalog, f, setF, productId, owner }: { catalog: Catalog; f: PF; setF: (f: PF) => void; productId?: number; owner?: boolean }) {
  const set = (k: string) => (v: string) => setF({ ...f, [k]: v });
  const existing = productId ? catalog.products.find((p) => p.product_id === productId) : undefined;
  const type = existing ? existing.product_type : catalog.categories.find((c) => String(c.category_id) === f.category_id)?.product_type;
  const use = type ? typeFields[type] : [];
  return (
    <div className="modal-form">
      {existing ? <p><b>{existing.brand_name ? existing.brand_name + " " : ""}{existing.product_name}</b> · {existing.category_name}. You are adding another variation of this product.</p> : <>
        <Field label="Category" value={f.category_id} onChange={set("category_id")} options={catalog.categories.filter((c) => c.status === "Active").map((c) => ({ value: String(c.category_id), label: `${c.category_name} (${c.product_type})` }))} />
        <Field label="Brand (leave blank if the product has no brand)" value={f.brand_name} onChange={set("brand_name")} placeholder="e.g. Mega" hint={f.brand_name && catalog.brands.some((b) => b.brand_name.toLowerCase() === f.brand_name.trim().toLowerCase()) ? "This brand already exists and will be reused." : undefined} />
        <Field label="Product name" value={f.product_name} onChange={set("product_name")} placeholder="e.g. Sardines in Tomato Sauce" />
        <Field label="Model or style (optional)" value={f.model_or_style} onChange={set("model_or_style")} />
      </>}
      {type && <>
        <p className="eyebrow" style={{ margin: "6px 0 0" }}>VARIATION · {type.toUpperCase()}</p>
        {use.includes("flavor") && <Field label="Flavor" value={f.flavor} onChange={set("flavor")} />}
        {use.includes("size") && <Field label="Size" value={f.size} onChange={set("size")} />}
        {use.includes("color") && <Field label="Color" value={f.color} onChange={set("color")} />}
        {use.includes("capacity") && <Field label="Capacity" value={f.capacity} onChange={set("capacity")} placeholder="e.g. 32 GB" />}
        {use.includes("net") && <><Field label="Net quantity" value={f.net_quantity} onChange={set("net_quantity")} placeholder="e.g. 155" /><Field label="Net unit" value={f.net_unit} onChange={set("net_unit")} options={["g", "mL"]} /></>}
        {use.includes("condition") && <Field label="Condition" value={f.condition} onChange={set("condition")} options={["New", "Used"]} />}
        {use.includes("other_details") && <Field label="Other details (optional)" value={f.other_details} onChange={set("other_details")} />}
        <small style={{ color: "var(--muted)" }}>Leave every variation field blank if the product has no separate options. It is then saved as “Standard”.</small>
        <p className="eyebrow" style={{ margin: "6px 0 0" }}>STOCK UNIT AND FIRST SELLING UNIT</p>
        <Field label="Stock unit (what stock is counted in)" value={f.stock_unit} onChange={set("stock_unit")} hint="e.g. piece, can, sachet, pair" />
        <Field label="Selling unit name" value={f.unit_name} onChange={set("unit_name")} hint="e.g. piece, pack, box, case" />
        <Field label="Stock units in one selling unit" type="number" value={f.stock_units} onChange={set("stock_units")} hint="A box of 24 sachets holds 24 stock units." />
        <Field label={owner ? "Barcode (if you have it)" : "Barcode / GTIN (optional, verified)"} value={f.gtin} onChange={set("gtin")} />
        {owner ? <Field label="Anything else the Administrator should know? (optional)" multiline value={f.note} onChange={set("note")} /> : <label className="check"><input type="checkbox" checked={f.allow_price_reference === "1"} onChange={(e) => set("allow_price_reference")(e.target.checked ? "1" : "")} /> Reliable for price references (identical goods in every store)</label>}
      </>}
    </div>
  );
}
