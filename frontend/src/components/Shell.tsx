// The frame of the signed-in app: left menu, top bar and sign out.
import { ReactNode, useState } from "react";
import { Account } from "../types";
import { Button, Chip, Mark, Modal } from "./ui";

export function Shell({ title, sub, groups, page, setPage, acc, onSignOut, extra, children }: {
  title: string; sub: string; groups: { group: string; pages: string[]; badge?: Record<string, number> }[]; page: string; setPage: (p: string) => void; acc: Account; onSignOut: () => void; extra?: ReactNode; children: (notify: (m: string) => void) => ReactNode;
}) {
  const [dark, setDark] = useState(false);
  const [menu, setMenu] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [toast, setToast] = useState("");
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 3200); };
  return (
    <div className={`workspace ${dark ? "dark" : ""}`}>
      <aside className={`sidebar ${menu ? "open" : ""}`}>
        <div className="sidebar-brand"><Mark small /><div><strong>Tindahan Control</strong><small>{acc.role === "Administrator" ? "Administrator" : "Store Owner"}</small></div></div>
        <nav>{groups.map((g) => <div className="nav-group" key={g.group}><span>{g.group}</span>{g.pages.map((p) => <button key={p} className={page === p ? "active" : ""} onClick={() => { setPage(p); setMenu(false); }}><i>{p.charAt(0)}</i>{p}{g.badge && g.badge[p] ? <small>{g.badge[p]}</small> : null}</button>)}</div>)}</nav>
        <div className="sidebar-help"><b>SME: MIS with Price and Stock Control</b><span>{acc.role === "Administrator" ? "Monitor stores and review requests." : "Keep prices and stock records up to date."}</span></div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMenu(!menu)}>Menu</button>
          <div><strong>{title}</strong><span>{sub}</span></div>
          <div className="user-area">
            {extra}
            <button className="theme-btn" onClick={() => setDark(!dark)}>{dark ? "Light" : "Dark"} mode</button>
            <div className="avatar">{acc.full_name.split(" ").map((x) => x[0]).join("").slice(0, 2)}</div>
            <div className="user-meta"><b>{acc.full_name}</b><Chip tone="blue">{acc.role === "Owner" ? "Store Owner" : acc.role}</Chip></div>
            <Button variant="ghost" onClick={() => setConfirmOut(true)}>Sign out</Button>
          </div>
        </header>
        <main className="page-area">{children(notify)}</main>
      </div>
      {toast && <div className="toast"><span>✓</span>{toast}</div>}
      {confirmOut && <Modal title="Sign out?" onClose={() => setConfirmOut(false)}><p>You’ll return to the welcome page.</p><div className="modal-actions"><Button variant="secondary" onClick={() => setConfirmOut(false)}>Stay signed in</Button><Button variant="danger" onClick={onSignOut}>Sign out</Button></div></Modal>}
    </div>
  );
}
