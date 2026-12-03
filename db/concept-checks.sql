-- Results of similar questions (adaptive learning). Run once in the Supabase SQL editor, after setup.sql. It only adds things.
create table public.concept_checks (
  id uuid primary key, group_code text not null references public.groups on delete cascade, name_key text not null,
  concept text not null, item_id text not null, source text not null check (source in ('twin', 'review')),
  correct boolean not null, checked_at timestamptz not null, received_at timestamptz not null default now());
alter table public.concept_checks enable row level security;
create policy teacher_all on public.concept_checks for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

create function public.submit_check(p_id uuid, p_code text, p_name text, p_concept text, p_item text, p_source text,
  p_correct boolean, p_checked_at timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare v_key text := lower(trim(regexp_replace(p_name, '\s+', ' ', 'g')));
begin
  if not public.check_group(p_code) then raise exception 'bad_group'; end if;
  if p_correct is null or p_checked_at is null or p_checked_at < '2026-01-01'
     or coalesce(length(v_key), 0) not between 1 and 60
     or coalesce(length(p_concept), 0) not between 1 and 40 or coalesce(length(p_item), 0) not between 1 and 50
     or p_source is null or p_source not in ('twin', 'review') then raise exception 'bad_input'; end if;
  insert into public.concept_checks (id, group_code, name_key, concept, item_id, source, correct, checked_at)
  values (p_id, upper(trim(p_code)), v_key, p_concept, p_item, p_source, p_correct, least(p_checked_at, now()))
  on conflict (id) do nothing;
end $$;

-- Students (anon) get no table access: they only call submit_check.
revoke all on public.concept_checks from anon, authenticated;
grant select, insert, update, delete on public.concept_checks to authenticated;
grant execute on function public.submit_check(uuid, text, text, text, text, text, boolean, timestamptz) to anon, authenticated;
