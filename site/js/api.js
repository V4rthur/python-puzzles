import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

// Errors from the server carry .status and .code; network failures have neither.
async function call(path, { method = 'GET', body, headers, keepalive } = {}, token) {
  // A hung request would hold up the send queue. Not AbortSignal.timeout: older Safari lacks it.
  const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 20000);
  let res, text;
  try {
    res = await fetch(SUPABASE_URL + path, {
      method,
      signal: abort.signal,
      ...(keepalive && { keepalive }),
      headers: {
        apikey: SUPABASE_KEY,
        // Only a signed-in user's token: a publishable key is not accepted as Bearer.
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    text = await res.text();
  } finally { clearTimeout(timer); }
  if (!res.ok) {
    let info;
    try { info = JSON.parse(text); } catch { /* not JSON: a proxy or gateway page */ }
    throw Object.assign(new Error(info?.message || info?.msg || info?.error_description || `HTTP ${res.status}`),
      { status: res.status, code: info?.error_code || info?.code });
  }
  return text ? JSON.parse(text) : null;
}

// `path` is relative to /rest/v1/, for example 'groups?order=code'.
export const rest = (path, options, token) => call(`/rest/v1/${path}`, options, token);

const rpc = (name, args, keepalive) => rest(`rpc/${name}`, { method: 'POST', body: args, keepalive });

export const checkGroup = async code => await rpc('check_group', { p_code: code }) === true;

// `keepalive`: the browser finishes the request even when the page is being closed.
export async function submit(s, keepalive) {
  try {
    await rpc('submit', { p_id: s.id, p_code: s.group_code, p_name: s.name, p_quiz: s.quiz, p_part: s.part,
      p_answers: s.answers, p_results: s.results, p_checked_at: s.checked_at }, keepalive);
  } catch (e) {
    // Rejected: sending the same thing again will not help. Timeouts and rate limits will.
    if (e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429) e.rejected = true;
    throw e;
  }
}

// One result of a similar question. A database without db/concept-checks.sql refuses it as "try later", so the
// row waits in this browser until the script has been run.
export async function submitCheck(c) {
  try {
    await rpc('submit_check', { p_id: c.id, p_code: c.group_code, p_name: c.name, p_concept: c.concept, p_item: c.item_id,
      p_source: c.source, p_correct: c.correct, p_checked_at: c.checked_at });
  } catch (e) {
    if (e.status >= 400 && e.status < 500 && ![404, 408, 429].includes(e.status)) e.rejected = true;
    throw e;
  }
}

// A database without db/student-codes.sql answers 404 PGRST202: `missing` then stands in for the reply.
const optional = (name, args, missing) => rpc(name, args).catch(e => {
  if (e.status === 404 && e.code === 'PGRST202') return missing;
  throw e;
});

// The new code, null when the name already has one, undefined without the function.
export const claim = (group, name) => optional('claim', { p_code: group, p_name: name });

// At sign-in a server that answers with an error must not lock students out: they go on without a code.
export const signInClaim = (group, name) => claim(group, name).catch(e => {
  if (e.status && e.message !== 'bad_group') return undefined;
  throw e;
});

export const history = (group, name, studentCode) =>
  optional('history', { p_code: group, p_name: name, p_student: studentCode }, { status: 'off' });

// Review results saved from other devices; 'off' without db/review-history.sql.
export const reviewHistory = (group, name, studentCode) =>
  optional('review_history', { p_code: group, p_name: name, p_student: studentCode }, { status: 'off' });

export const signIn = async (email, password) =>
  (await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })).access_token;

// `path` needs an `order=` with a unique tie-break, or pages can overlap.
// The project's "Max rows" must stay at 1000 or more: a capped block looks like the last one.
export async function fetchAll(path, token) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    // Query parameters, not Range headers: those would need their own CORS allowance.
    const block = await rest(`${path}${path.includes('?') ? '&' : '?'}limit=1000&offset=${from}`, {}, token);
    rows.push(...block);
    if (block.length < 1000) return rows;
  }
}
