-- =====================================================================
-- EcoMap DEMO SEED: demo accounts + 15 demo reports around Kolkata.
-- Everything here is sample data for the college demo.
-- =====================================================================

-- ---------- Demo accounts (email already confirmed) ----------
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt(u.pw, extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('username', u.username),
  now() - interval '20 days', now(), '', '', '', ''
from (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'citizen@ecomap-demo.in', 'EcoCitizen#2026', 'demo_citizen'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'official@ecomap-demo.in', 'EcoOfficial#2026', 'demo_official'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'arjun@ecomap-demo.in', 'DemoArjun#2026', 'arjun_green'),
  ('44444444-4444-4444-8444-444444444444'::uuid, 'priya@ecomap-demo.in', 'DemoPriya#2026', 'priya_eco')
) as u(id, email, pw, username);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u where u.email like '%@ecomap-demo.in';

-- ---------- 15 demo reports ----------
do $$
declare
  citizen uuid := '11111111-1111-4111-8111-111111111111';
  official uuid := '22222222-2222-4222-8222-222222222222';
  arjun uuid := '33333333-3333-4333-8333-333333333333';
  priya uuid := '44444444-4444-4444-8444-444444444444';
  rec record;
  rid uuid;
begin
  for rec in select * from (values
    -- user,   photo,                    lat,     lng,     category,            status,         age,        note
    (citizen, '/demo/plastic.jpg',      22.5845, 88.4120, 'plastic',           'sent',         '2 hours',  'Bottles piling up next to the drain'),
    (citizen, '/demo/burning.jpg',      22.5762, 88.4205, 'medical_hazardous', 'sent',         '6 hours',  'Used syringes and bandages dumped near clinic lane'),
    (arjun,   '/demo/ewaste.jpg',       22.5871, 88.4189, 'e_waste',           'acknowledged', '1 day',    'Old monitors and cables'),
    (priya,   '/demo/organic.jpg',      22.5733, 88.4098, 'organic',           'in_progress',  '2 days',   'Market waste not collected'),
    (citizen, '/demo/plastic.jpg',      22.5810, 88.4250, 'plastic',           'cleaned',      '4 days',   'Plastic bags along the footpath'),
    (arjun,   '/demo/construction.jpg', 22.5555, 88.3512, 'construction',      'sent',         '5 days',   'Debris dumped on empty plot (OVERDUE demo)'),
    (priya,   '/demo/burning.jpg',      22.5498, 88.3589, 'burning',           'in_progress',  '1 day',    'Garbage being burnt every evening'),
    (citizen, '/demo/stagnant.jpg',     22.5572, 88.3601, 'stagnant_water',    'acknowledged', '3 days',   'Pothole water, mosquitoes'),
    (arjun,   '/demo/stagnant.jpg',     22.5480, 88.3470, 'water_body',        'verified',     '8 days',   'Litter floating in the pond'),
    (citizen, '/demo/plastic.jpg',      22.5520, 88.3630, 'plastic',           'verified',     '6 days',   null),
    (priya,   '/demo/organic.jpg',      22.5165, 88.3655, 'organic',           'sent',         '30 minutes', null),
    (citizen, '/demo/stagnant.jpg',     22.5102, 88.3721, 'stagnant_water',    'in_progress',  '2 days',   'Blocked drain water'),
    (priya,   '/demo/construction.jpg', 22.5190, 88.3640, 'construction',      'cleaned',      '3 days',   null),
    (arjun,   '/demo/ewaste.jpg',       22.5085, 88.3610, 'e_waste',           'verified',     '10 days',  'Broken chargers and keyboards'),
    (citizen, '/demo/organic.jpg',      22.5212, 88.3735, 'organic',           'acknowledged', '1 day',    'Overflowing bin')
  ) as t(uid, photo, lat, lng, cat, st, age, note)
  loop
    insert into public.reports (user_id, photo_url, lat, lng, category, status, note, created_at, last_action_at, acknowledged_at, cleaned_at)
    values (
      rec.uid, rec.photo, rec.lat, rec.lng, rec.cat::public.report_category,
      -- verified ones are inserted as 'cleaned' and then verified below
      case when rec.st = 'verified' then 'cleaned' else rec.st end::public.report_status,
      rec.note,
      now() - rec.age::interval,
      case when rec.st = 'sent' then now() - rec.age::interval else now() - rec.age::interval / 3 end,
      case when rec.st in ('acknowledged', 'in_progress', 'cleaned', 'verified') then now() - rec.age::interval * 0.8 end,
      case when rec.st in ('cleaned', 'verified') then now() - rec.age::interval / 3 end
    ) returning id into rid;

    -- Extra timeline steps done by the demo official
    if rec.st in ('acknowledged', 'in_progress', 'cleaned', 'verified') then
      insert into public.status_history (report_id, status, changed_by, changed_by_role, changed_at)
        values (rid, 'acknowledged', official, 'official', now() - rec.age::interval * 0.8);
    end if;
    if rec.st in ('in_progress', 'cleaned', 'verified') then
      insert into public.status_history (report_id, status, changed_by, changed_by_role, changed_at)
        values (rid, 'in_progress', official, 'official', now() - rec.age::interval * 0.6);
    end if;
    if rec.st in ('cleaned', 'verified') then
      insert into public.status_history (report_id, status, changed_by, changed_by_role, changed_at)
        values (rid, 'cleaned', official, 'official', now() - rec.age::interval / 3);
      insert into public.notifications (user_id, message, report_id, created_at)
        select rec.uid, 'Report ' || ticket_id || ' is now: Cleaned. Confirm with an after-photo to earn +10 points.', rid, now() - rec.age::interval / 3
        from public.reports where id = rid;
    end if;

    -- Reporter verification (runs the real 50 m check + points logic)
    if rec.st = 'verified' then
      insert into public.verifications (report_id, user_id, kind, after_photo_url, lat, lng)
        values (rid, rec.uid, 'reporter', '/demo/cleaned.jpg', rec.lat + 0.0001, rec.lng);
      -- move the generated timestamps back in time so the demo timeline looks natural
      update public.verifications set created_at = now() - rec.age::interval / 4 where report_id = rid;
      update public.status_history set changed_at = now() - rec.age::interval / 4 where report_id = rid and status = 'verified';
      update public.reports set last_action_at = now() - rec.age::interval / 4 where id = rid;
    end if;
  end loop;
end $$;

-- A demo volunteer cleanup bonus so the leaderboard has variety
select public.award_points('44444444-4444-4444-8444-444444444444', 15, 'Volunteer cleanup (demo)', null);
select public.award_points('33333333-3333-4333-8333-333333333333', 15, 'Volunteer cleanup (demo)', null);
