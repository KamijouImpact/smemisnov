// Customer registration: full name, login name and password. Customers can report price concerns.
import { FormEvent, useState } from "react";
import { registerCustomer } from "../lib/api";
import { AuthShell } from "../components/AuthShell";
import { Button, Field, PasswordField } from "../components/ui";
import { Screen } from "../types";

export function RegisterCustomer({ go }: { go: (s: Screen) => void }) {
  const [f, setF] = useState({ full_name: "", login_name: "", password: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true); setError("");
    try { await registerCustomer(f); setDone(true); } catch (err) { setError((err as Error).message); }
    setLoading(false);
  };
  if (done) return (
    <AuthShell onBack={() => go("welcome")} aside={false}>
      <div className="auth-card"><p className="eyebrow">ACCOUNT CREATED</p><h1>You’re ready to sign in</h1><p>Your customer account is active. Sign in to search products and report price concerns.</p><Button full onClick={() => go("signin")}>Go to sign in</Button></div>
    </AuthShell>
  );
  return (
    <AuthShell onBack={() => go("welcome")}>
      <form className="auth-card" onSubmit={submit}>
        <p className="eyebrow">CUSTOMER ACCOUNT</p><h1>Create a customer account</h1><p>You can search products without an account. An account lets you report a price concern and follow its status.</p>
        {error && <div className="alert alert-error"><b>Could not register</b><span>{error}</span></div>}
        <Field label="Your full name" value={f.full_name} onChange={set("full_name")} />
        <Field label="Login name" value={f.login_name} onChange={set("login_name")} hint="Letters, numbers, dots or underscores. At least 4 characters." />
        <PasswordField label="Password" value={f.password} onChange={set("password")} hint="At least 6 characters." />
        <Button type="submit" full disabled={loading}>{loading ? "Creating…" : "Create account"}</Button>
      </form>
    </AuthShell>
  );
}
