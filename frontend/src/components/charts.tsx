// The admin charts (donut, bars, line, price bars) drawn by hand. EDIT chart colors in TONE.
import { money } from "../lib/helpers";

export const TONE = { green: "#147a52", red: "#bd2c3b", amber: "#e29a27", blue: "#1f4fd8", grey: "#98a2b8" };

export function Donut({ parts, label }: { parts: { label: string; value: number; color: string }[]; label: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0), R = 52, C = 2 * Math.PI * R;
  let acc = 0;
  return <div className="donut"><svg viewBox="0 0 140 140" role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.value}`).join(", ")}`}><circle cx="70" cy="70" r={R} fill="none" stroke="var(--line)" strokeWidth="20" />{total > 0 && parts.map((p) => { const len = p.value / total * C; const el = <circle key={p.label} cx="70" cy="70" r={R} fill="none" stroke={p.color} strokeWidth="20" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)" />; acc += len; return el; })}<text x="70" y="68" textAnchor="middle" className="donut-n">{total}</text><text x="70" y="86" textAnchor="middle" className="donut-s">{label}</text></svg><ul>{parts.map((p) => <li key={p.label}><i style={{ background: p.color }} />{p.label}<b>{p.value}</b></li>)}</ul></div>;
}

export function HBars({ rows, unit = "", signed = false }: { rows: { label: string; value: number; color?: string }[]; unit?: string; signed?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  if (!rows.length) return <p className="empty-note">No data yet.</p>;
  return <div className="hbars">{rows.map((r) => <div key={r.label}><span title={r.label}>{r.label}</span><div><i style={{ width: `${Math.max(2, Math.abs(r.value) / max * 100)}%`, background: r.color || TONE.blue }} /></div><b>{signed && r.value > 0 ? "+" : ""}{r.value}{unit}</b></div>)}</div>;
}

export function LineChart({ values, labels }: { values: number[]; labels: string[] }) {
  const max = Math.max(1, ...values), W = 600, H = 170;
  const pts = values.map((v, i) => [values.length > 1 ? i * (W / (values.length - 1)) : W / 2, H - 12 - v / max * (H - 34)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return <div className="linec"><svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Line chart, highest value ${max}`}><path d={`${d} L${W},${H} L0,${H}Z`} fill="var(--blue)" opacity=".08" /><path d={d} fill="none" stroke="var(--blue)" strokeWidth="3" vectorEffect="non-scaling-stroke" /></svg><div className="linec-x">{labels.map((l, i) => <span key={i}>{i % 2 === 0 ? l : ""}</span>)}</div></div>;
}

export function PriceBars({ rows, median }: { rows: { label: string; value: number; color: string }[]; median: number | null }) {
  const top = Math.max(1, ...rows.map((r) => r.value), median || 0) * 1.18, W = Math.max(420, rows.length * 100), H = 210;
  const y = (v: number) => H - 34 - v / top * (H - 56), step = W / Math.max(1, rows.length);
  return <div className="pbars"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Price per business compared with the area median" style={{ minWidth: W / 1.6 }}>
    {rows.map((r, i) => { const x = i * step + step / 2; return <g key={r.label}><rect x={x - 22} y={y(r.value)} width="44" height={H - 34 - y(r.value)} rx="5" fill={r.color} /><text x={x} y={y(r.value) - 6} textAnchor="middle" className="pb-v">{money(r.value)}</text><text x={x} y={H - 14} textAnchor="middle" className="pb-l">{r.label.length > 16 ? `${r.label.slice(0, 15)}…` : r.label}</text></g>; })}
    {median != null && <g><line x1="0" x2={W} y1={y(median)} y2={y(median)} stroke="#e29a27" strokeWidth="2" strokeDasharray="6 5" /><text x={W - 4} y={y(median) - 5} textAnchor="end" className="pb-m">Area median {money(median)}</text></g>}
  </svg></div>;
}
