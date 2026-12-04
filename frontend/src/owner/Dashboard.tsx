// Owner dashboard: recorded sales, low stock, things waiting on the Owner and on the Administrator.
import { Button, Chip, Kpi, PageHead } from "../components/ui";
import { DAY, itemLabel, money, ts, whenText } from "../lib/helpers";
import { OwnerDB, OwnerPage, StoreInfo } from "../types";

export function Dashboard({ db, store, name, setPage }: { db: OwnerDB; store: StoreInfo; name: string; setPage: (p: OwnerPage) => void; reload: () => Promise<void>; notify: (m: string) => void }) {
  const sales = db.transactions.filter((t) => t.total_sale_amount !== null);
  const days = Array.from({ length: 7 }, (_, k) => { const d = new Date(Date.now() - (6 - k) * DAY); return { label: "SMTWTFS"[d.getDay()], total: sales.filter((t) => new Date(ts(t.recorded_at)).toDateString() === d.toDateString()).reduce((s, t) => s + (t.total_sale_amount || 0), 0) }; });
  const max = Math.max(1, ...days.map((d) => d.total));
  const low = db.listings.filter((l) => l.status === "Active" && l.stock_quantity <= l.low_stock_level);
  const pendingPrice = db.price_requests.filter((r) => r.status === "Pending Price Review");
  const needExplain = pendingPrice.filter((r) => !r.owner_reason);
  const pendingProd = db.product_requests.filter((r) => r.status === "Pending Product Review");
  const pendingPromo = db.promotion_entries.filter((e) => e.status === "Pending");
  const listed = new Set(db.listings.map((l) => l.variation_id));
  const approvedReady = db.product_requests.filter((r) => r.status === "Approved" && r.approved_variation_id && !listed.has(r.approved_variation_id));
  const unpriced = db.listings.flatMap((l) => l.status === "Active" ? l.prices.filter((p) => p.status === "Active" && p.regular_price === null && !p.pending_request_id).map((p) => ({ l, p })) : []);
  const waiting = db.reports.filter((r) => r.status === "Under Review" && !r.owner_response);
  const tasks: { tone: string; title: string; sub: string; go: OwnerPage; label: string }[] = [
    ...low.slice(0, 3).map((l) => ({ tone: "red", title: `Low stock: ${itemLabel({ ...l, unit_name: null })}`, sub: `${l.stock_quantity} ${l.stock_unit} left · warning level ${l.low_stock_level}`, go: "Stock" as OwnerPage, label: "Restock" })),
    ...needExplain.map((r) => ({ tone: "amber", title: `Explain your price for ${itemLabel(r)}`, sub: `You proposed ${money(r.proposed_price)}. It needs the Administrator’s review.`, go: "Prices" as OwnerPage, label: "Explain" })),
    ...waiting.map((r) => ({ tone: "blue", title: `Respond to a customer report on ${itemLabel(r)}`, sub: `Received ${whenText(r.submitted_at)}`, go: "Customer reports" as OwnerPage, label: "Respond" })),
    ...approvedReady.map((r) => ({ tone: "blue", title: `Approved: ${r.details.brand_name} ${r.details.product_name}`.replace("  ", " "), sub: "The Administrator approved your product request. Add it to your store.", go: "My products" as OwnerPage, label: "Add" })),
    ...unpriced.slice(0, 3).map(({ l, p }) => ({ tone: "amber", title: `No price yet: ${itemLabel({ ...l, unit_name: p.unit_name })}`, sub: "Submit a regular price so customers can see this item.", go: "Prices" as OwnerPage, label: "Set price" })),
  ];
  const hr = new Date().getHours();
  return <>
    <PageHead eyebrow={new Date().toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" }).toUpperCase()} title={`${hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening"}, ${name.split(" ")[0]}`} copy={`Here’s what needs your attention at ${store.store_name}.`} action={<Button onClick={() => setPage("Record sale")}>+ Record sale</Button>} />
    <div className="kpi-grid">
      <Kpi label="SALES TODAY" value={money(days[6].total)} note="Recorded sales" />
      <Kpi label="LAST 7 DAYS" value={money(days.reduce((s, d) => s + d.total, 0))} note="Recorded sales" />
      <Kpi label="LOW STOCK" value={low.length} note={low.length ? "At or below the warning level" : "All products are above their level"} tone={low.length ? "down" : "up"} />
      <Kpi label="WAITING FOR REVIEW" value={pendingPrice.length + pendingProd.length + pendingPromo.length} note={`${pendingPrice.length} price · ${pendingProd.length} product · ${pendingPromo.length} promotion`} />
    </div>
    <div className="dashboard-grid">
      <section className="panel"><div className="panel-head"><div><h2>Needs your attention</h2><p>{tasks.length ? `${tasks.length} item${tasks.length === 1 ? "" : "s"}` : "Nothing to do right now"}</p></div></div>
        <div className="attention">{tasks.length ? tasks.map((t, i) => <article key={i}><i className={`status-dot ${t.tone}`} /><div><b>{t.title}</b><span>{t.sub}</span></div><button onClick={() => setPage(t.go)}>{t.label}</button></article>) : <p className="empty-note" style={{ padding: 18 }}>You’re all caught up.</p>}</div></section>
      <section className="panel"><div className="panel-head"><div><h2>Recorded sales, last 7 days</h2><p>Sales you recorded, after any reversals</p></div></div>
        <div className="bar-chart">{days.map((d, i) => <div key={i}><i style={{ height: `${Math.max(3, d.total / max * 100)}%` }} /><span>{d.label}</span></div>)}</div></section>
    </div>
    <section className="panel recent"><div className="panel-head"><div><h2>Recent price changes</h2><p>Approved regular prices for your store</p></div><button onClick={() => setPage("Prices")}>All prices</button></div>
      {db.price_history.slice(0, 4).map((h) => <div className="tr" key={h.price_history_id} style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr" }}><b>{itemLabel(h)}</b><span>{money(h.old_price)} → <b>{money(h.new_price)}</b></span><Chip tone={h.decision_source === "System" ? "green" : "blue"}>{h.decision_source === "System" ? "Approved automatically" : "Approved by Administrator"}</Chip><span>{whenText(h.effective_at)}</span></div>)}
      {!db.price_history.length && <p className="empty-note" style={{ padding: 18 }}>No price changes yet.</p>}</section>
  </>;
}
