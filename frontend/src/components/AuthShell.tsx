// The layout around sign in and register forms (blue side panel + form).
import { ReactNode } from "react";
import { Mark } from "./ui";

export function AuthShell({ children, onBack, aside = true }: { children: ReactNode; onBack: () => void; aside?: boolean }) {
  return (
    <main className="auth-layout">
      {aside && <aside className="auth-aside"><div className="brand brand-light"><Mark small /><strong>Tindahan Control</strong></div><div><p className="eyebrow">SMALL STORE. CLEAR VIEW.</p><h2>Make better decisions, every day.</h2><p>Track prices, stock, and sales without the spreadsheets.</p></div><div className="quote">“Madali nang malaman kung ano ang kulang at ano ang mabenta.”<small>— Sample store owner, Quezon City</small></div></aside>}
      <section className="auth-main"><button className="back-btn" onClick={onBack}>← Back</button>{children}</section>
    </main>
  );
}
