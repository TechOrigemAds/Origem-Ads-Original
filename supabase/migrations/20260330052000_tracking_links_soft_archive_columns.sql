begin;

do $$
begin
  if to_regclass('public.tracking_links') is not null then
    alter table public.tracking_links
      add column if not exists archived_at timestamptz null,
      add column if not exists archived_reason text null,
      add column if not exists archived_by uuid null;
  end if;
end
$$;

commit;
