// CSV export: builds the file text and starts the download. Excel and Google Sheets open the result.
export type Cell = string | number | null | undefined;

/* quotes cells that contain commas, quotes or line breaks; a text cell that starts with = + - @ gets a leading ' so a spreadsheet never runs it as a formula */
const esc = (c: Cell) => {
  if (c === null || c === undefined) return "";
  let s = String(c);
  if (typeof c === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
export const toCsv = (head: string[], rows: Cell[][]) => [head, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }); // the BOM makes Excel read accents correctly
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
/* money as a plain number with 2 decimals, so spreadsheets can add it up */
export const peso = (n: number | null | undefined) => (n === null || n === undefined ? "" : n.toFixed(2));