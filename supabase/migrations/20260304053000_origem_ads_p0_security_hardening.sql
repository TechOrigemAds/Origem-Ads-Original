begin;

-- Defense-in-depth: remove any direct client access to raw tracking sessions.
revoke all on table public.tracking_sessions from public;
revoke all on table public.tracking_sessions from anon;
revoke all on table public.tracking_sessions from authenticated;

-- Keep server-side access through service role only.
grant select, insert, update, delete on table public.tracking_sessions to service_role;

-- Remove potential legacy permissive policies (if any).
drop policy if exists tracking_sessions_public_insert on public.tracking_sessions;
drop policy if exists tracking_sessions_anon_insert on public.tracking_sessions;
drop policy if exists tracking_sessions_public_select on public.tracking_sessions;

commit;
