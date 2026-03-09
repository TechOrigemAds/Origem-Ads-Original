-- Allow pending identity rows when no deterministic click match exists.
alter table if exists public.identity_map
  alter column click_id drop not null;
