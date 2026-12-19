/*
 * /api/admin: for the owner only. Every call needs  Authorization: Bearer <ADMIN_TOKEN>.
 * GET   ->  counts and settings (never the addresses themselves).
 * POST  ->  { action: 'settings', sendAt, mode } | { action: 'test', to, lang }
 *           { action: 'send' }  send the arrival email now to everyone who has not had it
 *           { action: 'tick' }  called by the optional cron worker: sends only in auto mode, once the send time has passed
 *           { action: 'list' }  the addresses, for the owner's eyes
 *           { action: 'remove', email }
 */
import { DEFAULT_MODE, DEFAULT_SEND_AT, arrivalEmail, confirmationEmail, getSetting, isAdmin, json, overview, pickLang, sendArrival, sendEmail, setSetting, validEmail } from '../../server/lib.js';

const guard = async (request, env) => {
  if (!env.DB) return json({ ok: false, error: 'The database is not connected (binding DB).' }, 503);
  if (!(await isAdmin(request, env))) return json({ ok: false, error: 'Not authorised.' }, 401);
  return null;
};

export async function onRequestGet({ request, env }) {
  return (await guard(request, env)) || json({ ok: true, ...(await overview(env)) });
}

export async function onRequestPost({ request, env }) {
  const refused = await guard(request, env);
  if (refused) return refused;
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'Bad request.' }, 400);
  }
  const db = env.DB;

  if (body.action === 'settings') {
    if (body.sendAt !== undefined) {
      const when = new Date(body.sendAt);
      if (Number.isNaN(when.getTime())) return json({ ok: false, error: 'That send time is not a valid date.' }, 400);
      await setSetting(db, 'send_at', when.toISOString());
    }
    if (body.mode !== undefined) {
      if (!['manual', 'auto'].includes(body.mode)) return json({ ok: false, error: 'Mode must be manual or auto.' }, 400);
      await setSetting(db, 'mode', body.mode);
    }
    return json({ ok: true, ...(await overview(env)) });
  }

  if (body.action === 'test') {
    if (!validEmail(body.to)) return json({ ok: false, error: 'Give a valid address to send the test to.' }, 400);
    try {
      const person = { lang: pickLang(body.lang), token: '0'.repeat(48) };
      const mail = body.kind === 'request' ? confirmationEmail(env, request, person) : arrivalEmail(env, request, person, await getSetting(db, 'send_at', DEFAULT_SEND_AT));
      await sendEmail(env, { to: body.to, ...mail, subject: `[Test] ${mail.subject}` });
    } catch (error) {
      return json({ ok: false, error: String(error.message || error) }, 502);
    }
    return json({ ok: true });
  }

  if (body.action === 'send' || body.action === 'tick') {
    if (body.action === 'tick') {
      const mode = await getSetting(db, 'mode', DEFAULT_MODE);
      const sendAt = Date.parse(await getSetting(db, 'send_at', DEFAULT_SEND_AT));
      if (mode !== 'auto' || !(Date.now() >= sendAt)) return json({ ok: true, skipped: true });
    }
    const result = await sendArrival(env, request);
    return json({ ok: result.failed.length === 0, ...result, ...(await overview(env)) });
  }

  if (body.action === 'list') {
    const rows = await db.prepare('SELECT email, lang, status, created_at, confirmed_at, notified_at FROM subscribers ORDER BY id').all();
    return json({ ok: true, subscribers: rows.results });
  }

  if (body.action === 'approve' || body.action === 'revoke') {
    const email = String(body.email || '').trim().toLowerCase();
    if (!validEmail(email)) return json({ ok: false, error: 'Invalid address.' }, 400);
    const approving = body.action === 'approve';
    const result = await db.prepare('UPDATE subscribers SET status = ?, confirmed_at = ? WHERE email = ? AND notified_at IS NULL')
      .bind(approving ? 'approved' : 'pending', approving ? new Date().toISOString() : null, email).run();
    if (!result.meta.changes) return json({ ok: false, error: 'Address not found or already notified.' }, 409);
    return json({ ok: true, ...(await overview(env)) });
  }

  if (body.action === 'remove') {
    await db.prepare('DELETE FROM subscribers WHERE email = ?').bind(String(body.email || '').trim().toLowerCase()).run();
    return json({ ok: true, ...(await overview(env)) });
  }

  return json({ ok: false, error: 'Unknown action.' }, 400);
}
