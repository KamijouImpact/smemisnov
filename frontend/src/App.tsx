// The top of the app: loads data after sign in and decides which screen to show (Administrator, Owner, Customer or public).
import { useEffect, useState } from "react";
import { loadAdmin, loadCustomer, loadMe, loadOwner, loadPublic, signOut } from "./lib/api";
import { AdminShell } from "./admin/AdminShell";
import { Button, Mark } from "./components/ui";
import { OwnerShell } from "./owner/OwnerShell";
import { PublicGuide } from "./screens/PublicGuide";
import { Register } from "./screens/Register";
import { RegisterCustomer } from "./screens/RegisterCustomer";
import { SignIn } from "./screens/SignIn";
import { Welcome } from "./screens/Welcome";
import { Account, AdminDB, OwnerDB, PublicDB, Screen } from "./types";

const emptyPublic: PublicDB = { categories: [], listings: [], reports: [] };

export default function App() {
  const [pub, setPub] = useState<PublicDB>(emptyPublic);
  const [od, setOd] = useState<OwnerDB | null>(null);
  const [ad, setAd] = useState<AdminDB | null>(null);
  const [acc, setAcc] = useState<Account | null>(null);
  const [sme, setSme] = useState(0); // the selected store of an Owner
  const [screen, setScreen] = useState<Screen>("welcome");
  const [ready, setReady] = useState(false);
  const [fatal, setFatal] = useState("");

  const loadFor = async (a: Account, store = sme) => {
    if (a.role === "Administrator") setAd(await loadAdmin());
    else if (a.role === "Owner") { const d = await loadOwner(store || undefined); setOd(d); if (d.store) setSme(d.store.sme_id); }
    else setPub(await loadCustomer());
  };
  const loadPub = async () => { setPub(await loadPublic()); setAd(null); setOd(null); setAcc(null); setSme(0); };
  const enter = async (): Promise<string | null> => {
    const a = await loadMe();
    if (!a) { await loadPub(); return "Could not sign in."; }
    await loadFor(a, 0); setAcc(a);
    setScreen(a.role === "Customer" ? "public" : "app");
    return null;
  };
  useEffect(() => {
    (async () => {
      try { const a = await loadMe(); if (a) { await enter(); } else await loadPub(); }
      catch (e) { setFatal((e as Error).message); }
      setReady(true);
    })();
  }, []);
  const logout = async (to: Screen) => { await signOut(); await loadPub(); setScreen(to); };
  const reload = async () => { const a = await loadMe(); if (a) { setAcc(a); await loadFor(a); } };
  const switchStore = async (id: number) => { setSme(id); if (acc) { setOd(await loadOwner(id)); } };

  if (fatal) return <main className="expired"><Mark /><h1>Can’t reach the database</h1><p>{fatal}</p><Button onClick={() => window.location.reload()}>Try again</Button></main>;
  if (!ready) return <main className="expired"><Mark /><h1>Loading…</h1></main>;
  if (screen === "welcome") return <Welcome go={setScreen} />;
  if (screen === "register") return <Register go={setScreen} />;
  if (screen === "registerCustomer") return <RegisterCustomer go={setScreen} />;
  if (screen === "signin") return <SignIn go={setScreen} onLogin={enter} />;
  if (screen === "public") return <PublicGuide go={setScreen} db={pub} me={acc} onSignOut={() => { logout("welcome"); }} reload={reload} />;
  if (screen === "app" && acc?.role === "Administrator" && ad) return <AdminShell acc={acc} ad={ad} reload={reload} onSignOut={() => { logout("welcome"); }} />;
  if (screen === "app" && acc?.role === "Owner" && od) return <OwnerShell acc={acc} db={od} reload={reload} switchStore={switchStore} onSignOut={() => { logout("welcome"); }} />;
  return <Welcome go={setScreen} />;
}
