// Account and store decisions (process 1.3): approve, deactivate or reactivate stores and accounts; set up another Administrator.
import { useState } from "react";
import { adminAct } from "../lib/api";
import { Button, Chip, Field, Modal, PageHead, PasswordField, Row, Table, Tabs } from "../components/ui";
import { fmtDate, makeRun, statusTone } from "../lib/helpers";
import { Account, AdminProps } from "../types";

export function Stores({ ad, reload, notify, me }: AdminProps & { me: Account }) {
  const run = makeRun(reload, notify);
  const [tab, setTab] = useState("Stores");
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ full_name: "", login_name: "", password: "" });
  const [err, setErr] = useState("");
  const setStore = (id: number, status: string, msg: string) => run(() => adminAct("set_store_status", { sme_id: id, status }), msg);
  return <>
    <PageHead eyebrow="STORES" title="Stores & accounts" copy="Approve new stores, make stores or accounts inactive, and set up other Administrators." action={tab === "Accounts" ? <Button onClick={() => { setAdding(true); setErr(""); }}>+ Administrator</Button> : undefined} />
    <Tabs tabs={["Stores", "Accounts"]} value={tab} onChange={setTab} />
    {tab === "Stores" ? <section className="panel"><Table cols="2fr 1.4fr 2fr .8fr .9fr 1.4fr" head={["Store", "Owner", "Business type · address", "Products", "Status", ""]} empty="No stores registered yet.">
      {ad.stores.map((s) => <Row key={s.sme_id} cols="2fr 1.4fr 2fr .8fr .9fr 1.4fr"><span><b>{s.store_name}</b><br /><small>Registered {fmtDate(s.registered_at)}</small></span><span>{s.owner_name}{s.owner_status !== "Active" && <><br /><Chip tone="red">Account inactive</Chip></>}</span><span>{s.business_type}<br /><small>{s.address}</small></span><span>{s.products}</span><Chip tone={statusTone(s.status)}>{s.status}</Chip>
        <span style={{ display: "flex", gap: 6 }}>{s.status === "Pending" && <><Button onClick={() => setStore(s.sme_id, "Active", "Store approved.")}>Approve</Button><Button variant="ghost" onClick={() => setStore(s.sme_id, "Inactive", "Store made inactive.")}>Decline</Button></>}
          {s.status === "Active" && <Button variant="ghost" onClick={() => setStore(s.sme_id, "Inactive", "Store made inactive.")}>Make inactive</Button>}
          {s.status === "Inactive" && <Button variant="secondary" onClick={() => setStore(s.sme_id, "Active", "Store reactivated.")}>Reactivate</Button>}</span></Row>)}</Table></section>
    : <section className="panel"><Table cols="2fr 1.4fr 1fr 1fr 1.2fr" head={["Name", "Login name", "Role", "Status", ""]} empty="No accounts.">
      {ad.accounts.map((a) => <Row key={a.user_id} cols="2fr 1.4fr 1fr 1fr 1.2fr"><b>{a.full_name}</b><span>{a.login_name}</span><Chip tone="blue">{a.role}</Chip><Chip tone={statusTone(a.status)}>{a.status}</Chip>
        {a.user_id === me.user_id ? <small>This is you</small> : <Button variant="ghost" onClick={() => run(() => adminAct("set_account_status", { user_id: a.user_id, status: a.status === "Active" ? "Inactive" : "Active" }), a.status === "Active" ? "Account deactivated." : "Account reactivated.")}>{a.status === "Active" ? "Deactivate" : "Reactivate"}</Button>}</Row>)}</Table></section>}
    {adding && <Modal title="Set up an Administrator" onClose={() => setAdding(false)}><div className="modal-form">
      <Field label="Full name" value={f.full_name} onChange={(v) => setF({ ...f, full_name: v })} /><Field label="Login name" value={f.login_name} onChange={(v) => setF({ ...f, login_name: v })} /><PasswordField label="Password" value={f.password} onChange={(v) => setF({ ...f, password: v })} hint="At least 6 characters." />
      {err && <div className="alert alert-error"><span>{err}</span></div>}
      <div className="modal-actions"><Button variant="secondary" onClick={() => setAdding(false)}>Cancel</Button><Button onClick={async () => { try { await adminAct("create_admin", f); await reload(); notify("Administrator account created."); setAdding(false); setF({ full_name: "", login_name: "", password: "" }); } catch (e) { setErr((e as Error).message); } }}>Create</Button></div></div></Modal>}
  </>;
}
