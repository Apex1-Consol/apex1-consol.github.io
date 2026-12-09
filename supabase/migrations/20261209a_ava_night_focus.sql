-- Ava night shift: focus alerts on the modules in use (Programme Initiation, Report Generator, FAM Registry).
-- Built from the LIVE ava_night() of 9 Dec 2026 (newer than 20261117f: it has the intake and Flow rules).
--
-- 1. pihand: only occupational programmes that have not started yet. Legacy (SETA) programmes never go through
--    hand-over, and programmes already running are a status problem for the PM, not a hand-over task for PI.
--    Live data 9 Dec: 152 matched before, 7 after (96 were legacy, 49 already started). Started programmes still
--    marked 'initiated' are already listed for each PM on My work (stale programmes), so no extra alert here.
-- 2. famexpired (new, QA/OHS): FAM practitioner booked on a running or upcoming booking with no current
--    registration for that SETA. Live data 9 Dec: 4 practitioners, 32 bookings, 23 programmes.
-- 3. ava_rule_settings: admins can pause a rule without a code change. Paused now (modules not in use yet):
--    modlink, flowdue, flowstuck, signoff, intake, intakereq. Re-enable with:
--      update ava_rule_settings set enabled = true where kind = '<kind>';
-- No AI. No change to the front end: ava-night.js shows any kind by its label, route and playbook.

create table if not exists public.ava_rule_settings (
  tenant_id  text not null,
  kind       text not null,
  enabled    boolean not null default true,
  note       text,
  updated_at timestamptz not null default now(),
  updated_by text,
  primary key (tenant_id, kind)
);
alter table public.ava_rule_settings enable row level security;
revoke all on public.ava_rule_settings from anon;
drop policy if exists ava_rule_settings_read on public.ava_rule_settings;
create policy ava_rule_settings_read on public.ava_rule_settings for select to authenticated
  using (tenant_id = auth_tenant_id());
drop policy if exists ava_rule_settings_admin on public.ava_rule_settings;
create policy ava_rule_settings_admin on public.ava_rule_settings for all to authenticated
  using (tenant_id = auth_tenant_id() and auth_is_admin())
  with check (tenant_id = auth_tenant_id() and auth_is_admin());

insert into public.ava_rule_settings (tenant_id, kind, enabled, note, updated_by)
select t.id::text, k.kind, false, 'Paused 2026-12-09: module not in use yet', 'migration 20261209a'
  from public.tenants t
 cross join (values ('modlink'), ('flowdue'), ('flowstuck'), ('signoff'), ('intake'), ('intakereq')) k(kind)
on conflict (tenant_id, kind) do nothing;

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
