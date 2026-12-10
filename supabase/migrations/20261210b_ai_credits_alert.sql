-- Claude API credits are topped up by hand (no auto-reload). ai_credits holds the Console balance each time funds
-- are added; ai_credits_estimate() takes off the costs logged in ai_usage.details.ai.est_usd since then, and counts
-- calls that failed for lack of credits (ai_usage.details.error = 'credits', written by ava and ai-generate).
-- ava_night gets one new branch 'aicredits' (admin): estimate below $3 or credit failures in 24h. Rest unchanged from 20261210a.
-- After adding funds: insert into ai_credits(balance_usd, note) values (<new Console balance>, 'top-up');
-- Pause with: update ava_rule_settings set enabled = false where kind = 'aicredits';

create table if not exists public.ai_credits (
  id bigint generated always as identity primary key,
  balance_usd numeric(10,2) not null,
  set_at timestamptz not null default now(),
  note text
);
alter table public.ai_credits enable row level security;
revoke all on public.ai_credits from anon, authenticated;
-- Console showed $9.97 on 10 Dec 2026 14:53 SAST (after $0.03 of test calls).
insert into public.ai_credits(balance_usd, set_at, note)
select 9.97, '2026-12-10 12:53:00+00', 'Console balance at switch to Claude' where not exists (select 1 from public.ai_credits);

create or replace function public.ai_credits_estimate()
returns table(balance_usd numeric, set_at timestamptz, spent_usd numeric, remaining_usd numeric, failures_24h int)
language sql stable security definer set search_path to 'public' as $$
  with c as (select balance_usd, set_at from ai_credits order by set_at desc, id desc limit 1)
  select c.balance_usd, c.set_at,
         round(coalesce((select sum((u.details->'ai'->>'est_usd')::numeric) from ai_usage u
                          where u.created_at > c.set_at and u.details->'ai'->>'est_usd' is not null), 0), 4),
         round(c.balance_usd - coalesce((select sum((u.details->'ai'->>'est_usd')::numeric) from ai_usage u
                          where u.created_at > c.set_at and u.details->'ai'->>'est_usd' is not null), 0), 2),
         (select count(*)::int from ai_usage u where u.details->>'error' = 'credits' and u.created_at > now() - interval '24 hours')
    from c
$$;
revoke all on function public.ai_credits_estimate() from public, anon, authenticated;

create or replace function public.ava_night()
returns integer language plpgsql security definer set search_path to 'public', 'cron' as $function$
declare d date := (now() at time zone 'Africa/Johannesburg')::date; c int;
begin
  delete from ava_prepared where day = d and done_at is null;
  insert into ava_prepared(tenant_id, day, owner_email, owner_role, kind, label, n, route, pb, ids)
  select tenant_id, d, lower(owner_email), case when owner_email is null then 'admin' end, 'closeout',
         count(*) || ' programme(s) end within 14 days: prepare close-out', count(*), 'pmtracker', 'closeout', jsonb_agg(id)
    from programmes where deleted_at is null and status = 'active' and end_date between d and d + 14 group by 1, 3, 4
  union all
  select tenant_id, d, lower(owner_email), case when owner_email is null then 'admin' end, 'reportdue',
         count(*) || ' report(s) due within 7 days', count(*), 'pmtracker', 'attention', jsonb_agg(id)
    from programmes where deleted_at is null and status = 'active' and report_due_date between d and d + 7 group by 1, 3, 4
  union all
  select tenant_id, d, lower(owner_email), case when owner_email is null then 'admin' end, 'gaps',
         count(*) || ' active programme(s) missing start, end or qualification', count(*), 'pmtracker', 'gaps', jsonb_agg(id)
    from programmes where deleted_at is null and status = 'active' and (start_date is null or end_date is null or coalesce(qualification_name, qualification_code, '') = '') group by 1, 3, 4
  union all
  select tenant_id, d, null, 'admin', 'noowner', count(*) || ' programme(s) have no owner', count(*), 'pmtracker', null, jsonb_agg(id)
    from programmes where deleted_at is null and owner_email is null group by 1
  union all
  -- changed: occupational only, not started yet
  select tenant_id, d, null, 'pi', 'pihand', count(*) || ' new programme(s) not handed over after 7 days', count(*), 'pi', 'pihand', jsonb_agg(id)
    from programmes where deleted_at is null and status = 'initiated' and handed_over_at is null and created_at < now() - interval '7 days'
     and coalesce(programme_type, '') <> 'legacy' and (start_date is null or start_date > d) group by 1
  union all
  select tenant_id, d, null, 'qa', 'modlink', count(*) || ' moderation item(s) not linked to a programme', count(*), 'modver', 'modprep', '[]'::jsonb
    from moderation_items where programme_id is null group by 1
  union all
  select tenant_id, d, null, 'qa', 'famreview', count(*) || ' FAM renewal upload(s) waiting for review', count(*), 'fam', 'renew', jsonb_agg(id)
    from fam_renewals where uploaded_at is not null and reviewed_at is null group by 1
  union all
  -- new: practitioner booked while their registration for that SETA has expired
  select r.tenant_id, d, null, 'qa', 'famexpired',
         count(distinct r.assessor_id) || ' FAM practitioner(s) booked with an expired SETA registration (' || count(distinct b.programme_id) || ' programme(s))',
         count(distinct r.assessor_id)::int, 'fam', null, jsonb_agg(distinct r.assessor_id)
    from fam_seta_registrations r join fam_bookings b on b.assessor_id::text = r.assessor_id::text and b.tenant_id = r.tenant_id
   where r.registration_expiry_date::date < d and coalesce(b.end_date, d) >= d
     and not exists (select 1 from fam_seta_registrations r2 where r2.assessor_id::text = r.assessor_id::text
                      and r2.seta_name is not distinct from r.seta_name and r2.registration_expiry_date::date >= d)
   group by r.tenant_id
  union all
  -- new: practitioner with a live booking whose SETA registration is still 'Pending Entry' (no number or expiry captured)
  select r.tenant_id, d, null, 'qa', 'fampending',
         count(distinct r.assessor_id) || ' FAM practitioner(s) booked with a SETA registration not captured yet (no number or expiry)',
         count(distinct r.assessor_id)::int, 'fam', null, jsonb_agg(distinct r.assessor_id)
    from fam_seta_registrations r
   where r.status ilike 'pending%' and r.registration_expiry_date is null
     and exists (select 1 from fam_bookings b where b.assessor_id::text = r.assessor_id::text and b.tenant_id = r.tenant_id
                  and coalesce(b.status, '') <> 'Cancelled' and coalesce(b.end_date, d) >= d)
   group by r.tenant_id
  union all
  -- new: Claude API credits (manual top-ups). Estimated balance below $3, or calls failing for lack of credits.
  select t.id::text, d, null, 'admin', 'aicredits',
         case when e.failures_24h > 0 then 'AI paused: Claude credits ran out (' || e.failures_24h || ' failed call(s) in 24h). Add funds in the Claude Console'
              else 'AI credits low: about $' || to_char(e.remaining_usd, 'FM990.00') || ' left. Add funds in the Claude Console' end,
         greatest(e.failures_24h, 1), 'synchealth', null, '[]'::jsonb
    from public.ai_credits_estimate() e, tenants t where e.remaining_usd < 3 or e.failures_24h > 0
  union all
  select tenant_id, d, null, 'admin', 'signoff', count(*) || ' sign-off(s) waiting 3+ days', count(*), 'signoff', 'soreview', jsonb_agg(id)
    from signoff_items where decided_at is null and coalesce(status, 'waiting') not in ('approved', 'rejected', 'signed', 'done') and created_at < now() - interval '3 days' group by 1
  union all
  select t.id::text, d, null, 'admin', 'health', f.n || ' background job failure(s) in the last 24h', f.n, 'synchealth', 'health', '[]'::jsonb
    from (select count(*)::int n from cron.job_run_details where status = 'failed' and start_time > now() - interval '24 hours') f, tenants t where f.n > 0
  union all
  select tenant_id, d, null, 'admin', 'intake', count(*) || ' programme(s) start within 30 days with learner places unfilled', count(*), 'intake', null, jsonb_agg(id)
    from programmes p where deleted_at is null and coalesce(status, '') <> 'closed' and start_date between d and d + 30 and coalesce(group_size, 0) > 0
     and not (coalesce(p.fields->>'employment', '') ~* 'empl|emply' and coalesce(p.fields->>'employment', '') !~* 'unemp|un\s*/')
     and not (coalesce(p.fields->>'learnersEnrolled', '') ~* '^\s*done\s*$' and not exists (select 1 from enrolments e2 where e2.programme_id = p.id))
     and group_size > (select count(*) from enrolments e where e.programme_id = p.id and coalesce(e.status, 'active') = 'active')
                    + (select count(*) from intake_placements i where i.programme_id = p.id and i.status = 'placed')
    group by tenant_id;
  insert into ava_prepared(tenant_id, day, owner_email, owner_role, kind, label, n, route, pb, ids)
  select tenant_id, d, owner_email, null, 'flowdue', count(*) || ' Flow item(s) due or overdue', count(*), 'flow', 'flowlate', jsonb_agg(id)
    from flow_items where status <> 'done' and due <= d group by tenant_id, owner_email;
  insert into ava_prepared(tenant_id, day, owner_email, owner_role, kind, label, n, route, pb, ids)
  select tenant_id, d, null, 'admin', 'flowstuck', count(*) || ' Flow item(s) stuck across the team (overdue or no change in 5+ days)', count(*), 'flow', 'flowstuck', jsonb_agg(id)
    from flow_items where status <> 'done' and (due < d or updated_at < now() - interval '5 days') group by tenant_id;
  insert into ava_prepared(tenant_id, day, owner_email, owner_role, kind, label, n, route, pb, ids)
  select r.tenant_id, d, lower(u.email), null, 'intakereq', count(*) || ' intake request(s) from hand-over with nobody reserved yet', count(*), 'intake', null, jsonb_agg(r.programme_id)
    from intake_requests r cross join auth.users u
   where (u.raw_app_meta_data->'role')::text ~ 'recruitment'
     and not exists (select 1 from intake_placements i where i.programme_id = r.programme_id)
     and not exists (select 1 from enrolments e where e.programme_id = r.programme_id)
   group by r.tenant_id, u.email;
  perform public.ava_night_handoffs(d);
  -- paused rules (ava_rule_settings.enabled = false) are removed before anyone sees them
  delete from ava_prepared a where a.day = d and a.done_at is null and exists (select 1 from ava_rule_settings s
    where s.tenant_id = a.tenant_id and s.kind = a.kind and not s.enabled);
  delete from ava_prepared a where a.day = d and a.done_at is null and exists (select 1 from ava_prepared b where b.day = d and b.done_at is not null
    and b.tenant_id = a.tenant_id and b.kind = a.kind and b.owner_email is not distinct from a.owner_email and b.owner_role is not distinct from a.owner_role);
  select count(*) into c from ava_prepared where day = d and done_at is null;
  delete from ava_prepared where day < d - 14;
  return c;
end $function$;
revoke all on function public.ava_night() from public, anon, authenticated;
