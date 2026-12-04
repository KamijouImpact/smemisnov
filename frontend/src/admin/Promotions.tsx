// Promotions (process 3.6, Administrator part): open or cancel events, and approve or reject store entries after checking
// the regular price history.
import { useState } from "react";
import { adminAct } from "../lib/api";
import { Button, Chip, Field, Modal, PageHead, Tabs } from "../components/ui";
import { fmtDate, itemLabel, makeRun, money, statusTone, today, ts, whenText } from "../lib/helpers";
import { AdminProps, PromoEntry } from "../types";

export function Promotions({ ad, reload, notify }: AdminProps) {
  const run = makeRun(reload, notify);
  const [tab, setTab] = useState("Entries");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ promotion_name: "", description: "", starts_at: today(), ends_at: today() });
  const [err, setErr] = useState("");
  const [dec, setDec] = useState<{ e: PromoEntry; decision: "approve" | "reject" } | null>(null);
  const [reason, setReason] = useState("");
  const pending = ad.promotion_entries.filter((e) => e.status === "Pending");
  const rest = ad.promotion_entries.filter((e) => e.status !== "Pending");
  const hist = (e: PromoEntry) => ad.price_history.filter((h) => h.store_price_id === e.store_price_id).slice(0, 3);
  const submit = async () => {
    if (!dec) return;
    try { await adminAct("review_promotion_entry", { promotion_entry_id: dec.e.promotion_entry_id, decision: dec.decision, reason }); await reload(); notify(dec.decision === "approve" ? "Entry approved." : "Entry rejected."); setDec(null); } catch (e) { setErr((e as Error).message); }
  };
  return <>
    <PageHead eyebrow="PRICES" title="Promotions" copy="Promotion events let stores offer a temporary discounted price. The regular price never changes." action={<Button onClick={() => { setOpen(true); setErr(""); }}>+ Promotion event</Button>} />
    <Tabs tabs={["Entries", "Events"]} value={tab} onChange={setTab} />
    {tab === "Events" && <div style={{ display: "grid", gap: 12 }}>{ad.promotions.map((p) => <article className="store-row" key={p.promotion_id}><div className="rank">%</div><div><b>{p.promotion_name}</b><span>{p.description || "No description."}</span><div className="store-chips"><small>{whenText(p.starts_at)} to {whenText(p.ends_at)}</small><Chip tone={statusTone(p.status)}>{p.status === "Open" && ts(p.ends_at) < Date.now() ? "Ended" : p.status}</Chip></div></div>
      <div className="store-price">{p.status === "Open" && <Button variant="ghost" onClick={() => run(() => adminAct("cancel_promotion", { promotion_id: p.promotion_id }), "Promotion cancelled. Regular prices apply again.")}>Cancel event</Button>}</div></article>)}{!ad.promotions.length && <p className="empty-note">No promotion events yet.</p>}</div>}
    {tab === "Entries" && <>
      <h3>Waiting for approval</h3>
      <div style={{ display: "grid", gap: 12, marginBottom: 24 }}>{pending.map((e) => <article className="panel pad" key={e.promotion_entry_id}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><div><b>{itemLabel(e)}</b><br /><small>{e.store_name} · {e.promotion_name} ({fmtDate(e.starts_at)} to {fmtDate(e.ends_at)})</small></div><div style={{ textAlign: "right" }}><small>Regular {money(e.regular_at_entry)}</small><br /><b style={{ fontSize: 20 }}>{money(e.promotion_price)}</b> <small>{Math.round((1 - e.promotion_price / e.regular_at_entry) * 100)}% off</small></div></div>
        <p><small><b>Regular price history:</b> {hist(e).length ? hist(e).map((h) => `${money(h.new_price)} on ${fmtDate(h.effective_at)}`).join(" · ") : "none"}</small></p>
        <div className="modal-actions" style={{ justifyContent: "flex-start" }}><Button onClick={() => { setDec({ e, decision: "approve" }); setReason(""); setErr(""); }}>Approve</Button><Button variant="danger" onClick={() => { setDec({ e, decision: "reject" }); setReason(""); setErr(""); }}>Reject</Button></div></article>)}
        {!pending.length && <p className="empty-note">No entries are waiting.</p>}</div>
      <h3>Decided entries</h3>
      <div style={{ display: "grid", gap: 8 }}>{rest.slice(0, 60).map((e) => <div className="split-row panel pad" key={e.promotion_entry_id}><span><b>{itemLabel(e)}</b> · {e.store_name}<br /><small>{e.promotion_name} · {money(e.promotion_price)} · {e.decision_reason}</small></span><Chip tone={statusTone(e.status)}>{e.status}</Chip></div>)}{!rest.length && <p className="empty-note">Nothing decided yet.</p>}</div></>}
    {open && <Modal title="New promotion event" onClose={() => setOpen(false)}><div className="modal-form"><Field label="Event name" value={f.promotion_name} onChange={(v) => setF({ ...f, promotion_name: v })} /><Field label="Description / terms" multiline value={f.description} onChange={(v) => setF({ ...f, description: v })} />
      <Field label="Starts" type="datetime-local" value={f.starts_at.length === 10 ? f.starts_at + "T00:00" : f.starts_at} onChange={(v) => setF({ ...f, starts_at: v })} /><Field label="Ends" type="datetime-local" value={f.ends_at.length === 10 ? f.ends_at + "T23:59" : f.ends_at} onChange={(v) => setF({ ...f, ends_at: v })} />
      {err && <div className="alert alert-error"><span>{err}</span></div>}<div className="modal-actions"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={async () => { try { await adminAct("create_promotion", f); await reload(); notify("Promotion event opened."); setOpen(false); } catch (e) { setErr((e as Error).message); } }}>Open event</Button></div></div></Modal>}
    {dec && <Modal title={dec.decision === "approve" ? "Approve this entry?" : "Reject this entry?"} onClose={() => setDec(null)}><div className="modal-form"><p><b>{itemLabel(dec.e)}</b> at {dec.e.store_name}: {money(dec.e.promotion_price)}</p><Field label="Reason (required)" multiline value={reason} onChange={setReason} />{err && <div className="alert alert-error"><span>{err}</span></div>}
      <div className="modal-actions"><Button variant="secondary" onClick={() => setDec(null)}>Cancel</Button><Button variant={dec.decision === "approve" ? "primary" : "danger"} onClick={submit}>{dec.decision === "approve" ? "Approve" : "Reject"}</Button></div></div></Modal>}
  </>;
}
