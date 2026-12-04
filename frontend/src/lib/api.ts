// Every call to the back end is here. Pages call these small functions and never use fetch directly.
// The back end is Supabase: each call below runs one database function (api_auth, api_owner, api_admin,
// api_customer, api_public, api_report) through Supabase's REST endpoint. The business rules live in the database.
import { Account, AdminDB, OwnerDB, PublicDB, Report } from "../types";

const SB_URL = ((import.meta.env.VITE_SUPABASE_URL as string) || "").replace(/\/+$/, "");
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || ""; // the public "anon" key: safe to ship in the browser

/* the sign-in token is kept in this browser only */
const TOKEN_KEY = "tindahan_token";
const getToken = (): string | null => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
const setToken = (t: string | null) => { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ } };

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!SB_URL || !KEY) throw new Error("Supabase is not set up. Put VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env, then restart npm run dev.");
  let res: Response;
  try {
    res = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { "Content-Type": "application/json", apikey: KEY, Authorization: `Bearer ${KEY}` }, body: JSON.stringify(args) });
  } catch { throw new Error("Could not reach the server. Check your internet connection."); }
  let data: any = null;
  try { data = await res.json(); } catch { /* not JSON */ }
  if (!res.ok) {
    const err = new Error((data && (data.message || data.error)) || "The server returned an error (" + res.status + ").");
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return data as T;
}

/* ---------- loading data ---------- */
export const loadPublic = () => rpc<PublicDB>("api_public");
export const loadCustomer = () => rpc<PublicDB>("api_customer", { p_token: getToken() });
export const loadOwner = (sme?: number) => rpc<OwnerDB>("api_owner", { p_token: getToken(), p_sme: sme || null });
export const loadAdmin = () => rpc<AdminDB>("api_admin", { p_token: getToken() });
export async function loadMe(): Promise<Account | null> {
  if (!getToken()) return null;
  try { return await rpc<Account>("api_auth", { p_action: "me", p_token: getToken() }); } catch (e) {
    if ((e as Error & { status?: number }).status === 401) { setToken(null); return null; }
    throw e;
  }
}
export const loadReport = (type: string, from: string, to: string, sme?: number) =>
  rpc<Report>("api_report", { p_token: getToken(), p_type: type, p_from: from, p_to: to, p_sme: sme || null });

/* ---------- accounts ---------- */
export async function signIn(login_name: string, password: string) {
  const r = await rpc<{ ok: boolean; token: string }>("api_auth", { p_action: "login", p_body: { login_name, password } });
  setToken(r.token);
  return r;
}
export const signOut = async () => {
  const t = getToken();
  setToken(null);
  if (t) await rpc("api_auth", { p_action: "logout", p_token: t }).catch(() => undefined);
};
export const loginAvailable = async (login_name: string) => (await rpc<{ available: boolean }>("api_auth", { p_action: "login_name_available", p_body: { login_name } })).available;
export const registerOwner = (d: Record<string, string>) => rpc("api_auth", { p_action: "register_owner", p_body: d });
export const registerCustomer = (d: Record<string, string>) => rpc("api_auth", { p_action: "register_customer", p_body: d });

/* ---------- actions: the action name says what happens (see api_owner, api_admin, api_customer in the database) ---------- */
export const ownerAct = <T = { ok: boolean }>(sme: number, action: string, body: Record<string, unknown> = {}) => rpc<T>("api_owner", { p_token: getToken(), p_action: action, p_body: body, p_sme: sme || null });
export const adminAct = <T = { ok: boolean }>(action: string, body: Record<string, unknown> = {}) => rpc<T>("api_admin", { p_token: getToken(), p_action: action, p_body: body });
export const customerAct = (action: string, body: Record<string, unknown> = {}) => rpc<{ ok: boolean; message?: string }>("api_customer", { p_token: getToken(), p_action: action, p_body: body });
