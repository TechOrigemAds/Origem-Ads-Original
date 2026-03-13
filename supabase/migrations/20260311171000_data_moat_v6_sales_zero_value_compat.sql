begin;

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'sales_revenue_check'
      and conrelid = 'public.sales'::regclass
  ) then
    alter table public.sales drop constraint sales_revenue_check;
  end if;

  alter table public.sales
    add constraint sales_revenue_check
    check (revenue >= 0);
end
$$;

commit;
