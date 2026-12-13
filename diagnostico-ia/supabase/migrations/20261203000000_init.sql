-- Diagnóstico IA: tenants, diagnostics, processes, RLS, share-token RPCs, RGPD helpers.

-- ── Tenancy ────────────────────────────────────────────────────────────────
create table public.tenants (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique,
  name       text not null,
  created_at timestamptz not null default now()
);

create table public.tenant_members (
  tenant_id uuid not null references public.tenants on delete cascade,
  user_id   uuid not null references auth.users on delete cascade,
  primary key (tenant_id, user_id)
);

-- security definer so policies can call it without recursing into tenant_members' own RLS
create function public.is_member(t uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tenant_members m where m.tenant_id = t and m.user_id = auth.uid())
$$;

-- ponytail: a user in several tenants always creates diagnostics in the first one.
create function public.my_tenant() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.tenant_id from public.tenant_members m where m.user_id = auth.uid() order by m.tenant_id limit 1
$$;

-- ── Data ───────────────────────────────────────────────────────────────────
create table public.diagnostics (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null default public.my_tenant() references public.tenants on delete cascade,
  share_token    uuid not null unique default gen_random_uuid(),
  business_name  text not null default '',
  sector         text check (sector in ('barbearia','clinica','restaurante','contabilidade','loja','outro')),
  employees      int check (employees >= 0),
  opening_hours  text,
  software       text[] not null default '{}',
  software_other text,
  -- personal data (business owner / contact person)
  contact_name   text,
  contact_phone  text,
  contact_email  text,
  consent_at     timestamptz,          -- RGPD: when contact consent was given (null = no consent)
  consent_source text,                 -- 'visita' (filled with consultant) | 'formulario' (sent link)
  hourly_cost    numeric(7,2) check (hourly_cost >= 0),
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index diagnostics_tenant_updated on public.diagnostics (tenant_id, updated_at desc);
create index diagnostics_email on public.diagnostics (lower(contact_email));

create table public.processes (
  id             uuid primary key default gen_random_uuid(),
  diagnostic_id  uuid not null references public.diagnostics on delete cascade,
  position       int not null default 0,
  name           text not null default '',
  who            text,                 -- may hold a staff member's name → personal data
  times_per_week numeric check (times_per_week >= 0),
  minutes_each   numeric check (minutes_each >= 0),
  channel        text check (channel in ('whatsapp','email','telefone','papel','software')),
  pain           smallint check (pain between 1 and 5),
  error_freq     smallint check (error_freq between 0 and 3),  -- 0 nunca · 1 raramente · 2 às vezes · 3 frequentemente
  note           text,
  product        text check (product in ('whatsapp','crm','admin','equipa'))  -- null = automatic match
);
create index processes_diag on public.processes (diagnostic_id, position);

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger diagnostics_touch before update on public.diagnostics
  for each row execute function public.touch_updated_at();

-- ── Row Level Security ─────────────────────────────────────────────────────
alter table public.tenants        enable row level security;
alter table public.tenant_members enable row level security;
alter table public.diagnostics    enable row level security;
alter table public.processes      enable row level security;

create policy tenants_read on public.tenants for select to authenticated using (public.is_member(id));
create policy members_read on public.tenant_members for select to authenticated using (user_id = auth.uid());
-- memberships are managed with the service role / SQL editor only (see README).

create policy diagnostics_all on public.diagnostics for all to authenticated
  using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));

create policy processes_all on public.processes for all to authenticated
  using (exists (select 1 from public.diagnostics d where d.id = diagnostic_id and public.is_member(d.tenant_id)))
  with check (exists (select 1 from public.diagnostics d where d.id = diagnostic_id and public.is_member(d.tenant_id)));

-- ── Share-token RPCs (the form link; no login) ─────────────────────────────
-- These bypass RLS on purpose. They touch only the row whose share_token matches,
-- and never return tenant_id or the internal id.
-- ponytail: tokens don't expire; deleting the diagnostic (or rotating share_token) kills the link.

create function public.diag_get(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select (to_jsonb(d) - 'tenant_id' - 'id') || jsonb_build_object('processes', coalesce(
           (select jsonb_agg(to_jsonb(p) - 'id' - 'diagnostic_id' order by p.position)
              from public.processes p where p.diagnostic_id = d.id), '[]'::jsonb))
    from public.diagnostics d
   where d.share_token = p_token
$$;

create function public.diag_save(p_token uuid, p jsonb) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_id      uuid;
  v_consent boolean := coalesce((p->>'consent')::boolean, false);
begin
  update public.diagnostics d set
    business_name  = left(coalesce(p->>'business_name', ''), 200),
    sector         = nullif(p->>'sector', ''),
    employees      = nullif(p->>'employees', '')::int,
    opening_hours  = left(p->>'opening_hours', 200),
    software       = case when jsonb_typeof(p->'software') = 'array'
                          then array(select left(s, 60) from jsonb_array_elements_text(p->'software') s limit 20)
                          else '{}' end,
    software_other = left(p->>'software_other', 200),
    contact_name   = left(p->>'contact_name', 120),
    contact_phone  = left(p->>'contact_phone', 40),
    contact_email  = left(p->>'contact_email', 200),
    -- keep the first consent timestamp/source; unticking withdraws it.
    -- ponytail: no consent history table — withdrawal just clears the fields.
    consent_at     = case when v_consent then coalesce(d.consent_at, now()) end,
    consent_source = case when v_consent then coalesce(d.consent_source, left(p->>'consent_source', 40)) end,
    hourly_cost    = coalesce(nullif(p->>'hourly_cost', '')::numeric, d.hourly_cost),
    notes          = left(p->>'notes', 4000)
  where d.share_token = p_token
  returning d.id into v_id;

  if v_id is null then
    raise exception 'diagnóstico não encontrado' using errcode = 'P0002';
  end if;

  -- whole-list replace: the form always sends every process (last write wins).
  delete from public.processes where diagnostic_id = v_id;
  insert into public.processes
    (diagnostic_id, position, name, who, times_per_week, minutes_each, channel, pain, error_freq, note, product)
  select v_id, (t.ord - 1)::int,
         left(coalesce(t.x->>'name', ''), 200),
         left(t.x->>'who', 120),
         nullif(t.x->>'times_per_week', '')::numeric,
         nullif(t.x->>'minutes_each', '')::numeric,
         nullif(t.x->>'channel', ''),
         nullif(t.x->>'pain', '')::smallint,
         nullif(t.x->>'error_freq', '')::smallint,
         left(t.x->>'note', 2000),
         nullif(t.x->>'product', '')
    from jsonb_array_elements(case when jsonb_typeof(p->'processes') = 'array' then p->'processes' else '[]' end)
         with ordinality as t(x, ord)
   where t.ord <= 50;

  return (select updated_at from public.diagnostics where id = v_id);
end $$;

-- ── RGPD: export / delete one person's data (members only, own tenant via RLS) ──
create function public.rgpd_export(p_email text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(d) || jsonb_build_object('processes', coalesce(
           (select jsonb_agg(to_jsonb(p) order by p.position) from public.processes p where p.diagnostic_id = d.id),
           '[]'::jsonb))), '[]'::jsonb)
    from public.diagnostics d
   where lower(d.contact_email) = lower(p_email)
$$;

create function public.rgpd_delete(p_email text) returns int
language sql security invoker set search_path = '' as $$
  with gone as (delete from public.diagnostics d where lower(d.contact_email) = lower(p_email) returning 1)
  select count(*)::int from gone
$$;

-- ── Grants ─────────────────────────────────────────────────────────────────
revoke execute on all functions in schema public from public, anon;
grant execute on function public.diag_get(uuid), public.diag_save(uuid, jsonb) to anon, authenticated;
grant execute on function public.is_member(uuid), public.my_tenant(),
                          public.rgpd_export(text), public.rgpd_delete(text) to authenticated;
