-- Queue only future settlements; existing results must not send historical alerts.
create table public.wager_notifications (
  wager_id uuid primary key references public.point_wagers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  match_key text not null,
  match_number integer not null,
  regional_code text not null,
  outcome text not null check (outcome in ('won', 'lost')),
  wager_amount integer not null,
  payout integer not null,
  next_attempt_at timestamptz not null default now(),
  claim_id uuid,
  ticket_id text,
  push_token text,
  accepted_at timestamptz,
  completed_at timestamptz,
  last_error text
);
alter table public.wager_notifications enable row level security;
revoke all on public.wager_notifications from public, anon, authenticated;
grant all on public.wager_notifications to service_role;
create index wager_notifications_pending on public.wager_notifications(next_attempt_at)
  where completed_at is null;

create function public.queue_wager_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'pending' and new.status in ('won', 'lost') then
    insert into public.wager_notifications
      (wager_id, user_id, match_key, match_number, regional_code, outcome, wager_amount, payout)
    values (new.id, new.user_id, new.match_key, new.match_number, new.regional_code,
      new.status, new.wager_amount,
      case when new.status = 'won' then round(new.wager_amount * new.multiplier)::integer else 0 end)
    on conflict (wager_id) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.queue_wager_notification() from public, anon, authenticated;
create trigger wager_result_notification after update of status on public.point_wagers
  for each row execute function public.queue_wager_notification();

-- Lease jobs atomically so overlapping scheduled invocations cannot send the same job.
create function public.claim_wager_notifications() returns setof public.wager_notifications
language sql security definer set search_path = '' as $$
  update public.wager_notifications n
  set claim_id = gen_random_uuid(), next_attempt_at = now() + interval '5 minutes'
  where n.wager_id in (
    select wager_id from public.wager_notifications
    where completed_at is null and next_attempt_at <= now()
    order by next_attempt_at limit 20 for update skip locked
  ) returning n.*;
$$;
revoke execute on function public.claim_wager_notifications() from public, anon, authenticated;
grant execute on function public.claim_wager_notifications() to service_role;
