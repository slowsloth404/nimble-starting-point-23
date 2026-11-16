-- =====================================================================
-- EcoMap core schema (Part 1)
-- All permission rules live here as Row Level Security + triggers,
-- so they hold even if someone bypasses the app's buttons.
-- =====================================================================

-- ---------- Enums ----------
create type public.app_role as enum ('citizen', 'official', 'admin');
create type public.report_category as enum (
  'plastic', 'organic', 'e_waste', 'construction', 'water_body',
  'burning', 'medical_hazardous', 'stagnant_water'
);
create type public.report_status as enum (
  'reported', 'sent', 'acknowledged', 'in_progress', 'cleaned', 'verified'
);
create type public.report_priority as enum ('normal', 'urgent');
create type public.verification_kind as enum ('reporter', 'volunteer');

-- ---------- Helper: distance in metres between two GPS points (haversine) ----------
create or replace function public.distance_m(lat1 float8, lng1 float8, lat2 float8, lng2 float8)
returns float8 language sql immutable set search_path = public as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ))
$$;

-- ---------- Profiles (public info only: username + points) ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  points integer not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.profiles to anon, authenticated;
grant update (username) on public.profiles to authenticated; -- users can only change their username, never points
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Profiles are readable by everyone" on public.profiles for select to anon, authenticated using (true);
create policy "Users update their own username" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- ---------- Roles (separate table; only admins can change) ----------
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- "Staff" = officials and admins (they can manage reports)
create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('official', 'admin'))
$$;

create policy "Users see own roles, admins see all" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Only admins add roles" on public.user_roles for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));
create policy "Only admins remove roles (not their own admin)" on public.user_roles for delete to authenticated
  using (public.has_role(auth.uid(), 'admin') and not (user_id = auth.uid() and role = 'admin'));

-- ---------- Official email allow-list ----------
create table public.official_emails (
  email text primary key,
  role public.app_role not null default 'official' check (role in ('official', 'admin')),
  added_at timestamptz not null default now()
);
grant select, insert, delete on public.official_emails to authenticated;
grant all on public.official_emails to service_role;
alter table public.official_emails enable row level security;
create policy "Admins read allow-list" on public.official_emails for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admins add to allow-list" on public.official_emails for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins remove from allow-list" on public.official_emails for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

-- Grants an allow-listed role, but ONLY once the email is verified.
create or replace function public.sync_allowlisted_role(p_user uuid, p_email text, p_confirmed timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare r public.app_role;
begin
  if p_confirmed is null then return; end if;
  select role into r from public.official_emails where lower(email) = lower(p_email);
  if r is null then return; end if;
  insert into public.user_roles (user_id, role) values (p_user, r) on conflict do nothing;
end $$;

-- ---------- New-user trigger: profile + citizen role ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare base text; final_name text;
begin
  base := regexp_replace(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)), '[^A-Za-z0-9_]', '', 'g');
  if length(base) < 3 then base := 'eco_' || base; end if;
  base := left(base, 19);
  final_name := base;
  while exists (select 1 from public.profiles where lower(username) = lower(final_name)) loop
    final_name := base || floor(random() * 9000 + 1000)::int;
  end loop;
  insert into public.profiles (id, username) values (new.id, final_name);
  insert into public.user_roles (user_id, role) values (new.id, 'citizen');
  perform public.sync_allowlisted_role(new.id, new.email, new.email_confirmed_at);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_confirmed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.sync_allowlisted_role(new.id, new.email, new.email_confirmed_at);
  return new;
end $$;

create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row when (new.email_confirmed_at is not null) execute function public.handle_user_confirmed();

-- When an admin adds an email, an already-verified user gets the role immediately.
create or replace function public.handle_allowlist_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare u record;
begin
  for u in select id, email, email_confirmed_at from auth.users where lower(email) = lower(new.email) loop
    perform public.sync_allowlisted_role(u.id, u.email, u.email_confirmed_at);
  end loop;
  return new;
end $$;
create trigger on_allowlist_insert after insert on public.official_emails
  for each row execute function public.handle_allowlist_insert();

-- ---------- Wards (municipality areas) ----------
create table public.wards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  center_lat float8 not null,
  center_lng float8 not null,
  radius_m integer not null,
  municipality_email text not null
);
grant select on public.wards to anon, authenticated;
grant all on public.wards to service_role;
alter table public.wards enable row level security;
create policy "Wards are public" on public.wards for select to anon, authenticated using (true);

-- ---------- Reports ----------
create sequence public.report_ticket_seq start 1001;
grant usage on sequence public.report_ticket_seq to authenticated;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  ticket_id text not null unique default ('ECO-' || nextval('public.report_ticket_seq')::text),
  user_id uuid not null references public.profiles(id) on delete cascade,
  ward_id uuid references public.wards(id),
  photo_url text not null,
  lat float8 not null check (lat between -90 and 90),
  lng float8 not null check (lng between -180 and 180),
  category public.report_category not null,
  ai_category text,
  ai_confidence numeric,
  priority public.report_priority not null default 'normal',
  status public.report_status not null default 'reported',
  note text check (char_length(note) <= 500),
  last_action_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  cleaned_at timestamptz,
  created_at timestamptz not null default now()
);
create index reports_user_created_idx on public.reports (user_id, created_at desc);
create index reports_status_idx on public.reports (status);
grant select on public.reports to anon, authenticated;
grant insert, update, delete on public.reports to authenticated;
grant all on public.reports to service_role;
alter table public.reports enable row level security;
create policy "Reports are public" on public.reports for select to anon, authenticated using (true);
create policy "Citizens create their own reports" on public.reports for insert to authenticated with check (user_id = auth.uid());
create policy "Only staff update reports" on public.reports for update to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create policy "Only admins delete reports" on public.reports for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

-- ---------- Status history ----------
create table public.status_history (
  id bigserial primary key,
  report_id uuid not null references public.reports(id) on delete cascade,
  status public.report_status not null,
  changed_by uuid references public.profiles(id) on delete set null,
  changed_by_role text not null default 'system', -- 'system' | 'citizen' | 'official'
  changed_at timestamptz not null default now()
);
create index status_history_report_idx on public.status_history (report_id, id);
grant select on public.status_history to anon, authenticated;
grant all on public.status_history to service_role;
alter table public.status_history enable row level security;
create policy "History is public" on public.status_history for select to anon, authenticated using (true);
-- No insert/update policies: only triggers write history.

-- ---------- In-app notifications ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null,
  report_id uuid references public.reports(id) on delete cascade,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
grant select on public.notifications to authenticated;
grant update (read) on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Users read own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "Users mark own notifications read" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Municipality notification log (simulated email) ----------
create table public.municipality_notifications (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  ward_id uuid references public.wards(id),
  to_email text not null,
  subject text not null,
  body text not null,
  simulated boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.municipality_notifications to authenticated;
grant all on public.municipality_notifications to service_role;
alter table public.municipality_notifications enable row level security;
create policy "Signed-in users can see the municipality log" on public.municipality_notifications for select to authenticated using (true);

-- ---------- Points ledger, badges ----------
create table public.points_events (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  points integer not null,
  reason text not null,
  report_id uuid references public.reports(id) on delete set null,
  created_at timestamptz not null default now()
);
create index points_events_user_idx on public.points_events (user_id, created_at desc);
grant select on public.points_events to authenticated;
grant all on public.points_events to service_role;
alter table public.points_events enable row level security;
create policy "Users read own points history" on public.points_events for select to authenticated using (user_id = auth.uid());

create table public.badges (
  code text primary key,
  name text not null,
  description text not null,
  icon text not null
);
grant select on public.badges to anon, authenticated;
grant all on public.badges to service_role;
alter table public.badges enable row level security;
create policy "Badges are public" on public.badges for select to anon, authenticated using (true);

create table public.user_badges (
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_code text not null references public.badges(code),
  awarded_at timestamptz not null default now(),
  primary key (user_id, badge_code)
);
grant select on public.user_badges to anon, authenticated;
grant all on public.user_badges to service_role;
alter table public.user_badges enable row level security;
create policy "Earned badges are public" on public.user_badges for select to anon, authenticated using (true);

insert into public.badges (code, name, description, icon) values
  ('first_report', 'First Report', 'Submitted your first report', 'flag'),
  ('five_reports', '5 Reports', 'Submitted 5 reports', 'flame'),
  ('first_cleanup', 'First Cleanup', 'Verified or did your first cleanup', 'sparkles'),
  ('five_cleanups', '5 Cleanups', 'Verified or did 5 cleanups', 'trophy'),
  ('event_joiner', 'Event Joiner', 'Joined a cleanup event', 'users');

-- ---------- Verifications (after-photos) ----------
create table public.verifications (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind public.verification_kind not null,
  after_photo_url text not null,
  lat float8 not null,
  lng float8 not null,
  distance_m float8,
  points_awarded integer not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.verifications to anon, authenticated;
grant insert on public.verifications to authenticated;
grant all on public.verifications to service_role;
alter table public.verifications enable row level security;
create policy "Verifications are public" on public.verifications for select to anon, authenticated using (true);
create policy "Users submit their own verifications" on public.verifications for insert to authenticated with check (user_id = auth.uid());

-- =====================================================================
-- Business logic (internal functions, NOT callable by app users)
-- =====================================================================

create or replace function public.status_label(s public.report_status)
returns text language sql immutable set search_path = public as $$
  select case s
    when 'reported' then 'Reported' when 'sent' then 'Sent to municipality'
    when 'acknowledged' then 'Acknowledged' when 'in_progress' then 'In progress'
    when 'cleaned' then 'Cleaned' when 'verified' then 'Verified by citizen' end
$$;

create or replace function public.check_badges(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare n_reports int; n_cleanups int;
begin
  select count(*) into n_reports from public.reports where user_id = p_user;
  select count(*) into n_cleanups from public.verifications where user_id = p_user;
  with ins as (
    insert into public.user_badges (user_id, badge_code)
    select p_user, code from public.badges
    where (code = 'first_report' and n_reports >= 1) or (code = 'five_reports' and n_reports >= 5)
       or (code = 'first_cleanup' and n_cleanups >= 1) or (code = 'five_cleanups' and n_cleanups >= 5)
    on conflict do nothing returning badge_code
  )
  insert into public.notifications (user_id, message)
  select p_user, 'New badge unlocked: ' || b.name || ' 🏅' from ins join public.badges b on b.code = ins.badge_code;
end $$;

create or replace function public.award_points(p_user uuid, p_points int, p_reason text, p_report uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.points_events (user_id, points, reason, report_id) values (p_user, p_points, p_reason, p_report);
  update public.profiles set points = points + p_points where id = p_user;
end $$;

-- BEFORE INSERT on reports: anti-cheat limit, ward routing, priority, safe defaults
create or replace function public.reports_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare today_count int;
begin
  -- Client inserts (auth.uid() set): server decides these fields, not the browser.
  if auth.uid() is not null then
    select count(*) into today_count from public.reports
      where user_id = new.user_id
        and created_at >= (date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata');
    if today_count >= 10 then
      raise exception 'Daily limit reached: you can submit at most 10 reports per day.';
    end if;
    new.status := 'sent';           -- auto-sent to the municipality
    new.created_at := now();
    new.last_action_at := now();
    new.acknowledged_at := null;
    new.cleaned_at := null;
  end if;

  -- Assign the nearest ward
  select id into new.ward_id from public.wards
    order by public.distance_m(new.lat, new.lng, center_lat, center_lng) limit 1;

  -- Hazard priority
  new.priority := case when new.category in ('medical_hazardous', 'burning') then 'urgent' else 'normal' end;
  return new;
end $$;
create trigger reports_before_insert before insert on public.reports
  for each row execute function public.reports_before_insert();

-- AFTER INSERT on reports: history, municipality notification, citizen notification, points
create or replace function public.reports_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare w record;
begin
  select * into w from public.wards where id = new.ward_id;

  insert into public.status_history (report_id, status, changed_by, changed_by_role, changed_at)
    values (new.id, 'reported', new.user_id, 'citizen', new.created_at),
           (new.id, 'sent', null, 'system', new.created_at);

  if w.id is not null then
    insert into public.municipality_notifications (report_id, ward_id, to_email, subject, body, simulated, created_at)
    values (new.id, w.id, w.municipality_email,
      case when new.priority = 'urgent' then '[URGENT] ' else '' end || 'New EcoMap report ' || new.ticket_id,
      'Category: ' || replace(new.category::text, '_', ' ') || E'\nLocation: ' || round(new.lat::numeric, 5) || ', ' || round(new.lng::numeric, 5)
        || E'\nPhoto: ' || new.photo_url || E'\nNote: ' || coalesce(new.note, '-'),
      true, new.created_at);
  end if;

  insert into public.notifications (user_id, message, report_id, created_at) values (new.user_id,
    'Report ' || new.ticket_id || ' was sent to ' || coalesce(w.name, 'the municipality') || ' (simulated notification). +5 points!',
    new.id, new.created_at);

  perform public.award_points(new.user_id, 5, 'Submitted report ' || new.ticket_id, new.id);
  perform public.check_badges(new.user_id);
  return new;
end $$;
create trigger reports_after_insert after insert on public.reports
  for each row execute function public.reports_after_insert();

-- BEFORE UPDATE on reports: who may change what
create or replace function public.reports_before_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare via_verification boolean := coalesce(current_setting('ecomap.via_verification', true), '') = 'on';
begin
  if auth.uid() is not null then
    -- Fields that never change after creation
    new.user_id := old.user_id; new.ticket_id := old.ticket_id; new.photo_url := old.photo_url;
    new.lat := old.lat; new.lng := old.lng; new.created_at := old.created_at; new.ward_id := old.ward_id;

    if not via_verification and not public.is_staff(auth.uid()) then
      raise exception 'Only municipality officials can update reports.';
    end if;

    if new.status is distinct from old.status and not via_verification then
      if old.status = 'verified' then
        raise exception 'This report is already verified by the citizen.';
      end if;
      if new.status not in ('acknowledged', 'in_progress', 'cleaned') then
        raise exception 'Officials can set Acknowledged, In progress or Cleaned. Verification is done by the citizen.';
      end if;
    end if;
  end if;

  if new.status is distinct from old.status then
    new.last_action_at := now();
    if new.acknowledged_at is null and new.status in ('acknowledged', 'in_progress', 'cleaned', 'verified') then
      new.acknowledged_at := now();
    end if;
    if new.cleaned_at is null and new.status in ('cleaned', 'verified') then
      new.cleaned_at := now();
    end if;
  end if;

  new.priority := case when new.category in ('medical_hazardous', 'burning') then 'urgent' else 'normal' end;
  return new;
end $$;
create trigger reports_before_update before update on public.reports
  for each row execute function public.reports_before_update();

-- AFTER UPDATE on reports: log history + notify reporter
create or replace function public.reports_after_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare who_role text;
begin
  if new.status is distinct from old.status then
    who_role := case when auth.uid() is null then 'system'
                     when public.is_staff(auth.uid()) and auth.uid() <> new.user_id then 'official'
                     else 'citizen' end;
    insert into public.status_history (report_id, status, changed_by, changed_by_role)
      values (new.id, new.status, auth.uid(), who_role);

    if auth.uid() is distinct from new.user_id then
      insert into public.notifications (user_id, message, report_id) values (new.user_id,
        'Report ' || new.ticket_id || ' is now: ' || public.status_label(new.status)
          || case when new.status = 'cleaned' then '. Confirm with an after-photo to earn +10 points.' else '.' end,
        new.id);
    end if;
  end if;
  return new;
end $$;
create trigger reports_after_update after update on public.reports
  for each row execute function public.reports_after_update();

-- BEFORE INSERT on verifications: 50 m GPS check + rules + points
create or replace function public.verifications_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record; dist float8;
begin
  select * into r from public.reports where id = new.report_id;
  if r.id is null then raise exception 'Report not found.'; end if;

  dist := public.distance_m(new.lat, new.lng, r.lat, r.lng);
  new.distance_m := round(dist::numeric, 1);
  new.created_at := now();
  if dist > 50 then
    raise exception 'You are % m away from the reported spot. You must be within 50 m to submit the after-photo.', round(dist::numeric);
  end if;

  if new.kind = 'reporter' then
    if r.user_id <> new.user_id then raise exception 'Only the person who reported this spot can verify the cleanup.'; end if;
    if r.status <> 'cleaned' then raise exception 'You can verify only after the municipality marks it Cleaned.'; end if;
    if exists (select 1 from public.verifications where report_id = r.id and kind = 'reporter') then
      raise exception 'This cleanup is already verified.';
    end if;
  else
    if r.priority = 'urgent' then
      raise exception 'Hazardous spots (medical waste, burning) must be handled by the municipality. Please do not touch.';
    end if;
    if r.status in ('cleaned', 'verified') then raise exception 'This spot is already cleaned.'; end if;
  end if;

  -- Anti-cheat: no cleanup points for a report younger than 10 minutes
  if now() - r.created_at < interval '10 minutes' then
    new.points_awarded := 0;
  else
    new.points_awarded := case when new.kind = 'reporter' then 10 else 15 end;
  end if;
  return new;
end $$;
create trigger verifications_before_insert before insert on public.verifications
  for each row execute function public.verifications_before_insert();

-- AFTER INSERT on verifications: move report status, award points, badges
create or replace function public.verifications_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.reports where id = new.report_id;
  perform set_config('ecomap.via_verification', 'on', true);
  update public.reports
     set status = case when new.kind = 'reporter' or new.user_id = r.user_id then 'verified'::public.report_status
                       else 'cleaned'::public.report_status end
   where id = new.report_id;
  perform set_config('ecomap.via_verification', 'off', true);

  if new.points_awarded > 0 then
    perform public.award_points(new.user_id, new.points_awarded,
      case when new.kind = 'reporter' then 'Verified cleanup of ' else 'Volunteer cleanup of ' end || r.ticket_id, r.id);
  end if;
  perform public.check_badges(new.user_id);
  return new;
end $$;
create trigger verifications_after_insert after insert on public.verifications
  for each row execute function public.verifications_after_insert();

-- =====================================================================
-- Read-only functions the app may call
-- =====================================================================

-- Leaderboard: usernames + points only
create or replace function public.leaderboard(p_period text default 'all')
returns table (username text, points bigint)
language sql stable security definer set search_path = public as $$
  (select p.username, p.points::bigint from public.profiles p
    where p_period <> 'week' and p.points > 0
   union all
   select p.username, sum(e.points)::bigint from public.points_events e
     join public.profiles p on p.id = e.user_id
    where p_period = 'week' and e.created_at > now() - interval '7 days'
    group by p.username)
  order by 2 desc limit 50
$$;

-- Home dashboard numbers
create or replace function public.public_stats()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'total_reports', (select count(*) from public.reports),
    'cleaned', (select count(*) from public.reports where status in ('cleaned', 'verified')),
    'avg_response_hours', (select round(avg(extract(epoch from (acknowledged_at - created_at)) / 3600)::numeric, 1)
                             from public.reports where acknowledged_at is not null),
    'active_citizens', (select count(distinct user_id) from public.points_events where created_at > now() - interval '30 days'),
    'est_waste_kg', (select count(*) * 15 from public.reports where status in ('cleaned', 'verified'))
  )
$$;

-- Admin-only user list (includes emails, so it checks the admin role itself)
create or replace function public.admin_list_users()
returns table (id uuid, email text, username text, points integer, roles text[], email_confirmed boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Access denied';
  end if;
  return query
    select u.id, u.email::text, p.username, p.points,
           array(select r.role::text from public.user_roles r where r.user_id = u.id order by r.role),
           u.email_confirmed_at is not null, u.created_at
      from auth.users u left join public.profiles p on p.id = u.id
     order by u.created_at desc;
end $$;

-- Lock down internal functions; expose only what the app needs
revoke execute on function public.award_points(uuid, int, text, uuid) from public, anon, authenticated;
revoke execute on function public.check_badges(uuid) from public, anon, authenticated;
revoke execute on function public.sync_allowlisted_role(uuid, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.leaderboard(text) to anon, authenticated;
grant execute on function public.public_stats() to anon, authenticated;

-- =====================================================================
-- Demo data: 3 wards in Kolkata (demo municipality emails) + allow-list
-- =====================================================================
insert into public.wards (name, center_lat, center_lng, radius_m, municipality_email) values
  ('Salt Lake (Bidhannagar)', 22.5800, 88.4150, 3500, 'saltlake.ward@demo-municipality.in'),
  ('Central Kolkata (Park Street)', 22.5530, 88.3550, 3000, 'central.ward@demo-municipality.in'),
  ('South Kolkata (Gariahat)', 22.5140, 88.3680, 3500, 'south.ward@demo-municipality.in');

insert into public.official_emails (email, role) values
  ('slowsloth404@gmail.com', 'admin'),
  ('official@ecomap-demo.in', 'official');

-- ---------- Storage policies for the report photo bucket ----------
create policy "Anyone can view report photos" on storage.objects for select
  using (bucket_id = 'report-photos');
create policy "Users upload photos to their own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and (storage.foldername(name))[1] = auth.uid()::text);
