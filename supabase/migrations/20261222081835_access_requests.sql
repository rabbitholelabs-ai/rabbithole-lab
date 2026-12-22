-- The lab access list: the emails people leave on /sign-in ("Join the lab"). Read it in the dashboard's table editor.
-- The website can only add to it, through request_lab_access(): it cannot read the list, and the function's answer is
-- the same for a new address and one already there, so nobody can find out who has asked.
create table public.access_requests (
  email text primary key,
  requested_at timestamptz not null default now()
);
create index access_requests_requested_at on public.access_requests (requested_at desc);
alter table public.access_requests enable row level security;
revoke all on public.access_requests from public, anon, authenticated;
grant select, insert, update, delete on public.access_requests to service_role;

create function public.request_lab_access(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare address text := lower(btrim(coalesce(p_email, '')));
begin
  if length(address) > 254 or address !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'INVALID_EMAIL' using errcode = '22023';
  end if;
  -- A script cannot fill the table: 1,000 new entries a day. Checked before the address is looked up, for the reason above.
  if (select count(*) from public.access_requests where requested_at > now() - interval '1 day') >= 1000 then
    raise exception 'ACCESS_LIST_BUSY';
  end if;
  insert into public.access_requests (email) values (address) on conflict (email) do nothing;
end $$;

revoke all on function public.request_lab_access(text) from public;
grant execute on function public.request_lab_access(text) to anon, authenticated, service_role;
