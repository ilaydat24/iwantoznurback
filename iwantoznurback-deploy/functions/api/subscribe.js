/* POST /api/subscribe  { email, lang }  ->  stores the address as pending and emails a request acknowledgement. */
import { confirmationEmail, json, newToken, pickLang, sameOrigin, sendEmail, sha256, validEmail } from '../../server/lib.js';

const PER_HOUR = 6; // sign-up attempts allowed per visitor address per hour
const MOST_SUBSCRIBERS = 300; // a ceiling far above the expected twenty, so abuse cannot exhaust the email allowance

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: 'unavailable' }, 503);
  if (!sameOrigin(request, env)) return json({ ok: false, error: 'forbidden' }, 403);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'invalid' }, 400);
  }
  // A field people never see. Only automated form-fillers complete it; they get a polite nothing.
  if (body.website) return json({ ok: true });

  const email = String(body.email || '').trim().toLowerCase();
  const lang = pickLang(body.lang);
  if (!validEmail(email)) return json({ ok: false, error: 'email' }, 400);

  const db = env.DB;
  const now = Date.now();
  const ipHash = await sha256(`${request.headers.get('cf-connecting-ip') || 'unknown'}|${env.ADMIN_TOKEN || ''}`);
  await db.prepare('DELETE FROM attempts WHERE at < ?').bind(now - 3600_000).run();
  const recent = await db.prepare('SELECT COUNT(*) AS n FROM attempts WHERE ip_hash = ?').bind(ipHash).first();
  if (recent.n >= PER_HOUR) return json({ ok: false, error: 'slow' }, 429);
  await db.prepare('INSERT INTO attempts (ip_hash, at) VALUES (?, ?)').bind(ipHash, now).run();

  let person = await db.prepare('SELECT id, email, lang, status, token, last_sent_at FROM subscribers WHERE email = ?').bind(email).first();

  // Previously acknowledged or approved: same response as an initial request to avoid revealing membership.
  if (person?.last_sent_at || person?.status === 'approved' || person?.status === 'confirmed') return json({ ok: true });

  if (!person) {
    const total = await db.prepare('SELECT COUNT(*) AS n FROM subscribers').first();
    if (total.n >= MOST_SUBSCRIBERS) return json({ ok: false, error: 'full' }, 503);
    const token = newToken();
    await db
      .prepare("INSERT INTO subscribers (email, lang, status, token, created_at) VALUES (?, ?, 'pending', ?, ?) ON CONFLICT(email) DO NOTHING")
      .bind(email, lang, token, new Date(now).toISOString())
      .run();
    person = await db.prepare('SELECT id, email, lang, status, token, last_sent_at FROM subscribers WHERE email = ?').bind(email).first();
  }

  try {
    const stamp = new Date(now).toISOString();
    const claim = await db.prepare('UPDATE subscribers SET last_sent_at = ? WHERE email = ? AND last_sent_at IS NULL').bind(stamp, email).run();
    if (!claim.meta.changes) return json({ ok: true });
    try {
      await sendEmail(env, { to: email, ...confirmationEmail(env, request, person) });
    } catch (error) {
      await db.prepare('UPDATE subscribers SET last_sent_at = NULL WHERE email = ? AND last_sent_at = ?').bind(email, stamp).run();
      throw error;
    }
  } catch (error) {
    console.error(error);
    return json({ ok: false, error: 'send' }, 502);
  }
  return json({ ok: true });
}
