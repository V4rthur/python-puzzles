-- Gold questions and rank. Run once in the Supabase SQL editor, after accounts.sql and exercises.sql. It only adds things.
-- The questions themselves are in a separate script that is never made public: it holds the answers.
-- Design: docs/superpowers/specs/2026-12-29-clans-ranks-design.md

-- "What does this program print?": several versions for each exercise. `id` looks like lesson-07.p4/3.
create table public.gold_questions (
  id text primary key, what text not null references public.exercises on delete cascade, code text not null, answer text not null);
create index on public.gold_questions (what);
create table public.gold_tries (
  id uuid primary key default gen_random_uuid(), person_id uuid not null references public.people on delete cascade,
  question_id text not null references public.gold_questions on delete cascade,
  asked_at timestamptz not null default now(), answer text, answered_at timestamptz, correct boolean);
create index on public.gold_tries (person_id, asked_at);
create index on public.gold_tries (question_id);

alter table public.gold_questions enable row level security;
alter table public.gold_tries enable row level security;
revoke all on public.gold_questions, public.gold_tries from anon, authenticated;

-- The same rule as `norm` in site/js/core.js: brackets, commas, quotes and extra spaces do not count. tests/norm-cases.json tests both.
-- The spaces are named, because \s follows the server's language settings.
create function public.same_text(p text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(translate(p, '[](){},''"', '         '), '[ \t\n\r\f\v\u00a0\u2028\u2029\u202f\ufeff]+', ' ', 'g'), ' ')
$$;

-- What a person has solved, is not gold yet and has questions. `free_at`: when it can be asked about: 7 days after solving, and
-- not on a day (in Tashkent) on which it was asked about already.
create function public.gold_state(p_person uuid) returns table (what text, level int, solved_at timestamptz, free_at timestamptz)
language sql security definer set search_path = '' stable as $$
  select e.what, e.level, f.at, greatest(f.at + interval '7 days',
    (select (date_trunc('day', max(t.asked_at) at time zone 'Asia/Tashkent') + interval '1 day') at time zone 'Asia/Tashkent'
      from public.gold_tries t join public.gold_questions q on q.id = t.question_id where t.person_id = p_person and q.what = e.what))
  from public.facts f join public.exercises e on e.what = f.what
  where f.person_id = p_person and f.kind = 'solved'
    and exists (select 1 from public.gold_questions q where q.what = e.what)
    and not exists (select 1 from public.facts g where g.person_id = p_person and g.kind = 'gold' and g.what = e.what)
$$;

-- Moons, levels, rank and what is ready. Also works when the group is closed.
create function public.me(p_key text) returns jsonb language plpgsql security definer set search_path = '' stable as $$
declare v public.device_keys := public.key_owner(p_key); v_person uuid;
begin
  select person_id into v_person from public.person_names where group_code = v.group_code and name_key = v.name_key;
  return (select jsonb_build_object(
      'solved', coalesce(jsonb_agg(f.what order by f.at) filter (where f.kind = 'solved'), '[]'::jsonb),
      'gold', coalesce(jsonb_agg(f.what order by f.at) filter (where f.kind = 'gold'), '[]'::jsonb),
      'levels', coalesce(jsonb_agg(f.what order by f.at) filter (where f.kind = 'level'), '[]'::jsonb),
      'rank', count(*) filter (where f.kind = 'level'))
      from public.facts f where f.person_id = v_person)
    || (select jsonb_build_object(
      'ready', coalesce(jsonb_agg(jsonb_build_object('what', s.what, 'at', s.solved_at) order by s.level, s.solved_at, s.what) filter (where s.free_at <= now()), '[]'::jsonb),
      'next', min(s.free_at) filter (where s.free_at > now()))
      from public.gold_state(v_person) s)
    || jsonb_build_object('open', (select q.what from public.gold_tries t join public.gold_questions q on q.id = t.question_id
      where t.person_id = v_person and t.answered_at is null and t.asked_at >= now() - interval '10 minutes' order by t.asked_at desc limit 1));
end $$;

-- Gives a question, or the one that is already running, whatever is asked for: nobody opens several to look at them.
create function public.ask_gold(p_key text, p_what text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.device_keys := public.key_owner(p_key); v_person uuid; v_try public.gold_tries; v_q public.gold_questions; v_solved timestamptz; v_free timestamptz;
begin
  if not public.check_group(v.group_code) then raise exception 'bad_group'; end if;
  select person_id into v_person from public.person_names where group_code = v.group_code and name_key = v.name_key;
  perform 1 from public.people where id = v_person for update; -- two tabs cannot get two questions
  select * into v_try from public.gold_tries where person_id = v_person and answered_at is null and asked_at >= now() - interval '10 minutes'
    order by asked_at desc limit 1;
  if found then
    select * into v_q from public.gold_questions where id = v_try.question_id;
  else
    if exists (select 1 from public.facts where person_id = v_person and kind = 'gold' and what = p_what) then return jsonb_build_object('status', 'gold'); end if;
    select solved_at, free_at into v_solved, v_free from public.gold_state(v_person) where what = p_what;
    if not found then return jsonb_build_object('status', 'none'); end if;
    if v_solved + interval '7 days' > now() then return jsonb_build_object('status', 'early'); end if;
    if v_free > now() then return jsonb_build_object('status', 'tomorrow'); end if;
    -- The version this student has seen least often, and among those any one.
    select q.* into v_q from public.gold_questions q where q.what = p_what
      order by (select count(*) from public.gold_tries t where t.person_id = v_person and t.question_id = q.id), random() limit 1;
    insert into public.gold_tries (person_id, question_id) values (v_person, v_q.id) returning * into v_try;
  end if;
  return jsonb_build_object('status', 'ok', 'try', v_try.id, 'what', v_q.what, 'code', v_q.code,
    'lines', array_length(string_to_array(v_q.answer, E'\n'), 1),
    'left', ceil(600 - extract(epoch from now() - v_try.asked_at))::int);
end $$;

-- The first answer to a question counts. Sent again, it gives the first result, so a lost reply does no harm.
create function public.answer_gold(p_key text, p_try uuid, p_answer text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.device_keys := public.key_owner(p_key); v_person uuid; v_try public.gold_tries; v_q public.gold_questions; v_skill text; v_blank boolean;
begin
  if not public.check_group(v.group_code) then raise exception 'bad_group'; end if;
  select person_id into v_person from public.person_names where group_code = v.group_code and name_key = v.name_key;
  perform 1 from public.people where id = v_person for update;
  select * into v_try from public.gold_tries where id = p_try and person_id = v_person;
  if not found or length(p_answer) > 200 then raise exception 'bad_input'; end if;
  select * into v_q from public.gold_questions where id = v_try.question_id;
  select skill into v_skill from public.exercises where what = v_q.what;
  if v_try.answered_at is null then
    v_blank := coalesce(public.same_text(p_answer), '') = '';
    if v_blank and now() <= v_try.asked_at + interval '10 minutes' then raise exception 'bad_input'; end if;
    -- `correct` stays empty when it was too late. 15 seconds are for a slow connection.
    update public.gold_tries set answer = p_answer, answered_at = now(),
      correct = case when not v_blank and now() <= v_try.asked_at + interval '10 minutes 15 seconds' then public.same_text(p_answer) = public.same_text(v_q.answer) end
      where id = p_try returning * into v_try;
    if v_try.correct then
      insert into public.facts (person_id, kind, what, at) values (v_person, 'gold', v_q.what, v_try.answered_at) on conflict do nothing;
      -- A level is held when all its moons, and those of the levels below, are gold.
      insert into public.facts (person_id, kind, what, at)
      select v_person, 'level', v_skill || ':' || l, v_try.answered_at from generate_series(0, 2) l
      where not exists (select 1 from public.exercises e where e.skill = v_skill and e.level <= l
        and not exists (select 1 from public.facts g where g.person_id = v_person and g.kind = 'gold' and g.what = e.what))
      on conflict do nothing;
    end if;
  end if;
  return jsonb_build_object('status', case when v_try.correct then 'right' when v_try.correct is null then 'late' else 'wrong' end,
    'prints', v_q.answer, 'wrote', v_try.answer,
    'gold', (select count(*) from public.exercises e join public.facts g on g.what = e.what and g.kind = 'gold' and g.person_id = v_person where e.skill = v_skill),
    'of', (select count(*) from public.exercises where skill = v_skill),
    -- The highest level that came with this answer.
    'held', (select jsonb_build_object('level', max(right(f.what, 1)::int), 'rank', (select count(*) from public.facts where person_id = v_person and kind = 'level'))
      from public.facts f where f.person_id = v_person and f.kind = 'level' and f.at = v_try.answered_at and f.what like v_skill || ':%' having count(*) > 0));
end $$;

-- A new function may be called by everybody until that is taken away.
revoke execute on function public.same_text(text), public.gold_state(uuid) from public, anon, authenticated;
grant execute on function public.me(text), public.ask_gold(text, text), public.answer_gold(text, uuid, text) to anon, authenticated;
