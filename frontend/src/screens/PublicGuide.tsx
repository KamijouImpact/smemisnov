// Product search for everyone (process 6.1) and price reports for signed-in Customers (6.2, 6.4).
// Shows approved, active store prices, the promotion price when one applies, and reported availability. Never costs or exact stock.
import { useState } from "react";
import { customerAct } from "../lib/api";
import { Button, Chip, Field, Mark, Modal } from "../components/ui";
import { fmtDate, itemName, money, searchKey, statusTone, whenText } from "../lib/helpers";
import { Account, PublicDB, PublicListing, Screen } from "../types";

const avail = { available: { text: "Available", tone: "green" as const }, low_stock: { text: "Low stock", tone: "amber" as const }, out_of_stock: { text: "Out of stock", tone: "red" as const } };

export function PublicGuide({ go, db, me, onSignOut, reload }: { go: (s: Screen) => void; db: PublicDB; me: Account | null; onSignOut: () => void; reload: () => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState<number | null>(null); // product_id
  const [tab, setTab] = useState<"search" | "mine">("search");
  const [target, setTarget] = useState<PublicListing | null>(null);
  const [form, setForm] = useState({ listed_price: "", charged_price: "", transaction_at: "", description: "", evidence_reference: "" });
  const [err, setErr] = useState("");
  const [sent, setSent] = useState("");
  const isCustomer = me?.role === "Customer";

  const q = searchKey(query);
  const matches = db.listings.filter((l) => (!category || l.category_name === category) && searchKey(`${l.product_name} ${l.brand_name || ""} ${l.model_or_style || ""} ${l.variation_name} ${l.category_name}`).includes(q));
  const products = [...new Map(matches.map((l) => [l.product_id, l])).values()];
  const open = (l: PublicListing) => { setTarget(l); setSent(""); setErr(""); setForm({ listed_price: String(l.price), charged_price: "", transaction_at: "", description: "", evidence_reference: "" }); };
  const close = () => { setTarget(null); setSent(""); setErr(""); };
  const submit = async () => {
    if (!target) return;
    try { const r = await customerAct("submit_report", { store_price_id: target.store_price_id, ...form }); await reload(); setErr(""); setSent(r.message || "Report received."); } catch (e) { setErr((e as Error).message); }
  };

  const detail = (pid: number) => {
    const ls = matches.filter((l) => l.product_id === pid);
    const head = ls[0];
    const groups = [...new Set(ls.map((l) => `${l.variation_id}:${l.unit_id}`))];
    return (
      <div className="compare">
        <button className="back-btn" onClick={() => setSelected(null)}>← Back to results</button>
        <div className="compare-head"><div><p className="eyebrow">PRODUCT</p><h2>{itemName(head)}</h2><p>{head.category_name}{head.model_or_style ? ` · ${head.model_or_style}` : ""}</p></div></div>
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
        <header className="public-hero"><p className="eyebrow">PRODUCT SEARCH</p><h1>Find a product and its store prices</h1><p>Prices shown are the stores’ approved prices, with any promotion in effect and whether the item is available.</p>
          <div className="search-box">
            <Field label="Category" value={category} onChange={(v) => { setCategory(v); setSelected(null); }} options={db.categories.map((c) => c.category_name)} />
            <Field label="What are you looking for?" value={query} onChange={setQuery} placeholder="Try “sardines” or “rice”" />
            <Button onClick={() => { setSearched(true); setSelected(null); }}>Search</Button></div></header>
        <section className="public-content">
          {!searched ? <div className="empty-state"><div className="empty-icon">₱</div><h2>Search for a product</h2><p>Type a product name, brand or model, or pick a category. Capital letters and accents don’t matter.</p></div>
            : selected ? detail(selected)
            : !products.length ? <div className="empty-state"><h2>No matching products</h2><p>Try a shorter name or a different category.</p></div>
            : <><div className="results-title"><div><p className="eyebrow">RESULTS</p><h2>{products.length} product{products.length === 1 ? "" : "s"} found</h2></div></div>
              <div style={{ display: "grid", gap: 12 }}>{products.map((p) => {
                const ls = matches.filter((l) => l.product_id === p.product_id); const low = Math.min(...ls.map((l) => l.price)); const stores = new Set(ls.map((l) => l.sme_id)).size;
                return <article className="store-row" key={p.product_id} style={{ cursor: "pointer" }} onClick={() => setSelected(p.product_id)}>
                  <div className="rank">{p.product_name.charAt(0)}</div>
                  <div><b>{itemName(p)}</b><span>{p.category_name}{p.model_or_style ? ` · ${p.model_or_style}` : ""}</span><div className="store-chips"><small>{stores} store{stores === 1 ? "" : "s"} · {ls.length} listing{ls.length === 1 ? "" : "s"}</small></div></div>
                  <div className="store-price"><small>from</small><strong>{money(low)}</strong></div></article>; })}</div></>}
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
