alter table public.conversation_events
  add column if not exists inference_method text,
  add column if not exists inference_confidence numeric;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'conversation_events_inference_confidence_range_check'
      and conrelid = 'public.conversation_events'::regclass
  ) then
    alter table public.conversation_events
      add constraint conversation_events_inference_confidence_range_check
      check (inference_confidence is null or (inference_confidence >= 0 and inference_confidence <= 1));
  end if;
end
$$;

alter table public.conversation_events
  drop constraint if exists conversation_events_event_type_check;

alter table public.conversation_events
  add constraint conversation_events_event_type_check
  check (
    event_type in (
      'contact',
      'quote_request',
      'quote_approved',
      'purchase',
      'quote_sent',
      'purchase_confirmed',
      'follow_up',
      'lost'
    )
  );
