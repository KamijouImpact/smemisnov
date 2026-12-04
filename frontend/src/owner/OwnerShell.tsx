// Store Owner menu and which page opens for each menu item. An Owner with several stores picks one at the top.
import { useState } from "react";
import { Shell } from "../components/Shell";
import { Button, Field, Mark, Modal } from "../components/ui";
import { businessTypes, makeRun } from "../lib/helpers";
import { ownerAct } from "../lib/api";
import { ReportsView } from "../shared/ReportsView";
import { Account, OwnerDB, OwnerPage } from "../types";
import { CustomerReports } from "./CustomerReports";
import { Dashboard } from "./Dashboard";
import { MyProducts } from "./MyProducts";
import { Prices } from "./Prices";
import { Promotions } from "./Promotions";
import { RecordSale } from "./RecordSale";
import { Stock } from "./Stock";

export function OwnerShell({ acc, db, reload, switchStore, onSignOut }: { acc: Account; db: OwnerDB; reload: () => Promise<void>; switchStore: (id: number) => Promise<void>; onSignOut: () => void }) {
  const store = db.store;
  const [page, setPage] = useState<OwnerPage>("Dashboard");
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ store_name: "", business_type: "", address: "" });
  const pendingPrices = db.price_requests.filter((r) => r.status === "Pending Price Review").length;
  const waiting = db.reports.filter((r) => r.status === "Under Review" && !r.owner_response).length;
  const groups = [
    { group: "OVERVIEW", pages: ["Dashboard"] },
    { group: "PRODUCTS", pages: ["My products"] },
    { group: "PRICES", pages: ["Prices", "Promotions"], badge: { Prices: pendingPrices } as Record<string, number> },
    { group: "STOCK", pages: ["Stock", "Record sale"] },
    { group: "CUSTOMERS", pages: ["Customer reports"], badge: { "Customer reports": waiting } as Record<string, number> },
    { group: "INSIGHTS", pages: ["Reports"] },
  ];
  const picker = (
    <>
      {db.stores.length > 1 && <select className="store-pick" value={store?.sme_id} onChange={(e) => switchStore(Number(e.target.value))}>{db.stores.map((s) => <option key={s.sme_id} value={s.sme_id}>{s.store_name}</option>)}</select>}
      <Button variant="ghost" onClick={() => setAdding(true)}>+ Store</Button>
    </>
  );
  const addStore = (notify: (m: string) => void) => adding && (
    <Modal title="Register another store" onClose={() => setAdding(false)}>
      <div className="modal-form"><Field label="Store name" value={f.store_name} onChange={(v) => setF({ ...f, store_name: v })} /><Field label="Type of retail business" value={f.business_type} onChange={(v) => setF({ ...f, business_type: v })} options={businessTypes} /><Field label="Store address" value={f.address} onChange={(v) => setF({ ...f, address: v })} />
        <p className="muted-note">The Administrator must approve the new store before you can use it.</p>
        <div className="modal-actions"><Button variant="secondary" onClick={() => setAdding(false)}>Cancel</Button>
          <Button onClick={async () => { const run = makeRun(reload, notify); if (await run(() => ownerAct(store ? store.sme_id : 0, "register_store", f), "Store registered. It is waiting for approval.")) { setAdding(false); setF({ store_name: "", business_type: "", address: "" }); } }}>Register store</Button></div></div>
    </Modal>
  );
  return (
    <Shell title={store ? store.store_name : "Your store"} sub={store ? `${store.address} · ${store.business_type}` : ""} groups={groups} page={page} setPage={(p) => setPage(p as OwnerPage)} acc={acc} onSignOut={onSignOut} extra={picker}>
      {(notify) => {
        if (!store || store.status !== "Active") return <>
          <main className="expired" style={{ minHeight: 360 }}><Mark /><h1>{store?.status === "Inactive" ? "This store is inactive" : "Waiting for approval"}</h1>
            <p>{store?.status === "Inactive" ? "The Administrator has made this store inactive. Please contact the Administrator." : `${store?.store_name || "Your store"} was registered. The Administrator needs to approve it before you can add products, prices and stock.`}</p>
            <Button variant="secondary" onClick={() => reload()}>Check again</Button></main>{addStore(notify)}</>;
        const common = { db, store, reload, notify };
        return <>
          {page === "Dashboard" ? <Dashboard {...common} name={acc.full_name} setPage={setPage} /> :
            page === "My products" ? <MyProducts {...common} /> :
            page === "Prices" ? <Prices {...common} /> :
            page === "Promotions" ? <Promotions {...common} /> :
            page === "Stock" ? <Stock {...common} /> :
            page === "Record sale" ? <RecordSale {...common} /> :
            page === "Customer reports" ? <CustomerReports {...common} /> :
            <ReportsView sme={store.sme_id} />}
          {addStore(notify)}</>;
      }}
    </Shell>
  );
}
