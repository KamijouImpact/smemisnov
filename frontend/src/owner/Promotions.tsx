// Event promotions (process 3.6): the Administrator opens an event, the Owner enters selling units with a discounted price,
// and the Administrator approves each entry. A promotion price is temporary and never changes the regular price.
import { useState } from "react";
import { ownerAct } from "../lib/api";
import { Button, Chip, Field, Modal, PageHead, Row, Table } from "../components/ui";
import { fmtDate, itemLabel, makeRun, money, statusTone, ts } from "../lib/helpers";
import { OwnerProps, PromoEntry, Promotion } from "../types";

export function Promotions({ db, store, reload, notify }: OwnerProps) {
  const run = makeRun(reload, notify);
  const sme = store.sme_id;
  const [event, setEvent] = useState<Promotion | null>(null);
  const [prev, setPrev] = useState(0);
  const [sp, setSp] = useState("");
  const [price, setPrice] = useState("");
  const [err, setErr] = useState("");
  const [wd, setWd] = useState<PromoEntry | null>(null);
  const [reason, setReason] = useState("");
  const events = db.promotions.filter((p) => p.status === "Open" && ts(p.ends_at) > Date.now());
  const options = db.listings.filter((l) => l.status === "Active").flatMap((l) => l.prices.filter((p) => p.status === "Active" && p.regular_price !== null).map((p) => ({ value: String(p.store_price_id), label: `${itemLabel({ ...l, unit_name: p.unit_name })} · regular ${money(p.regular_price)}` })));
  const start = (e: Promotion, entry?: PromoEntry) => { setEvent(e); setSp(entry ? String(entry.store_price_id) : ""); setPrice(entry ? String(entry.promotion_price) : ""); setPrev(entry ? entry.promotion_entry_id : 0); setErr(""); };
  const submit = async () => {
    if (!event) return;
    try { await ownerAct(sme, "submit_promotion_entry", { promotion_id: event.promotion_id, store_price_id: Number(sp) || 0, promotion_price: price, previous_entry_id: prev }); await reload(); notify("Entry sent for approval."); setEvent(null); } catch (e) { setErr((e as Error).message); }
  };
  return <>
    <PageHead eyebrow="PROMOTIONS" title="Promotions" copy="Enter items in an open promotion event. The Administrator approves each entry. The promotion price applies only during the event." />
    <h3>Open events</h3>
    {events.length ? <div style={{ display: "grid", gap: 12, marginBottom: 24 }}>{events.map((p) => <article className="store-row" key={p.promotion_id}><div className="rank">%</div>
      <div><b>{p.promotion_name}</b><span>{p.description || "No description."}</span><div className="store-chips"><small>{fmtDate(p.starts_at)} to {fmtDate(p.ends_at)}</small>{ts(p.starts_at) <= Date.now() && <Chip tone="green">Running now</Chip>}</div></div>
      <div className="store-price"><Button onClick={() => start(p)}>Enter an item</Button></div></article>)}</div>
      : <p className="empty-note">There are no open promotion events right now.</p>}
    <h3>My entries</h3>
    <section className="panel"><Table cols="1.4fr 2fr 1.3fr 1fr 1.8fr 1.3fr" head={["Event", "Item", "Price", "Status", "Decision", ""]} empty="You haven’t entered any promotions.">
      {db.promotion_entries.map((e) => { const open = e.promotion_status === "Open" && ts(e.ends_at) > Date.now(); const ev = db.promotions.find((p) => p.promotion_id === e.promotion_id);
        return <Row key={e.promotion_entry_id} cols="1.4fr 2fr 1.3fr 1fr 1.8fr 1.3fr"><span><b>{e.promotion_name}</b><br /><small>{fmtDate(e.starts_at)} to {fmtDate(e.ends_at)}</small></span><b>{itemLabel(e)}</b>
          <span><b>{money(e.promotion_price)}</b><br /><small>regular {money(e.regular_at_entry)}</small></span><Chip tone={statusTone(e.status)}>{e.status}</Chip><span><small>{e.decision_reason || "Waiting for the Administrator."}</small></span>
          <span style={{ display: "flex", gap: 6 }}>{(e.status === "Pending" || e.status === "Approved") && <Button variant="ghost" onClick={() => { setWd(e); setReason(""); }}>Withdraw</Button>}
            {(e.status === "Rejected" || e.status === "Withdrawn") && open && ev && <Button variant="secondary" onClick={() => start(ev, e)}>Resubmit</Button>}</span></Row>; })}</Table></section>

    {event && <Modal title={`Enter ${event.promotion_name}`} onClose={() => setEvent(null)}><div className="modal-form">
      <Field label="Item (selling unit)" value={sp} onChange={setSp} options={options} />
      <Field label="Promotion price (₱)" value={price} onChange={setPrice} hint="Must be below the regular price." />
      {err && <div className="alert alert-error"><span>{err}</span></div>}
      <div className="modal-actions"><Button variant="secondary" onClick={() => setEvent(null)}>Cancel</Button><Button onClick={submit}>Send for approval</Button></div></div></Modal>}
    {wd && <Modal title="Withdraw this entry?" onClose={() => setWd(null)}><div className="modal-form"><p><b>{itemLabel(wd)}</b> in {wd.promotion_name}</p><Field label="Reason" multiline value={reason} onChange={setReason} />
      <div className="modal-actions"><Button variant="secondary" onClick={() => setWd(null)}>Keep it</Button><Button variant="danger" onClick={async () => { if (await run(() => ownerAct(sme, "withdraw_promotion_entry", { promotion_entry_id: wd.promotion_entry_id, reason }), "Entry withdrawn.")) setWd(null); }}>Withdraw</Button></div></div></Modal>}
  </>;
}
