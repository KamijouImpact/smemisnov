// Customer reports (process 6.3, Administrator part): check the price and promotion that applied at the time, ask the Owner to
// respond, then close the report with an outcome. Closing a report never changes Price History.
import { useState } from "react";
import { adminAct } from "../lib/api";
import { Button, Chip, Field, Modal, PageHead, Tabs } from "../components/ui";
import { itemLabel, makeRun, money, statusTone, whenText } from "../lib/helpers";
import { AdminProps, CustomerReport } from "../types";

const outcomes = ["Confirmed Discrepancy", "Package Mismatch", "Insufficient Evidence", "No Discrepancy Established"];

export function CustomerReports({ ad, reload, notify }: AdminProps) {
  const run = makeRun(reload, notify);
  const [tab, setTab] = useState("Open");
  const [close, setClose] = useState<CustomerReport | null>(null);
  const [outcome, setOutcome] = useState("");
  const [details, setDetails] = useState("");
  const [err, setErr] = useState("");
  const list = ad.reports.filter((r) => (tab === "Closed" ? r.status === "Closed" : r.status !== "Closed"));
  return <>
    <PageHead eyebrow="CUSTOMERS" title="Customer reports" copy="Check the store’s price at the time, ask the Owner to respond, then record the outcome." />
    <Tabs tabs={["Open", "Closed"]} value={tab} onChange={setTab} />
    <div style={{ display: "grid", gap: 14 }}>{list.map((r) => <article className="panel pad" key={r.customer_report_id}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><div><b>{itemLabel(r)}</b><br /><small>{r.store_name} · reported by {r.customer_name} · {whenText(r.submitted_at)}</small></div><Chip tone={statusTone(r.status)}>{r.status}</Chip></div>
      <div className="context-panel" style={{ padding: 0, marginTop: 8 }}>
        <div><span>Price the customer saw</span><b>{money(r.listed_price)}</b></div>
        <div><span>Amount charged (customer says)</span><b>{r.charged_price !== null ? money(r.charged_price) : "Not stated"}</b></div>
        <div><span>Regular price at that time</span><b>{r.regular_price_then != null ? money(r.regular_price_then) : "No record"}</b></div>
        <div><span>Promotion at that time</span><b>{r.promotion_then ? `${r.promotion_then.promotion_name}: ${money(r.promotion_then.promotion_price)}` : "None"}</b></div></div>
      <p style={{ background: "var(--bg)", padding: 12, borderRadius: 10 }}>{r.description}{r.evidence_reference && <><br /><small>Evidence: {r.evidence_reference}</small></>}</p>
      {r.owner_response ? <p><b>Owner’s response</b> ({whenText(r.responded_at)}): {r.owner_response}</p> : r.status === "Under Review" ? <p><small>Waiting for the Owner’s response.</small></p> : null}
      {r.status === "Closed" ? <div className="alert alert-warn"><b>{r.outcome}</b><span>{r.outcome_details}</span></div>
        : <div className="modal-actions" style={{ justifyContent: "flex-start" }}>{r.status === "Open" && <Button onClick={() => run(() => adminAct("start_report_review", { customer_report_id: r.customer_report_id }), "The Owner can now see this report and respond.")}>Ask the Owner to respond</Button>}<Button variant="secondary" onClick={() => { setClose(r); setOutcome(""); setDetails(""); setErr(""); }}>Close with outcome</Button></div>}
    </article>)}{!list.length && <div className="empty-state"><h2>{tab === "Open" ? "No open reports" : "No closed reports"}</h2><p>Customer price reports appear here.</p></div>}</div>
    {close && <Modal title="Close this report" onClose={() => setClose(null)}><div className="modal-form"><p><b>{itemLabel(close)}</b> · {close.store_name}</p>
      <Field label="Outcome" value={outcome} onChange={setOutcome} options={outcomes} /><Field label="Findings (the customer will see this)" multiline value={details} onChange={setDetails} />{err && <div className="alert alert-error"><span>{err}</span></div>}
      <div className="modal-actions"><Button variant="secondary" onClick={() => setClose(null)}>Cancel</Button><Button onClick={async () => { try { await adminAct("close_report", { customer_report_id: close.customer_report_id, outcome, outcome_details: details }); await reload(); notify("Report closed."); setClose(null); } catch (e) { setErr((e as Error).message); } }}>Close report</Button></div></div></Modal>}
  </>;
}
