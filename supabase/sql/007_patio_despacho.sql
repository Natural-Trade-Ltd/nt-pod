-- NT Carrier Portal · DESPACHO A PATIO (contenedores puerto → patio de desconsolidación) · 11-dic-2026 (Jorge, con el proceso de Eduardo)
-- Un despacho = todos los contenedores de una ICPO que salen del puerto al mismo patio. Una liga / QR por despacho en el correo al patio:
-- el patio confirma la LLEGADA y la DESCARGA (desconsolidación) por contenedor, con fotos. Eduardo también lo puede marcar en el Portal Central.
-- Tablas aparte de las del furgón (patio_furgon / patio_evento) y de las del chofer (pod_*). Privadas: solo la función patio-api las usa.

create table if not exists public.patio_desp (
  token        text primary key,
  grupo        text not null unique,             -- custrecord_ntc_grupo de los traslados en NetSuite («DESP GF-48264-1»)
  icpo_id      integer not null,
  icpo         text,
  patio        text,
  puerto       text,
  ult_libre    date,                             -- último día libre del contenedor (naviera): devolver el vacío antes
  ficha        jsonb not null default '{}'::jsonb, -- lo que ve el patio (sin precios): productos, ventas, instrucciones
  contenedores jsonb not null default '[]'::jsonb, -- [{num, llegada, descarga}] (ISO) · vista inmediata
  cerrado      boolean not null default false,
  updated_at   timestamptz not null default now()
);

create table if not exists public.patio_desp_evento (
  id           bigint generated always as identity primary key,
  token        text not null references public.patio_desp(token),
  accion       text not null check (accion in ('llegada', 'descarga', 'fotos')),
  fecha        timestamptz,
  contenedores text[] not null default '{}',
  nombre       text,
  nota         text,
  hora_cel     text,
  fotos        text[] not null default '{}',
  created_at   timestamptz not null default now(),
  procesado_at timestamptz,
  intentos     integer not null default 0,
  error        text
);
create index if not exists patio_desp_evento_pend on public.patio_desp_evento (procesado_at) where procesado_at is null;

alter table public.patio_desp enable row level security;
alter table public.patio_desp_evento enable row level security;
revoke all on public.patio_desp from anon, authenticated;
revoke all on public.patio_desp_evento from anon, authenticated;
-- las fotos van al mismo bucket privado «patio» (carpeta d/<grupo>/)
