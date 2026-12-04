// Customer reports about this store (process 6.3, Owner part). The Administrator asks for the Owner's response;
// the customer's name is not shown.
import { useState } from "react";
import { ownerAct } from "../lib/api";
import { Button, Chip, Field, PageHead } from "../components/ui";
import { itemLabel, makeRun, money, statusTone, whenText } from "../lib/helpers";
import { OwnerProps } from "../types";

export function CustomerReports({ db, store, reload, notify }: OwnerProps) {
  const run = makeRun(reload, notify);
  const [text, setText] = useState<Record<number, string>>({});
  return <>
    <PageHead eyebrow="CUSTOMERS" title="Customer reports" copy="Price concerns that customers reported about your store. The Administrator asks for your response before deciding." />
    {!db.reports.length ? <div className="empty-state"><h2>No reports to respond to</h2><p>When a customer reports a concern and the Administrator asks for your response, it appears here.</p></div>
      : <div style={{ display: "grid", gap: 14 }}>{db.reports.map((r) => <article className="panel pad" key={r.customer_report_id}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><div><b>{itemLabel(r)}</b><br /><small>Reported {whenText(r.submitted_at)}</small></div><Chip tone={statusTone(r.status)}>{r.status}</Chip></div>
        <p>Listed at <b>{money(r.listed_price)}</b>{r.charged_price !== null && <> · customer says they were charged <b>{money(r.charged_price)}</b></>}{r.transaction_at && <> · bought around {whenText(r.transaction_at)}</>}</p>
        <p style={{ background: "var(--bg)", padding: 12, borderRadius: 10 }}>{r.description}{r.evidence_reference && <><br /><small>Evidence: {r.evidence_reference}</small></>}</p>
        {r.owner_response && <p><b>Your response</b> ({whenText(r.responded_at)}): {r.owner_response}</p>}
        {r.status === "Under Review" && <><Field label={r.owner_response ? "Update your response" : "Your response"} multiline value={text[r.customer_report_id] ?? ""} onChange={(v) => setText({ ...text, [r.customer_report_id]: v })} placeholder="Explain what happened" />
          <Button onClick={() => run(() => ownerAct(store.sme_id, "respond_report", { customer_report_id: r.customer_report_id, response: text[r.customer_report_id] ?? "" }), "Response sent to the Administrator.")}>Send response</Button></>}
        {r.status === "Closed" && <div className="alert alert-warn" style={{ marginTop: 8 }}><b>Outcome: {r.outcome}</b><span>{r.outcome_details}</span></div>}
      </article>)}</div>}
  </>;
}
