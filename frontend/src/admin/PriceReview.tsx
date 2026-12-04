// Price review (processes 3.4, 3.5): requests that were not approved automatically. The Administrator sees the review reason,
// the Owner's explanation and the reference prices that were used, then approves or rejects with a reason.
import { useState } from "react";
import { adminAct } from "../lib/api";
import { Button, Chip, Field, Modal, PageHead, Row, Table, Tabs } from "../components/ui";
import { fmtDate, itemLabel, money, searchKey, statusTone, whenText } from "../lib/helpers";
import { AdminProps, PriceRequest } from "../types";

export function PriceReview({ ad, reload, notify }: AdminProps) {
  const [tab, setTab] = useState("Needs review");
  const [q, setQ] = useState("");
  const [dec, setDec] = useState<{ r: PriceRequest; decision: "approve" | "reject" } | null>(null);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const pending = ad.price_requests.filter((r) => r.status === "Pending Price Review").reverse();
  const decided = ad.price_requests.filter((r) => r.status !== "Pending Price Review");
  const hist = ad.price_history.filter((h) => searchKey(`${h.store_name} ${h.product_name} ${h.brand_name || ""}`).includes(searchKey(q)));
  const reasonText: Record<string, string> = { "Above Reference": "Above the allowed price", "Too Few References": "Too few matching stores", "No Active Rule": "No active price rule", "Unreliable Product Match": "Not marked reliable for comparison" };
  const submit = async () => {
    if (!dec) return;
    try { await adminAct("review_price_request", { price_request_id: dec.r.price_request_id, decision: dec.decision, reason }); await reload(); notify(dec.decision === "approve" ? "Price approved and activated." : "Price request rejected."); setDec(null); } catch (e) { setErr((e as Error).message); }
  };
  return <>
    <PageHead eyebrow="PRICES" title="Price review" copy="Prices within the allowed limit are approved automatically. Everything else waits here for an explanation and your decision." />
    <Tabs tabs={["Needs review", "Decided", "Price history"]} value={tab} onChange={setTab} />
    {tab === "Needs review" && <div style={{ display: "grid", gap: 14 }}>{pending.map((r) => <article className="panel pad" key={r.price_request_id}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><div><b>{itemLabel(r)}</b><br /><small>{r.store_name} · submitted {whenText(r.submitted_at)} by {r.submitted_by_name}</small></div><div style={{ textAlign: "right" }}><small>Current {money(r.previous_price)}</small><br /><b style={{ fontSize: 20 }}>{money(r.proposed_price)}</b></div></div>
      <p><Chip tone="amber">{r.review_reason ? reasonText[r.review_reason] : "Review"}</Chip></p>
      <div className="alert alert-warn" style={{ background: "var(--bg)", color: "var(--ink)", borderColor: "var(--line)" }}><b>Owner’s explanation</b><span>{r.owner_reason || "Not provided yet."}</span></div>
      <div className="context-panel" style={{ padding: 0, marginTop: 10 }}>
        <div><span>Rule used</span><b>{r.minimum_stores ? `${r.allowance_percent}% above median · at least ${r.minimum_stores} stores · up to ${r.maximum_age_days} days old` : "None"}</b></div>
        <div><span>Reference stores found</span><b>{r.reference_count ?? 0}</b></div>
        <div><span>Reference median</span><b>{r.reference_median != null ? `₱${r.reference_median.toFixed(3)}` : "Not available"}</b></div>
        <div><span>Highest allowed price</span><b>{r.allowed_price != null ? money(r.allowed_price) : "Not available"}</b></div></div>
      {r.references && r.references.length > 0 && <p><small><b>Reference prices:</b> {r.references.map((x) => `${x.store_name} ${money(x.new_price)} (${fmtDate(x.effective_at)})`).join(" · ")}</small></p>}
      <div className="modal-actions" style={{ justifyContent: "flex-start" }}><Button disabled={!r.owner_reason} onClick={() => { setDec({ r, decision: "approve" }); setReason(""); setErr(""); }}>Approve</Button><Button variant="danger" onClick={() => { setDec({ r, decision: "reject" }); setReason(""); setErr(""); }}>Reject</Button>{!r.owner_reason && <small>Approval needs the Owner’s explanation. You can reject if none is given.</small>}</div>
    </article>)}{!pending.length && <div className="empty-state"><h2>Nothing to review</h2><p>New requests that need a decision will appear here.</p></div>}</div>}
    {tab === "Decided" && <section className="panel"><Table cols="1.2fr 2fr 1.2fr 1fr 2fr" head={["Store", "Item", "Price", "Result", "Decision"]} empty="No decisions yet.">{decided.slice(0, 100).map((r) => <Row key={r.price_request_id} cols="1.2fr 2fr 1.2fr 1fr 2fr"><span>{r.store_name}</span><b>{itemLabel(r)}</b><span>{money(r.previous_price)} → <b>{money(r.proposed_price)}</b></span><Chip tone={statusTone(r.status)}>{r.status}</Chip><span><small>{r.decision_source === "System" ? "Automatic · " : (r.reviewed_by_name || "") + (r.reviewed_by_name ? " · " : "")}{r.decision_reason}</small></span></Row>)}</Table></section>}
    {tab === "Price history" && <><div className="panel pad" style={{ marginBottom: 12 }}><Field label="Filter by store or product" value={q} onChange={setQ} /></div>
      <section className="panel"><Table cols="1.2fr 2fr 1.4fr 1.4fr 1.2fr" head={["Store", "Item", "Change", "Approved by", "Effective"]} empty="No price history.">{hist.slice(0, 150).map((h) => <Row key={h.price_history_id} cols="1.2fr 2fr 1.4fr 1.4fr 1.2fr"><span>{h.store_name}</span><b>{itemLabel(h)}</b><span>{money(h.old_price)} → <b>{money(h.new_price)}</b></span><span>{h.decision_source === "System" ? "Automatic check" : h.reviewed_by_name || "Administrator"}</span><span>{whenText(h.effective_at)}</span></Row>)}</Table></section></>}
    {dec && <Modal title={dec.decision === "approve" ? "Approve this price?" : "Reject this request?"} onClose={() => setDec(null)}><div className="modal-form"><p><b>{itemLabel(dec.r)}</b> at {dec.r.store_name}: {money(dec.r.previous_price)} → <b>{money(dec.r.proposed_price)}</b></p>
      <Field label="Reason for your decision (required)" multiline value={reason} onChange={setReason} />{err && <div className="alert alert-error"><span>{err}</span></div>}
      <div className="modal-actions"><Button variant="secondary" onClick={() => setDec(null)}>Cancel</Button><Button variant={dec.decision === "approve" ? "primary" : "danger"} onClick={submit}>{dec.decision === "approve" ? "Approve price" : "Reject request"}</Button></div></div></Modal>}
  </>;
}
