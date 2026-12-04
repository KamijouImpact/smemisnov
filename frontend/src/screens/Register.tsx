// Store registration (process 1.1): the Owner's account and the store's details. The store waits for Administrator approval.
import { FormEvent, useState } from "react";
import { registerOwner } from "../lib/api";
import { AuthShell } from "../components/AuthShell";
import { Button, Field, PasswordField } from "../components/ui";
import { businessTypes } from "../lib/helpers";
import { Screen } from "../types";

export function Register({ go }: { go: (s: Screen) => void }) {
  const [f, setF] = useState({ full_name: "", login_name: "", password: "", store_name: "", business_type: "", address: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true); setError("");
    try { await registerOwner(f); setDone(true); } catch (err) { setError((err as Error).message); }
    setLoading(false);
  };
  if (done) return (
    <AuthShell onBack={() => go("welcome")} aside={false}>
      <div className="auth-card"><p className="eyebrow">REGISTRATION RECEIVED</p><h1>Your store is waiting for approval</h1>
        <p>The Administrator will review <b>{f.store_name}</b>. You can sign in now; you’ll be able to add products, prices and stock as soon as the store is approved.</p>
        <Button full onClick={() => go("signin")}>Go to sign in</Button></div>
    </AuthShell>
  );
  return (
    <AuthShell onBack={() => go("welcome")}>
      <form className="auth-card" onSubmit={submit}>
        <p className="eyebrow">STORE REGISTRATION</p><h1>Register your store</h1><p>Create your Owner account and tell us about the store. The Administrator approves new stores.</p>
        {error && <div className="alert alert-error"><b>Could not register</b><span>{error}</span></div>}
        <Field label="Your full name" value={f.full_name} onChange={set("full_name")} />
        <Field label="Login name" value={f.login_name} onChange={set("login_name")} hint="Letters, numbers, dots or underscores. At least 4 characters." />
        <PasswordField label="Password" value={f.password} onChange={set("password")} hint="At least 6 characters." />
        <Field label="Store name" value={f.store_name} onChange={set("store_name")} />
        <Field label="Type of retail business" value={f.business_type} onChange={set("business_type")} options={businessTypes} />
        <Field label="Store address" value={f.address} onChange={set("address")} placeholder="Street, barangay, city" />
        <Button type="submit" full disabled={loading}>{loading ? "Registering…" : "Register store"}</Button>
      </form>
    </AuthShell>
  );
}
