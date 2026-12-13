// Shared runtime for the three pages: config + branding, data store (Supabase or demo), formatting.
import { DEMO } from './demo-data.js';

export const params = new URLSearchParams(location.search);
export const TBC = 'a confirmar';

const nf1 = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 });
const none = (v) => v === null || v === undefined || v === '';
export const fmtH = (h) => (none(h) ? TBC : `${nf1.format(h)} h`);
export const fmtEur = (n) => (none(n) ? TBC : `${nf0.format(Math.round(n))} €`);
export const fmtMonths = (m) =>
  none(m) ? TBC : m === Infinity ? 'não se paga só em tempo' : m < 1 ? 'menos de 1 mês' : `${nf1.format(m)} meses`;
export const fmtDate = (d) => new Date(d).toLocaleDateString('pt-PT');
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function loadConfig() {
  const cfg = await (await fetch('config.json', { cache: 'no-store' })).json();
  cfg.demo = cfg.demo || !cfg.supabase?.url;
  for (const [k, v] of Object.entries(cfg.brand.colors || {})) document.documentElement.style.setProperty(`--${k}`, v);
  return cfg;
}

export const brandMark = (cfg) =>
  cfg.brand.logoUrl
    ? `<img class="logo" src="${esc(cfg.brand.logoUrl)}" alt="${esc(cfg.brand.name)}">`
    : `<span class="wordmark">${esc(cfg.brand.name)}</span>`;

// Fields the form may write — same list the diag_save RPC accepts.
const EDITABLE = ['business_name', 'sector', 'employees', 'opening_hours', 'software', 'software_other',
  'contact_name', 'contact_phone', 'contact_email', 'hourly_cost', 'notes'];

// A copy is a starting point for a similar business: keep the process list, drop the person and their consent.
const copyOf = (d) => ({
  business_name: `${d.business_name} (cópia)`, sector: d.sector, employees: d.employees,
  opening_hours: d.opening_hours, software: d.software, software_other: d.software_other,
  hourly_cost: d.hourly_cost, notes: d.notes,
});
const stripProcess = ({ id, diagnostic_id, ...p }) => p;
const byPosition = (d) => (d?.processes?.sort((a, b) => a.position - b.position), d);

export const makeStore = (cfg) => (cfg.demo ? demoStore(cfg) : supabaseStore(cfg));

// ── Demo: fictional data in localStorage, same interface as Supabase ──
function demoStore(cfg) {
  const KEY = 'diagnostico-ia-demo-v1';
  const load = () => JSON.parse(localStorage.getItem(KEY) || 'null') ?? structuredClone(DEMO);
  const save = (all) => localStorage.setItem(KEY, JSON.stringify(all));
  const now = () => new Date().toISOString();
  const fresh = (extra) => ({
    id: crypto.randomUUID(), share_token: crypto.randomUUID(), business_name: '', sector: null, software: [],
    consent_at: null, consent_source: null, hourly_cost: cfg.defaultHourlyCost, processes: [],
    created_at: now(), updated_at: now(), ...extra,
  });
  return {
    demo: true,
    session: async () => ({ user: { email: 'demo' } }),
    signIn: async () => {},
    signOut: async () => {},
    list: async () => load().sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    get: async (id) => load().find((d) => d.id === id) ?? null,
    getByToken: async (t) => load().find((d) => d.share_token === t) ?? null,
    async saveByToken(t, data) {
      const all = load(), d = all.find((x) => x.share_token === t);
      if (!d) throw new Error('diagnóstico não encontrado');
      for (const k of EDITABLE) if (k in data) d[k] = data[k];
      d.consent_at = data.consent ? d.consent_at ?? now() : null;
      d.consent_source = data.consent ? d.consent_source ?? data.consent_source : null;
      d.processes = (data.processes || []).map((p, i) => ({ ...p, position: i }));
      d.updated_at = now();
      save(all);
      return d.updated_at;
    },
    async create() {
      const all = load(), d = fresh();
      save([d, ...all]);
      return d;
    },
    async duplicate(id) {
      const all = load(), src = all.find((d) => d.id === id);
      const d = fresh({ ...copyOf(src), processes: src.processes.map(stripProcess) });
      save([d, ...all]);
      return d;
    },
    remove: async (id) => save(load().filter((d) => d.id !== id)),
    reset: () => localStorage.removeItem(KEY),
  };
}

// ── Supabase: RLS for the admin, security-definer RPCs for the token link ──
async function supabaseStore(cfg) {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const sb = createClient(cfg.supabase.url, cfg.supabase.anonKey);
  const ok = ({ data, error }) => {
    if (error) throw error;
    return data;
  };
  const store = {
    demo: false,
    session: async () => ok(await sb.auth.getSession()).session,
    signIn: async (email, password) => ok(await sb.auth.signInWithPassword({ email, password })),
    signOut: () => sb.auth.signOut(),
    list: async () =>
      ok(await sb.from('diagnostics').select('*, processes(*)').order('updated_at', { ascending: false })).map(byPosition),
    get: async (id) => byPosition(ok(await sb.from('diagnostics').select('*, processes(*)').eq('id', id).maybeSingle())),
    getByToken: async (t) => ok(await sb.rpc('diag_get', { p_token: t })),
    saveByToken: async (t, data) => ok(await sb.rpc('diag_save', { p_token: t, p: data })),
    create: async () =>
      ok(await sb.from('diagnostics').insert({ hourly_cost: cfg.defaultHourlyCost }).select().single()),
    async duplicate(id) {
      const src = await store.get(id);
      const copy = ok(await sb.from('diagnostics').insert(copyOf(src)).select().single());
      if (src.processes.length)
        ok(await sb.from('processes').insert(src.processes.map((p) => ({ ...stripProcess(p), diagnostic_id: copy.id }))));
      return copy;
    },
    remove: async (id) => ok(await sb.from('diagnostics').delete().eq('id', id)),
  };
  return store;
}
