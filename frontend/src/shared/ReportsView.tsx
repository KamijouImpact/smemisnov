// Management reports (process 5.0): pick a report, a date range and (Administrator) a store. Used by Owners and the Administrator.
import { useEffect, useState } from "react";
import { loadReport } from "../lib/api";
import { Button, Chip, Field, Kpi, PageHead, Row, Table, Tabs } from "../components/ui";
import { Cell, downloadCsv, peso, toCsv } from "../lib/csv";
import { daysAgo, fmtDate, itemLabel, itemName, money, today, whenText } from "../lib/helpers";
import { Report, StoreInfo } from "../types";

const types: Record<string, string> = { sales: "Sales and profit", purchases: "Purchases", stock: "Stock", losses: "Losses", prices: "Price changes", pending: "Pending requests" };
const name = (r: any) => `${r.brand_name ? r.brand_name + " " : ""}${r.product_name}${r.variation_name && r.variation_name !== "Standard" ? " · " + r.variation_name : ""}`;

export function ReportsView({ sme, stores }: { sme?: number; stores?: StoreInfo[] }) {
  const [type, setType] = useState("sales");
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(today());
  const [store, setStore] = useState("");
  const [rep, setRep] = useState<Report | null>(null);
  const [err, setErr] = useState("");
  const admin = !!stores;
  useEffect(() => {
    let live = true;
    setErr("");
    loadReport(type, from, to, admin ? Number(store) || undefined : sme).then((r) => live && setRep(r)).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [type, from, to, store, sme]);
  const showStore = admin && !store;
  const r = rep && rep.type === type ? rep : null;
  const noDate = type === "stock" || type === "pending";
  /* Export CSV: the same rows that are on screen, for the selected dates and store */
  const exportCsv = () => {
    if (!r) return;
    const sc = admin ? ["Store"] : [];
    const st = (x: any): Cell[] => (admin ? [x.store_name] : []);
    let head: string[] = []; let rows: Cell[][] = [];
    if (type === "sales") {
      head = [...sc, "Product", "Stock units sold", "Sales (PHP)", "Purchase cost (PHP)", "Estimated gross profit (PHP)", "Cost complete?"];
      rows = r.rows.map((x: any) => [...st(x), name(x), x.units_sold, peso(x.sales), peso(x.cost), peso(x.profit), x.complete ? "Yes" : `No - ${x.missing_cost} sale(s) without cost`]);
      rows.push([...sc.map(() => ""), "TOTAL", r.totals.units_sold, peso(r.totals.sales), peso(r.totals.cost), peso(r.totals.profit), r.totals.complete ? "Yes" : `No - ${r.totals.missing_cost} sale(s) without cost`]);
    } else if (type === "purchases") {
      head = [...sc, "Product", "Stock units received", "Purchase cost (PHP)", "Receipts without a cost"];
      rows = r.rows.map((x: any) => [...st(x), name(x), x.units_received, peso(x.purchases), x.missing_cost]);
    } else if (type === "stock") {
      head = [...sc, "Product", "Stock unit", "In stock", "Low-stock level", "Cost per unit (PHP)", "Stock value (PHP)", "Status"];
      rows = r.rows.map((x: any) => [...st(x), name(x), x.stock_unit, x.stock_quantity, x.low_stock_level, x.latest_unit_cost === null ? "" : x.latest_unit_cost.toFixed(4), peso(x.stock_value), x.status !== "Active" ? "Archived" : x.low ? (x.stock_quantity <= 0 ? "Out of stock" : "Low stock") : "OK"]);
    } else if (type === "losses") {
      head = [...sc, "Product", "Kind", "Stock units"];
      rows = r.rows.map((x: any) => [...st(x), name(x), x.kind, x.units]);
    } else if (type === "prices") {
      head = [...sc, "Item", "Old price (PHP)", "New price (PHP)", "Effective", "Decided by"];
      rows = r.rows.map((x: any) => [...st(x), itemLabel(x), peso(x.old_price), peso(x.new_price), x.effective_at, x.decision_source === "System" ? "Automatic check" : x.reviewed_by_name || x.decision_source]);
    } else if (type === "pending") {
      head = ["Request", "Store", "Item", "Details", "Submitted"];
      rows = [
        ...(r.products || []).map((x) => ["Product request", x.store_name, `${x.details.brand_name} ${x.details.product_name}`.trim(), x.details.category_name, x.submitted_at] as Cell[]),
        ...(r.prices || []).map((x) => ["Price request", x.store_name, itemLabel(x), `Proposed ${peso(x.proposed_price)} (current ${peso(x.previous_price) || "none"})`, x.submitted_at] as Cell[]),
        ...(r.promotions || []).map((x) => ["Promotion entry", x.store_name, `${itemName(x)} - ${x.unit_name}`, `${x.promotion_name}: ${peso(x.promotion_price)}`, x.submitted_at] as Cell[]),
      ];
    }
    downloadCsv(`tindahan-${type}-${noDate ? today() : from + "_to_" + to}.csv`, toCsv(head, rows));
  };
  return (
    <>
      <PageHead eyebrow="REPORTS" title="Reports" copy={admin ? "Recorded sales, purchases, stock, losses, price changes and pending requests, for one store or all stores." : "Recorded sales, purchases, stock, losses, price changes and pending requests for your store."} action={<Button variant="secondary" onClick={exportCsv} disabled={!r}>Export CSV</Button>} />
      <Tabs tabs={Object.values(types)} value={types[type]} onChange={(t) => setType(Object.keys(types).find((k) => types[k] === t) || "sales")} />
      <div className="panel pad" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14, alignItems: "end", marginBottom: 16 }}>
        {admin && <Field label="Store" value={store} onChange={setStore} blank="All stores" options={stores!.map((s) => ({ value: String(s.sme_id), label: s.store_name }))} />}
        {!noDate && <><Field label="From" type="date" value={from} onChange={setFrom} /><Field label="To" type="date" value={to} onChange={setTo} /></>}
        {noDate && !admin && <p className="muted-note" style={{ margin: 0 }}>This report shows the current position, so it has no date range.</p>}
      </div>
      {err && <div className="alert alert-error"><span>{err}</span></div>}
      {!r ? <p>Loading…</p> : <>
        {type === "sales" && <>
          <div className="kpi-grid"><Kpi label="Recorded sales" value={money(r.totals.sales)} /><Kpi label="Purchase cost of items sold" value={money(r.totals.cost)} /><Kpi label="Estimated gross profit" value={money(r.totals.profit)} note={r.totals.complete ? "All sales have a known cost" : `Partial: ${r.totals.missing_cost} sale${r.totals.missing_cost === 1 ? "" : "s"} have no recorded cost`} tone={r.totals.complete ? "up" : "down"} /><Kpi label="Stock units sold" value={r.totals.units_sold} /></div>
          <p className="muted-note">Estimated gross profit is recorded sales less the recorded purchase cost of the items sold. It ignores other store expenses. Sales without a recorded cost are left out of the profit figure, not counted as zero cost.</p>
          <Table cols={`${showStore ? "1fr " : ""}2fr .7fr 1fr 1fr 1.2fr`} head={[...(showStore ? ["Store"] : []), "Product", "Units sold", "Sales", "Cost", "Estimated profit"]} empty="No recorded sales in this period.">
            {r.rows.map((x: any) => <Row key={x.sme_id + "-" + x.store_product_id} cols={`${showStore ? "1fr " : ""}2fr .7fr 1fr 1fr 1.2fr`}>{showStore && <span>{x.store_name}</span>}<b>{name(x)}</b><span>{x.units_sold}</span><span>{money(x.sales)}</span><span>{money(x.cost)}</span><span>{money(x.profit)} {!x.complete && <Chip tone="amber">cost missing on {x.missing_cost}</Chip>}</span></Row>)}
          </Table></>}
        {type === "purchases" && <>
          <div className="kpi-grid"><Kpi label="Recorded purchases" value={money(r.totals.purchases)} /><Kpi label="Stock units received" value={r.totals.units_received} /><Kpi label="Receipts without a cost" value={r.totals.missing_cost} /></div>
          <Table cols={`${showStore ? "1fr " : ""}2fr 1fr 1fr`} head={[...(showStore ? ["Store"] : []), "Product", "Stock units received", "Purchase cost"]} empty="No receipts in this period.">
            {r.rows.map((x: any) => <Row key={x.sme_id + "-" + x.store_product_id} cols={`${showStore ? "1fr " : ""}2fr 1fr 1fr`}>{showStore && <span>{x.store_name}</span>}<b>{name(x)}</b><span>{x.units_received}</span><span>{x.purchases === null ? "-" : money(x.purchases)} {x.missing_cost > 0 && <Chip tone="amber">{x.missing_cost} without cost</Chip>}</span></Row>)}
          </Table></>}
        {type === "stock" && <>
          <div className="kpi-grid"><Kpi label="Products" value={r.totals.products} /><Kpi label="Low or out of stock" value={r.totals.low} tone={r.totals.low ? "down" : undefined} /><Kpi label="Stock value at recorded cost" value={money(r.totals.value)} note={r.totals.unknown_cost ? `${r.totals.unknown_cost} product(s) have no recorded cost` : undefined} /></div>
          <Table cols={`${showStore ? "1fr " : ""}2fr 1fr 1fr 1fr 1fr`} head={[...(showStore ? ["Store"] : []), "Product", "In stock", "Low level", "Cost per unit", "Status"]} empty="No products.">
            {r.rows.map((x: any) => <Row key={x.store_product_id} cols={`${showStore ? "1fr " : ""}2fr 1fr 1fr 1fr 1fr`}>{showStore && <span>{x.store_name}</span>}<b>{name(x)}</b><span>{x.stock_quantity} {x.stock_unit}</span><span>{x.low_stock_level}</span><span>{x.latest_unit_cost === null ? "-" : money(x.latest_unit_cost)}</span>{x.status !== "Active" ? <Chip>Archived</Chip> : x.low ? <Chip tone="red">{x.stock_quantity <= 0 ? "Out of stock" : "Low stock"}</Chip> : <Chip tone="green">OK</Chip>}</Row>)}
          </Table></>}
        {type === "losses" && <>
          <div className="kpi-grid"><Kpi label="Loss" value={r.totals.Loss} /><Kpi label="Spoilage" value={r.totals.Spoilage} /><Kpi label="Damage" value={r.totals.Damage} /></div>
          <Table cols={`${showStore ? "1fr " : ""}2fr 1fr 1fr`} head={[...(showStore ? ["Store"] : []), "Product", "Kind", "Stock units"]} empty="No losses recorded in this period.">
            {r.rows.map((x: any) => <Row key={x.store_product_id + x.kind} cols={`${showStore ? "1fr " : ""}2fr 1fr 1fr`}>{showStore && <span>{x.store_name}</span>}<b>{name(x)}</b><Chip tone="amber">{x.kind}</Chip><span>{x.units}</span></Row>)}
          </Table></>}
        {type === "prices" && <Table cols={`${showStore ? "1fr " : ""}2fr 1fr 1fr 1fr`} head={[...(showStore ? ["Store"] : []), "Item", "Old price", "New price", "When · decided by"]} empty="No price changes in this period.">
          {r.rows.map((x: any) => <Row key={x.price_history_id} cols={`${showStore ? "1fr " : ""}2fr 1fr 1fr 1fr`}>{showStore && <span>{x.store_name}</span>}<b>{itemLabel(x)}</b><span>{money(x.old_price)}</span><b>{money(x.new_price)}</b><span>{whenText(x.effective_at)}<br /><small>{x.decision_source === "System" ? "System" : x.reviewed_by_name || x.decision_source}</small></span></Row>)}
        </Table>}
        {type === "pending" && <>
          <div className="kpi-grid"><Kpi label="Product requests" value={r.totals.products} /><Kpi label="Price requests" value={r.totals.prices} /><Kpi label="Promotion entries" value={r.totals.promotions} /></div>
          <h3>Product requests</h3><Table cols="1fr 2fr 1fr" head={["Store", "Requested product", "Submitted"]} empty="None pending.">{(r.products || []).map((x) => <Row key={x.product_request_id} cols="1fr 2fr 1fr"><span>{x.store_name}</span><b>{x.details.brand_name} {x.details.product_name}</b><span>{fmtDate(x.submitted_at)}</span></Row>)}</Table>
          <h3>Price requests</h3><Table cols="1fr 2fr 1fr 1fr" head={["Store", "Item", "Proposed", "Submitted"]} empty="None pending.">{(r.prices || []).map((x) => <Row key={x.price_request_id} cols="1fr 2fr 1fr 1fr"><span>{x.store_name}</span><b>{itemLabel(x)}</b><span>{money(x.proposed_price)}</span><span>{fmtDate(x.submitted_at)}</span></Row>)}</Table>
          <h3>Promotion entries</h3><Table cols="1fr 2fr 1fr 1fr" head={["Store", "Item", "Promotion price", "Event"]} empty="None pending.">{(r.promotions || []).map((x) => <Row key={x.promotion_entry_id} cols="1fr 2fr 1fr 1fr"><span>{x.store_name}</span><b>{itemName(x)} · {x.unit_name}</b><span>{money(x.promotion_price)}</span><span>{x.promotion_name}</span></Row>)}</Table></>}
      </>}
    </>
  );
}