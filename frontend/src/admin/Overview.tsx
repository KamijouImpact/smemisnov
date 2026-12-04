// Administrator overview: what is waiting for a decision, and how the stores are doing.
import { Chip, Kpi, PageHead } from "../components/ui";
import { Donut, HBars, LineChart, TONE } from "../components/charts";
import { DAY, fmtDate, ts } from "../lib/helpers";
import { AdminDB, AdminPage } from "../types";

export function Overview({ ad, count, setPage }: { ad: AdminDB; count: { stores: number; products: number; prices: number; promos: number; reports: number }; setPage: (p: AdminPage) => void }) {
  const active = ad.stores.filter((s) => s.status === "Active").length;
  const days = Array.from({ length: 14 }, (_, k) => new Date(Date.now() - (13 - k) * DAY));
  const perDay = days.map((d) => ad.price_history.filter((h) => new Date(ts(h.effective_at)).toDateString() === d.toDateString()).length);
  const auto = ad.price_history.filter((h) => h.decision_source === "System").length;
  const manual = ad.price_history.filter((h) => h.decision_source === "Administrator").length;
  const byStore = ad.stores.filter((s) => s.status === "Active").map((s) => ({ label: s.store_name, value: s.products, color: TONE.blue }));
  const tasks: { n: number; t: string; s: string; go: AdminPage }[] = [
    { n: count.stores, t: "Stores waiting for approval", s: "Review new store registrations", go: "Stores & accounts" },
    { n: count.products, t: "Product requests", s: "Owners asked for products that are not in the shared list", go: "Product requests" },
    { n: count.prices, t: "Prices to review", s: "Requests that were not approved automatically", go: "Price review" },
    { n: count.promos, t: "Promotion entries", s: "Entries waiting for approval", go: "Promotions" },
    { n: count.reports, t: "Customer reports", s: "Open or under review", go: "Customer reports" },
  ];
  return <>
    <PageHead eyebrow="OVERVIEW" title="Administrator overview" copy="Everything waiting for a decision, and a quick look at prices across stores." />
    <div className="kpi-grid">
      <Kpi label="ACTIVE STORES" value={active} note={`${ad.stores.length} registered`} />
      <Kpi label="SHARED PRODUCTS" value={ad.catalog.products.filter((p) => p.status === "Active").length} note={`${ad.catalog.categories.length} categories`} />
      <Kpi label="PRICES TO REVIEW" value={count.prices} tone={count.prices ? "down" : "up"} note={count.prices ? "Waiting for a decision" : "Nothing waiting"} />
      <Kpi label="OPEN CUSTOMER REPORTS" value={count.reports} tone={count.reports ? "down" : "up"} note="Open or under review" />
    </div>
    <div className="dashboard-grid">
      <section className="panel"><div className="panel-head"><div><h2>Waiting for you</h2><p>Open any item to decide</p></div></div>
        <div className="attention">{tasks.map((t) => <article key={t.t}><i className={`status-dot ${t.n ? "amber" : "blue"}`} /><div><b>{t.n} · {t.t}</b><span>{t.s}</span></div><button onClick={() => setPage(t.go)}>Open</button></article>)}</div></section>
      <section className="panel"><div className="panel-head"><div><h2>How prices were approved</h2><p>All stores, all time</p></div></div>
        <div style={{ padding: 18 }}>{auto + manual ? <Donut parts={[{ label: "Approved automatically", value: auto, color: TONE.green }, { label: "Approved by Administrator", value: manual, color: TONE.blue }]} label="approvals" /> : <p className="empty-note">No approved prices yet.</p>}</div></section>
    </div>
    <div className="dashboard-grid">
      <section className="panel"><div className="panel-head"><div><h2>Price changes, last 14 days</h2><p>Approved regular prices per day</p></div></div><div style={{ padding: 18 }}><LineChart values={perDay} labels={days.map((d) => d.toLocaleDateString("en-PH", { day: "numeric", month: "short" }))} /></div></section>
      <section className="panel"><div className="panel-head"><div><h2>Active products per store</h2><p>Listed in each store</p></div></div><div style={{ padding: 18 }}><HBars rows={byStore} /></div></section>
    </div>
    <section className="panel recent"><div className="panel-head"><div><h2>Latest approved prices</h2></div></div>
      {ad.price_history.slice(0, 5).map((h) => <div className="tr" key={h.price_history_id} style={{ gridTemplateColumns: "1.4fr 2fr 1fr 1fr" }}><span>{h.store_name}</span><b>{h.brand_name ? h.brand_name + " " : ""}{h.product_name} · {h.unit_name}</b><b>₱{h.new_price.toFixed(2)}</b><span><Chip tone={h.decision_source === "System" ? "green" : "blue"}>{h.decision_source === "System" ? "Automatic" : "Administrator"}</Chip> {fmtDate(h.effective_at)}</span></div>)}
    </section>
  </>;
}
