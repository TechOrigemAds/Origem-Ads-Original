begin;

create extension if not exists pgcrypto;

create schema if not exists raw;
create schema if not exists norm;
create schema if not exists feat;
create schema if not exists serve;
create schema if not exists audit;
create schema if not exists raw_archive;
create schema if not exists norm_archive;
create schema if not exists feat_archive;

create or replace function serve.window_to_interval(p_window text)
returns interval
language plpgsql
immutable
as $$
declare
  v_input text := lower(coalesce(btrim(p_window), '24h'));
  v_amount int;
  v_unit text;
begin
  if v_input ~ '^[0-9]+[mhdw]$' then
    v_amount := substring(v_input from '^[0-9]+')::int;
    v_unit := substring(v_input from '[mhdw]$');
    if v_unit = 'm' then
      return make_interval(mins => v_amount);
    elsif v_unit = 'h' then
      return make_interval(hours => v_amount);
    elsif v_unit = 'd' then
      return make_interval(days => v_amount);
    else
      return make_interval(days => (v_amount * 7));
    end if;
  end if;
  return interval '24 hours';
end;
$$;

create or replace function raw.compute_event_id(
  p_tenant_id uuid,
  p_source text,
  p_source_event_id text,
  p_event_type text,
  p_created_at timestamptz,
  p_payload jsonb
)
returns text
language sql
immutable
as $$
  select encode(
    extensions.digest(
      coalesce(p_tenant_id::text, '') || '|' ||
      coalesce(lower(p_source), '') || '|' ||
      coalesce(p_source_event_id, '') || '|' ||
      coalesce(lower(p_event_type), '') || '|' ||
      coalesce(to_char(date_trunc('second', p_created_at at time zone 'utc'), 'YYYY-MM-DD"T"HH24:MI:SS'), '') || '|' ||
      coalesce(encode(extensions.digest(coalesce((p_payload)::text, '{}'), 'sha256'), 'hex'), ''),
      'sha256'
    ),
    'hex'
  );
$$;

create or replace function serve.compute_decision_id(
  p_tenant_id uuid,
  p_entity_type text,
  p_entity_id text,
  p_decision_type text,
  p_window text,
  p_window_start timestamptz,
  p_window_end timestamptz
)
returns text
language sql
immutable
as $$
  select encode(
    extensions.digest(
      coalesce(p_tenant_id::text, '') || '|' ||
      coalesce(lower(p_entity_type), '') || '|' ||
      coalesce(p_entity_id, '') || '|' ||
      coalesce(lower(p_decision_type), '') || '|' ||
      coalesce(lower(p_window), '') || '|' ||
      coalesce(to_char(date_trunc('second', p_window_start at time zone 'utc'), 'YYYY-MM-DD"T"HH24:MI:SS'), '') || '|' ||
      coalesce(to_char(date_trunc('second', p_window_end at time zone 'utc'), 'YYYY-MM-DD"T"HH24:MI:SS'), ''),
      'sha256'
    ),
    'hex'
  );
$$;

commit;
