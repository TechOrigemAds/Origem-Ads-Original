begin;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'norm'
      and table_name = 'conversation_state'
      and column_name = 'conversation_id'
      and udt_name <> 'text'
  ) then
    alter table norm.conversation_state
      alter column conversation_id type text
      using conversation_id::text;
  end if;
end
$$;

commit;
