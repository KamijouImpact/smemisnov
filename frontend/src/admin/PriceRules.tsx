// Price rules (process 3.7): the settings used for automatic price checks. Each change creates a new rule,
// so earlier decisions keep the settings they used.
import { useState } from "react";
import { adminAct } from "../lib/api";
import { Button, Chip, Field, PageHead, Row, Table } from "../components/ui";
import { makeRun, statusTone, whenText } from "../lib/helpers";
import { AdminProps } from "../types";

export function PriceRules({ ad, reload, notify }: AdminProps) {
  const run = makeRun(reload, notify);
  const cur = ad.rules.find((r) => r.status === "Active");
  const [f, setF] = useState({ allowance_percent: cur ? String(cur.allowance_percent) : "10", minimum_stores: cur ? String(cur.minimum_stores) : "3", maximum_age_days: cur ? String(cur.maximum_age_days) : "30" });
  return <>
    <PageHead eyebrow="PRICES" title="Price rules" copy="A new regular price is approved automatically when it is no higher than the median of other stores’ approved prices plus the allowed percentage." />
    {!cur && <div className="alert alert-warn" style={{ marginBottom: 14 }}><b>No active rule</b><span>Until a rule is set, every price request goes to manual review.</span></div>}
    <div className="dashboard-grid"><section className="panel pad"><h3 style={{ marginTop: 0 }}>{cur ? "Change the rule" : "Set the rule"}</h3>
      <Field label="Allowed percentage above the median (%)" value={f.allowance_percent} onChange={(v) => setF({ ...f, allowance_percent: v })} />
      <Field label="Minimum number of other stores" type="number" value={f.minimum_stores} onChange={(v) => setF({ ...f, minimum_stores: v })} hint="With fewer matching stores, the request goes to manual review." />
      <Field label="Maximum age of a reference price (days)" type="number" value={f.maximum_age_days} onChange={(v) => setF({ ...f, maximum_age_days: v })} hint="Older approved prices are not used." />
      <Button onClick={() => run(() => adminAct("set_price_rule", f), "New price rule saved.")}>Save as the new rule</Button></section>
    <section className="panel pad"><h3 style={{ marginTop: 0 }}>How a price is checked</h3>
      <p className="muted-note">1. The system finds the approved regular prices of the same product variation and selling unit in other active stores, no older than the age limit.</p>
      <p className="muted-note">2. If there are enough stores and the product is marked reliable for comparison, it takes the median and adds the allowed percentage, rounded down to the centavo.</p>
      <p className="muted-note">3. A price at or below that limit is approved automatically. Anything else needs the Owner’s explanation and your decision. Promotion prices are never used as references.</p></section></div>
    <h3>Rule history</h3>
    <section className="panel"><Table cols="1.4fr 1fr 1fr 1fr 1.2fr 1fr" head={["Effective from", "Allowance", "Min. stores", "Max. age", "Set by", "Status"]} empty="No rules yet.">{ad.rules.map((r) => <Row key={r.rule_id} cols="1.4fr 1fr 1fr 1fr 1.2fr 1fr"><span>{whenText(r.effective_from)}</span><b>{r.allowance_percent}%</b><span>{r.minimum_stores}</span><span>{r.maximum_age_days} days</span><span>{r.created_by_name}</span><Chip tone={statusTone(r.status)}>{r.status}</Chip></Row>)}</Table></section>
  </>;
}
