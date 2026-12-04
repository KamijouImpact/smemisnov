// Prices (processes 3.1 to 3.5 for the Owner): submit a regular price, see whether it was approved automatically or needs review,
// explain it when asked, withdraw or revise a request, and read the price history.
import { useState } from "react";
import { ownerAct } from "../lib/api";
import { Button, Chip, Field, Modal, PageHead, Row, Table, Tabs } from "../components/ui";
import { fmtDate, itemLabel, makeRun, money, statusTone, whenText } from "../lib/helpers";
import { OwnerProps, PriceRequest } from "../types";

type Target = { store_price_id: number; label: string; current: number | null; previous_request_id?: number; proposed?: string };
type Outcome = { price_request_id: number; status: string; message: string };

export function Prices({ db, store, reload, notify }: OwnerProps) {
  const run = makeRun(reload, notify);
  const sme = store.sme_id;
  const [tab, setTab] = useState("Selling prices");
  const [target, setTarget] = useState<Target | null>(null);
  const [price, setPrice] = useState("");
  const [reason, setReason] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [err, setErr] = useState("");
  const [explain, setExplain] = useState<PriceRequest | null>(null);
  const [withdraw, setWithdraw] = useState<PriceRequest | null>(null);
  const [text, setText] = useState("");

  const rows = db.listings.filter((l) => l.status === "Active").flatMap((l) => l.prices.filter((p) => p.status === "Active").map((p) => ({ l, p })));
  const open = (t: Target) => { setTarget(t); setPrice(t.proposed || ""); setReason(""); setOutcome(null); setErr(""); };
  const close = () => { setTarget(null); setOutcome(null); };
  const submit = async () => {
    if (!target) return;
    try {
      const r = await ownerAct<Outcome & { ok: boolean }>(sme, "submit_price_request", { store_price_id: target.store_price_id, proposed_price: price, owner_reason: reason, previous_request_id: target.previous_request_id || 0 });
      await reload(); setErr(""); setOutcome(r);
      if (r.status === "Pending Price Review" && reason.trim()) setReason("");
    } catch (e) { setErr((e as Error).message); }
  };
  const pendingFor = (id: number) => db.price_requests.find((r) => r.store_price_id === id && r.status === "Pending Price Review");
  const lastOutcome = outcome ? db.price_requests.find((r) => r.price_request_id === outcome.price_request_id) : undefined;

  return <>
    <PageHead eyebrow="PRICES" title="Prices" copy="Each selling unit has one regular price. A new price is checked against other stores; if it needs review, the Administrator decides." />
    <Tabs tabs={["Selling prices", "My requests", "Price history"]} value={tab} onChange={setTab} />

    {tab === "Selling prices" && <section className="panel"><Table cols="2.4fr 1.1fr 1.4fr 1fr" head={["Item and selling unit", "Regular price", "Status", ""]} empty="No active products. Add a product first.">
      {rows.map(({ l, p }) => { const pend = pendingFor(p.store_price_id); const label = itemLabel({ ...l, unit_name: p.unit_name });
        return <Row key={p.store_price_id} cols="2.4fr 1.1fr 1.4fr 1fr">
          <span><b>{label}</b>{p.stock_units > 1 && <><br /><small>{p.stock_units} {l.stock_unit} per {p.unit_name}</small></>}</span>
          <span>{p.regular_price === null ? <small>No approved price yet</small> : <><b>{money(p.regular_price)}</b><br /><small>since {fmtDate(p.price_updated_at)}</small></>}</span>
          <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{pend ? <Chip tone="amber">Price {money(pend.proposed_price)} waiting for review</Chip> : p.regular_price === null ? <Chip tone="neutral">Not for sale yet</Chip> : <Chip tone="green">Active</Chip>}{p.promotion_price !== null && <Chip tone="blue">Promotion {money(p.promotion_price)}</Chip>}</span>
          {pend ? <Button variant="ghost" onClick={() => { setTab("My requests"); }}>View request</Button> : <Button onClick={() => open({ store_price_id: p.store_price_id, label, current: p.regular_price })}>{p.regular_price === null ? "Set price" : "Change price"}</Button>}
        </Row>; })}
    </Table></section>}

    {tab === "My requests" && <section className="panel"><Table cols="2fr 1.2fr 1.1fr 2fr 1.3fr" head={["Item", "Price", "Status", "Explanation / decision", ""]} empty="You haven’t submitted any price requests.">
      {db.price_requests.map((r) => { const pending = r.status === "Pending Price Review"; const canRevise = (r.status === "Rejected" || r.status === "Withdrawn") && !pendingFor(r.store_price_id);
        return <Row key={r.price_request_id} cols="2fr 1.2fr 1.1fr 2fr 1.3fr">
          <span><b>{itemLabel(r)}</b><br /><small>{whenText(r.submitted_at)}</small></span>
          <span>{money(r.previous_price)} → <b>{money(r.proposed_price)}</b></span>
          <span><Chip tone={statusTone(r.status)}>{pending ? "Needs review" : r.status}</Chip>{pending && r.review_reason && <><br /><small>{r.review_reason}</small></>}{r.decision_source === "System" && <><br /><small>Automatic</small></>}</span>
          <span>{pending && !r.owner_reason ? <b style={{ color: "var(--amber)" }}>Please explain this price.</b> : null}{r.owner_reason && <small>You: {r.owner_reason}<br /></small>}{r.decision_reason && <small>{r.reviewed_by_name ? r.reviewed_by_name + ": " : ""}{r.decision_reason}</small>}</span>
          <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {pending && <Button onClick={() => { setExplain(r); setText(r.owner_reason || ""); }}>{r.owner_reason ? "Edit explanation" : "Explain"}</Button>}
            {pending && <Button variant="ghost" onClick={() => { setWithdraw(r); setText(""); }}>Withdraw</Button>}
            {canRevise && <Button variant="secondary" onClick={() => { setTab("Selling prices"); open({ store_price_id: r.store_price_id, label: itemLabel(r), current: r.previous_price, previous_request_id: r.price_request_id, proposed: String(r.proposed_price) }); }}>Revise</Button>}
          </span>
        </Row>; })}
    </Table></section>}

    {tab === "Price history" && <section className="panel"><Table cols="2.2fr 1.4fr 1.4fr 1.2fr" head={["Item", "Change", "Approved by", "Effective"]} empty="No approved prices yet.">
      {db.price_history.map((h) => <Row key={h.price_history_id} cols="2.2fr 1.4fr 1.4fr 1.2fr"><b>{itemLabel(h)}</b><span>{money(h.old_price)} → <b>{money(h.new_price)}</b></span><span>{h.decision_source === "System" ? "Automatic check" : h.reviewed_by_name || "Administrator"}</span><span>{whenText(h.effective_at)}</span></Row>)}
    </Table></section>}

    {target && <Modal title={target.current === null ? "Set regular price" : "Change regular price"} onClose={close}>
      {!outcome ? <div className="modal-form">
        <div className="current-price"><span>{target.label}</span><small>Current regular price</small><strong>{money(target.current)}</strong></div>
        <Field label="New regular price (₱)" value={price} onChange={setPrice} placeholder="0.00" />
        <Field label="Explanation (needed only if the price goes to review)" multiline value={reason} onChange={setReason} placeholder="Why is this the right price?" />
        <p className="muted-note">Your price is checked against approved prices from other stores. Promotion prices are separate and never change the regular price.</p>
        {err && <div className="alert alert-error"><span>{err}</span></div>}
        <div className="modal-actions"><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={submit}>Submit price</Button></div></div>
        : outcome.status === "Approved" ? <div className="modal-success"><div className="success-icon">✓</div><h3>Price approved</h3><p>{outcome.message} The new regular price is {money(Number(price))}.</p><Button full onClick={close}>Done</Button></div>
        : <div className="modal-form"><div className="alert alert-warn"><b>Needs review</b><span>{outcome.message}</span></div>
          {lastOutcome?.owner_reason ? <p>Your explanation was sent with the request.</p> : <><Field label="Your explanation" multiline value={text} onChange={setText} placeholder="Explain the price for the Administrator" />
            <Button onClick={async () => { if (await run(() => ownerAct(sme, "explain_price_request", { price_request_id: outcome.price_request_id, owner_reason: text }), "Explanation sent.")) close(); }}>Send explanation</Button></>}
          <Button variant="secondary" onClick={close}>{lastOutcome?.owner_reason ? "Done" : "Explain later"}</Button></div>}
    </Modal>}

    {explain && <Modal title="Explain your price" onClose={() => setExplain(null)}><div className="modal-form"><p><b>{itemLabel(explain)}</b> · proposed {money(explain.proposed_price)}</p>
      <Field label="Explanation" multiline value={text} onChange={setText} />
      <div className="modal-actions"><Button variant="secondary" onClick={() => setExplain(null)}>Cancel</Button><Button onClick={async () => { if (await run(() => ownerAct(sme, "explain_price_request", { price_request_id: explain.price_request_id, owner_reason: text }), "Explanation saved.")) setExplain(null); }}>Save</Button></div></div></Modal>}

    {withdraw && <Modal title="Withdraw this request?" onClose={() => setWithdraw(null)}><div className="modal-form"><p><b>{itemLabel(withdraw)}</b> · proposed {money(withdraw.proposed_price)}</p>
      <Field label="Reason for withdrawing" multiline value={text} onChange={setText} />
      <div className="modal-actions"><Button variant="secondary" onClick={() => setWithdraw(null)}>Keep it</Button><Button variant="danger" onClick={async () => { if (await run(() => ownerAct(sme, "withdraw_price_request", { price_request_id: withdraw.price_request_id, reason: text }), "Request withdrawn.")) setWithdraw(null); }}>Withdraw</Button></div></div></Modal>}
  </>;
}
