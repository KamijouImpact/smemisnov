// Sign in form: login name and password.
import { FormEvent, useState } from "react";
import { signIn } from "../lib/api";
import { AuthShell } from "../components/AuthShell";
import { Button, Field, PasswordField } from "../components/ui";
import { Screen } from "../types";

export function SignIn({ go, onLogin }: { go: (s: Screen) => void; onLogin: () => Promise<string | null> }) {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!login || !password) return setError("Enter both your login name and password.");
    setLoading(true); setError("");
    try { await signIn(login, password); } catch (err) { setLoading(false); return setError((err as Error).message); }
    const problem = await onLogin();
    if (problem) { setLoading(false); setError(problem); }
  };
  return (
    <AuthShell onBack={() => go("welcome")}>
      <form className="auth-card" onSubmit={submit}>
        <p className="eyebrow">WELCOME BACK</p><h1>Sign in</h1><p>Your role (Administrator, Store Owner or Customer) is detected automatically.</p>
        {error && <div className="alert alert-error"><b>Sign in unsuccessful</b><span>{error}</span></div>}
        <Field label="Login name" value={login} onChange={setLogin} placeholder="Enter your login name" />
        <PasswordField label="Password" value={password} onChange={setPassword} />
        <Button type="submit" full disabled={loading}>{loading ? "Checking account…" : "Sign in →"}</Button>
        <div className="demo"><b>New here?</b><button type="button" onClick={() => go("register")}>Register your store</button><button type="button" onClick={() => go("registerCustomer")}>Create a customer account</button></div>
      </form>
    </AuthShell>
  );
}
