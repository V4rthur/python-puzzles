-- People, device keys and facts: what ranks and clans are built on. Run once in the Supabase SQL editor, after
-- student-codes.sql; then run exercises.sql. It only adds things.
-- Design: docs/superpowers/specs/2026-12-29-clans-ranks-design.md
create table public.people (id uuid primary key default gen_random_uuid(), made_at timestamptz not null default now());
create table public.person_names (
  group_code text not null references public.groups on delete cascade, name_key text not null,
  person_id uuid not null references public.people on delete cascade, made_at timestamptz not null default now(),
  primary key (group_code, name_key));
create index on public.person_names (person_id);
-- Only the hash of a key is kept. `name` is the spelling typed on that device.
create table public.device_keys (
  key_hash bytea primary key, group_code text not null, name_key text not null, name text not null,
  made_at timestamptz not null default now(),
  foreign key (group_code, name_key) references public.person_names on delete cascade);
create index on public.device_keys (group_code, name_key);
-- The exercises of the eight skills, filled by exercises.sql. `level`: 0 Easy, 1 Medium, 2 Hard.
create table public.exercises (
  what text primary key, quiz text not null, qid text not null, skill text not null,
  level int not null check (level between 0 and 2), points numeric not null check (points > 0), unique (quiz, qid));
-- Rows are added and never changed. `old`: worked out from saved answers, not written at the moment of solving.
create table public.facts (
  person_id uuid not null references public.people on delete cascade, kind text not null check (kind in ('solved', 'gold', 'level')),
  what text not null, at timestamptz not null, old boolean not null default false, primary key (person_id, kind, what));
-- Empty for answers sent without a device key.
alter table public.submissions add column person_id uuid references public.people on delete set null;
create index on public.submissions (person_id);

alter table public.people enable row level security;
alter table public.person_names enable row level security;
alter table public.device_keys enable row level security;
alter table public.exercises enable row level security;
alter table public.facts enable row level security;
create policy teacher_all on public.person_names for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
revoke all on public.people, public.person_names, public.device_keys, public.exercises, public.facts from anon, authenticated;
grant select, delete on public.person_names to authenticated;

-- A new code means that devices signed in with the old one have to sign in again.
create function public.drop_device_keys() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.device_keys where group_code = old.group_code and name_key = old.name_key;
  return null;
end $$;
create trigger drop_device_keys after delete on public.students for each row execute function public.drop_device_keys();

create function public.drop_person() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.people p where p.id = old.person_id
    and not exists (select 1 from public.person_names n where n.person_id = p.id);
  return null;
end $$;
create trigger drop_person after delete on public.person_names for each row execute function public.drop_person();

create function public.key_owner(p_key text) returns public.device_keys language plpgsql security definer set search_path = '' stable as $$
declare v public.device_keys;
begin
  select * into v from public.device_keys where key_hash = sha256(convert_to(p_key, 'UTF8'));
  if not found then raise exception 'bad_key'; end if;
  return v;
end $$;

-- Counts what a name solved before its first sign-in, and later what was sent with a key. A row sent without a key after
-- that does not count by itself: anybody can send it. (The browser may carry its results into a later row that has a key.) Full points are compared as JSON, so no nonsense from a browser can fail here.
create function public.copy_solved(p_group text, p_key text) returns void language sql security definer set search_path = '' as $$
  insert into public.facts (person_id, kind, what, at, old)
  select n.person_id, 'solved', e.what, min(s.received_at), true
  from public.person_names n
  join public.submissions s on s.group_code = n.group_code and s.name_key = n.name_key and (s.person_id is not null or s.received_at <= n.made_at)
  join lateral jsonb_each(case when jsonb_typeof(s.results) = 'object' then s.results else '{}'::jsonb end) r on true
  join public.exercises e on e.quiz = s.quiz and e.qid = r.key and r.value = to_jsonb(e.points)
  where n.group_code = p_group and n.name_key = p_key
  group by n.person_id, e.what
  on conflict do nothing;
$$;

-- Checks the student code once for a device and gives it a key of its own.
create function public.enter(p_code text, p_name text, p_student text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text := trim(regexp_replace(p_name, '\s+', ' ', 'g')); v_key text := lower(v_name); v_code text := upper(trim(p_code));
  v_status text; v_person uuid; v_new text;
begin
  -- history() checks the student code, counts wrong tries and locks: that stays in one place. It also keeps the student's
  -- row locked until this function ends, so two devices cannot make two people.
  v_status := public.history(p_code, p_name, p_student) ->> 'status';
  if v_status <> 'ok' then return jsonb_build_object('status', v_status); end if;
  if not exists (select 1 from public.person_names where group_code = v_code and name_key = v_key) then
    insert into public.people default values returning id into v_person;
    insert into public.person_names (group_code, name_key, person_id) values (v_code, v_key, v_person);
    perform public.copy_solved(v_code, v_key);
  end if;
  v_new := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.device_keys (key_hash, group_code, name_key, name) values (sha256(convert_to(v_new, 'UTF8')), v_code, v_key, v_name);
  delete from public.device_keys where key_hash in (select key_hash from public.device_keys
    where group_code = v_code and name_key = v_key order by made_at desc, key_hash offset 20);
  return jsonb_build_object('status', 'ok', 'key', v_new);
end $$;

-- submit() for a device that has a key: the row belongs to a person, and a first solve becomes a fact.
create function public.save_answers(p_key text, p_id uuid, p_quiz text, p_part text, p_answers jsonb, p_results jsonb, p_checked_at timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.device_keys := public.key_owner(p_key); v_person uuid;
begin
  perform public.submit(p_id, v.group_code, v.name, p_quiz, p_part, p_answers, p_results, p_checked_at);
  select person_id into v_person from public.person_names where group_code = v.group_code and name_key = v.name_key;
  -- submit() keeps the first row of an id. Facts come from that row, and only when it is this student's own.
  update public.submissions set person_id = v_person where id = p_id and group_code = v.group_code and name_key = v.name_key;
  insert into public.facts (person_id, kind, what, at)
  select v_person, 'solved', e.what, s.received_at
  from public.submissions s
  join lateral jsonb_each(case when jsonb_typeof(s.results) = 'object' then s.results else '{}'::jsonb end) r on true
  join public.exercises e on e.quiz = s.quiz and e.qid = r.key and r.value = to_jsonb(e.points)
  where s.id = p_id and s.group_code = v.group_code and s.name_key = v.name_key
  on conflict do nothing;
end $$;

-- A new function may be called by everybody until that is taken away.
revoke execute on function public.drop_device_keys(), public.drop_person(), public.key_owner(text), public.copy_solved(text, text)
  from public, anon, authenticated;
grant execute on function public.enter(text, text, text) to anon, authenticated;
grant execute on function public.save_answers(text, uuid, text, text, jsonb, jsonb, timestamptz) to anon, authenticated;
