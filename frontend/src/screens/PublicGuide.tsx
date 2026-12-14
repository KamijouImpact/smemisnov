// Product search for everyone (process 6.1) and price reports for signed-in Customers (6.2, 6.4).
// Shows approved, active store prices, the promotion price when one applies, and reported availability. Never costs or exact stock.
import { useEffect, useRef, useState } from "react";
import { customerAct } from "../lib/api";
import { ProductImage } from "../components/ProductImage";
import { Button, Chip, Field, Mark, Modal } from "../components/ui";
import { fmtDate, itemName, money, searchKey, statusTone, whenText } from "../lib/helpers";
import { Account, PublicDB, PublicListing, Screen } from "../types";

const avail = { available: { text: "Available", tone: "green" as const }, low_stock: { text: "Low stock", tone: "amber" as const }, out_of_stock: { text: "Out of stock", tone: "red" as const } };

function catalogProductName(product: PublicListing) {
  const name = searchKey(product.product_name);
  const brand = searchKey(product.brand_name ?? "");
  return brand && (name === brand || name.startsWith(`${brand} `)) ? product.product_name : itemName(product);
}

export function PublicGuide({ go, db, me, onSignOut, reload }: { go: (s: Screen) => void; db: PublicDB; me: Account | null; onSignOut: () => void; reload: () => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const returnToProduct = useRef<number | null>(null);
  const [tab, setTab] = useState<"search" | "mine">("search");
  const [target, setTarget] = useState<PublicListing | null>(null);
  const [form, setForm] = useState({ listed_price: "", charged_price: "", transaction_at: "", description: "", evidence_reference: "" });
  const [err, setErr] = useState("");
  const [sent, setSent] = useState("");
  const isCustomer = me?.role === "Customer";

  const q = searchKey(query);
  const products = new Map<number, PublicListing[]>();
  for (const listing of db.listings) {
    if (category && listing.category_name !== category) continue;
    const searchable = [listing.product_name, listing.brand_name, listing.model_or_style, listing.variation_name, listing.category_name].join(" ");
    if (!searchKey(searchable).includes(q)) continue;
    const offers = products.get(listing.product_id);
    if (offers) offers.push(listing);
    else products.set(listing.product_id, [listing]);
  }
  const selectedOffers = selected === null ? undefined : products.get(selected);

  useEffect(() => {
    if (selected !== null) {
      detailHeading.current?.focus();
    } else if (returnToProduct.current !== null) {
      document.getElementById(`public-product-${returnToProduct.current}`)?.focus();
      returnToProduct.current = null;
    }
  }, [selected]);
  const open = (l: PublicListing) => { setTarget(l); setSent(""); setErr(""); setForm({ listed_price: String(l.price), charged_price: "", transaction_at: "", description: "", evidence_reference: "" }); };
  const close = () => { setTarget(null); setSent(""); setErr(""); };
  const submit = async () => {
    if (!target) return;
    try { const r = await customerAct("submit_report", { store_price_id: target.store_price_id, ...form }); await reload(); setErr(""); setSent(r.message || "Report received."); } catch (e) { setErr((e as Error).message); }
  };

  const detail = (ls: PublicListing[]) => {
    const head = ls[0];
    const groups = [...new Set(ls.map((l) => `${l.variation_id}:${l.unit_id}`))];
    return (
      <div className="compare">
        <button type="button" className="back-btn" onClick={() => {
          returnToProduct.current = head.product_id;
          setSelected(null);
        }}>← Back to products</button>
        <div className="compare-head product-comparison">
          <ProductImage name={head.product_name} className="product-comparison-image" eager />
          <div><h2 ref={detailHeading} tabIndex={-1}>{catalogProductName(head)}</h2><p>{head.category_name}{head.model_or_style ? ` · ${head.model_or_style}` : ""}</p></div>
        </div>
        {groups.map((g) => {
          const rows = ls.filter((l) => `${l.variation_id}:${l.unit_id}` === g).sort((a, b) => a.price - b.price);
          const r0 = rows[0];
          return (
            <section key={g} style={{ marginBottom: 22 }}>
              <h3 style={{ margin: "0 0 10px" }}>{r0.variation_name === "Standard" ? "Standard" : r0.variation_name} <small style={{ color: "var(--muted)", fontWeight: 400 }}>sold per {r0.unit_name}{r0.stock_units > 1 ? ` (${r0.stock_units} pieces)` : ""}</small></h3>
              <div style={{ display: "grid", gap: 10 }}>
                {rows.map((l) => (
                  <article className="store-row" key={l.store_price_id}>
                    <div className="rank">{l.store_name.charAt(0)}</div>
                    <div><b>{l.store_name}</b><span>{l.address}</span>
                      <div className="store-chips"><Chip tone={avail[l.availability].tone}>{avail[l.availability].text}</Chip>{l.promotion_price !== null && <Chip tone="blue">{l.promotion_name} until {fmtDate(l.promo_ends_at)}</Chip>}<small>Price updated {fmtDate(l.price_updated_at)}</small></div></div>
                    <div className="store-price">
                      <strong>{money(l.price)}</strong>{l.promotion_price !== null && <small style={{ textDecoration: "line-through" }}>{money(l.regular_price)}</small>}
                      <Button variant="ghost" onClick={() => open(l)}>Report a concern</Button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    );
  };

  return (
    <main className="public-page">
      <nav className="public-nav"><div className="brand"><Mark small /><strong>Tindahan Product Search</strong></div><div>
        {isCustomer ? <><Button variant="ghost" onClick={() => setTab(tab === "search" ? "mine" : "search")}>{tab === "search" ? "My reports" : "Search products"}</Button><span className="hello">Hi, {me!.full_name.split(" ")[0]}</span><Button onClick={onSignOut}>Sign out</Button></>
          : <><Button variant="ghost" onClick={() => go("signin")}>Sign in</Button><Button onClick={() => go("welcome")}>Home</Button></>}
      </div></nav>
      {tab === "mine" && isCustomer ? (
        <section className="public-content"><div className="results-title"><div><p className="eyebrow">YOUR ACTIVITY</p><h2>My reports</h2></div></div>
          {db.reports.length ? db.reports.map((r) => (
            <article className="store-row" key={r.customer_report_id} style={{ marginBottom: 12 }}>
              <div className="rank">!</div>
              <div><b>{itemName(r)}{r.variation_name !== "Standard" ? ` · ${r.variation_name}` : ""} · {r.unit_name} · {r.store_name}</b><span>{r.description}</span>
                <div className="store-chips"><small>Listed {money(r.listed_price)}{r.charged_price !== null ? ` · charged ${money(r.charged_price)}` : ""} · sent {whenText(r.submitted_at)}</small></div>
                {r.status === "Closed" && <div className="store-chips"><Chip tone="green">{r.outcome}</Chip><small>{r.outcome_details}</small></div>}</div>
              <div className="store-price"><Chip tone={statusTone(r.status)}>{r.status}</Chip></div>
            </article>)) : <div className="empty-state"><h2>No reports yet</h2><p>Find a product and choose “Report a concern” on the store’s price.</p></div>}
        </section>
      ) : <>
        <header className="public-hero"><h1>Search products</h1><p>Browse local products and compare store prices. No account needed.</p>
          <div className="search-box">
            <Field label="Search by product or brand" type="search" value={query} onChange={(v) => { setQuery(v); setSelected(null); }} placeholder="Try sardines or rice" />
            <Field label="Category" value={category} onChange={(v) => { setCategory(v); setSelected(null); }} options={db.categories.map((c) => c.category_name)} blank="All categories" />
          </div></header>
        <section className="public-content">
          {selectedOffers ? detail(selectedOffers) : !products.size ? (
            <div className="empty-state" role="status">
              <h2>{q || category ? "No matching products" : "No products available yet"}</h2>
              {(q || category) && <Button variant="secondary" onClick={() => { setQuery(""); setCategory(""); }}>Clear filters</Button>}
            </div>
          ) : <>
            <div className="results-title">
              <h2>{q || category ? "Search results" : "All products"}</h2>
              <span role="status">{products.size} product{products.size === 1 ? "" : "s"}</span>
            </div>
            <ul className="catalog-grid">{[...products.entries()].map(([id, offers], index) => {
              const product = offers[0];
              const price = Math.min(...offers.map((offer) => offer.price));
              const stores = new Set(offers.map((offer) => offer.sme_id)).size;
              return <li key={id}>
                <button type="button" className="catalog-card" id={`public-product-${id}`} onClick={() => setSelected(id)}>
                  <ProductImage name={product.product_name} className="catalog-card-image" eager={index < 4} />
                  <span className="catalog-card-body">
                    <span className="catalog-card-category">{product.category_name}</span>
                    <strong className="catalog-card-name">{catalogProductName(product)}</strong>
                    {product.model_or_style && <span className="catalog-card-model">{product.model_or_style}</span>}
                    <span className="catalog-card-offers">
                      <span>From <strong>{money(price)}</strong></span>
                      <span>{stores} {stores === 1 ? "store" : "stores"}</span>
                    </span>
                  </span>
                </button>
              </li>;
            })}</ul>
          </>}
        </section></>}
      {target && <Modal title="Report a price concern" onClose={close}>
        {!isCustomer ? <div className="modal-success"><h3>Sign in to report</h3><p>Reports come from customer accounts so the Administrator can follow up. Creating one is free.</p><Button full onClick={() => go("signin")}>Sign in</Button><Button full variant="secondary" onClick={() => go("registerCustomer")}>Create a customer account</Button></div>
          : sent ? <div className="modal-success"><div className="success-icon">✓</div><h3>Report received</h3><p>{sent}</p><Button full onClick={close}>Done</Button></div>
          : <div className="modal-form">
            <p><b>{itemName(target)}</b> · {target.variation_name} · per {target.unit_name}<br />{target.store_name}, listed at {money(target.price)}</p>
            <Field label="Price you saw listed (₱)" value={form.listed_price} onChange={(v) => setForm({ ...form, listed_price: v })} />
            <Field label="Amount you were charged (₱), if different" value={form.charged_price} onChange={(v) => setForm({ ...form, charged_price: v })} />
            <Field label="When did you buy it? (optional)" type="datetime-local" value={form.transaction_at} onChange={(v) => setForm({ ...form, transaction_at: v })} />
            <Field label="What happened?" multiline value={form.description} onChange={(v) => setForm({ ...form, description: v })} placeholder="Describe the concern" />
            <Field label="Receipt number or photo link (optional)" value={form.evidence_reference} onChange={(v) => setForm({ ...form, evidence_reference: v })} />
            {err && <div className="alert alert-error"><span>{err}</span></div>}
            <div className="modal-actions"><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={submit}>Send report</Button></div></div>}
      </Modal>}
    </main>
  );
}
