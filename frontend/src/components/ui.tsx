// Shared building blocks: logo, buttons, text boxes, chips (colored labels), pop-up box, tables, page title.
import { CSSProperties, ReactNode } from "react";

export function Mark({ small = false }: { small?: boolean }) {
  return <div className={`mark ${small ? "mark-small" : ""}`} aria-label="Tindahan Control logo">TC</div>;
}

export function Button({ children, variant = "primary", onClick, type = "button", disabled = false, full = false }: {
  children: ReactNode; variant?: "primary" | "secondary" | "ghost" | "danger"; onClick?: () => void; type?: "button" | "submit"; disabled?: boolean; full?: boolean;
}) {
  return <button className={`btn btn-${variant} ${full ? "btn-full" : ""}`} onClick={onClick} type={type} disabled={disabled}>{children}</button>;
}

export type Opt = string | { value: string; label: string };
/* A labelled input. Give `options` to make it a drop-down list, `multiline` to make it a larger text box. */
export function Field({ label, value, onChange, placeholder, type = "text", error, hint, options, multiline, disabled, blank = "Select…" }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; error?: string; hint?: string; options?: Opt[]; multiline?: boolean; disabled?: boolean; blank?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {options ? (
        <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
          <option value="">{blank}</option>
          {options.map((o) => typeof o === "string" ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : multiline ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={3} disabled={disabled} />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} type={type} disabled={disabled} />
      )}
      {error && <small className="error-text">{error}</small>}
      {hint && !error && <small>{hint}</small>}
    </label>
  );
}

export function PasswordField({ label, value, onChange, error, hint }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string }) {
  return <Field label={label} value={value} onChange={onChange} type="password" error={error} hint={hint} />;
}

export function Chip({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "green" | "amber" | "red" | "blue" }) {
  return <span className={`chip chip-${tone}`}>{children}</span>;
}

export function Modal({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal" role="dialog" aria-modal="true" style={wide ? { width: "min(720px, 100%)" } : undefined}>
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close">×</button></div>
        {children}
      </section>
    </div>
  );
}

export function PageHead({ eyebrow, title, copy, action }: { eyebrow: string; title: string; copy: string; action?: ReactNode }) {
  return <header className="page-head"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{copy}</p></div>{action}</header>;
}

/* Tables: `cols` is a CSS grid template such as "2fr 1fr 1fr", one entry per column. */
export function Table({ cols, head, children, empty }: { cols: string; head: string[]; children: ReactNode[] | ReactNode; empty?: string }) {
  const kids = Array.isArray(children) ? children : [children];
  const style: CSSProperties = { gridTemplateColumns: cols };
  return <div className="table"><div className="tr th" style={style}>{head.map((h, i) => <span key={i}>{h}</span>)}</div>{kids.length ? kids : <div className="tr"><span>{empty || "Nothing here yet."}</span></div>}</div>;
}
export function Row({ cols, children }: { cols: string; children: ReactNode }) {
  return <div className="tr" style={{ gridTemplateColumns: cols }}>{children}</div>;
}
export function Tabs({ tabs, value, onChange }: { tabs: string[]; value: string; onChange: (t: string) => void }) {
  return <div className="tabs">{tabs.map((t) => <button key={t} className={value === t ? "active" : ""} onClick={() => onChange(t)}>{t}</button>)}</div>;
}
export function Kpi({ label, value, note, tone }: { label: string; value: ReactNode; note?: string; tone?: "down" | "up" }) {
  return <div className="kpi"><span>{label}</span><strong>{value}</strong>{note && <small className={tone || ""}>{note}</small>}</div>;
}
