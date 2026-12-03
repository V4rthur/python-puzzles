-- A student's own review results, for "My gaps" on another device. Run once in the Supabase SQL editor, after
-- student-codes.sql and concept-checks.sql. It only adds things.
create function public.review_history(p_code text, p_name text, p_student text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_key text := lower(trim(regexp_replace(p_name, '\s+', ' ', 'g'))); v_status text;
begin
  -- history() checks the student code, counts wrong tries and locks: that stays in one place.
  v_status := public.history(p_code, p_name, p_student) ->> 'status';
  if v_status <> 'ok' then return jsonb_build_object('status', v_status); end if;
  return jsonb_build_object('status', 'ok', 'rows', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'source', c.source,
    'concept', c.concept, 'item_id', c.item_id, 'correct', c.correct, 'checked_at', c.checked_at) order by c.checked_at, c.id)
    from public.concept_checks c where c.group_code = upper(trim(p_code)) and c.name_key = v_key and c.source = 'review'), '[]'::jsonb));
end $$;
grant execute on function public.review_history(text, text, text) to anon, authenticated;
