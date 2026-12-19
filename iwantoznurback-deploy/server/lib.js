/* Shared by the functions in /functions/api. Nothing here is served to visitors. */
import site from '../config/site.js';
import { LANGUAGES } from '../config/translations.js';
import { arrival, confirmation } from '../config/emails.js';

/*
 * When the arrival email is due, until changed on the admin page: the landing time of the
 * main flight in config/site.js (the fourth entry of its `flight` line), so a changed
 * flight is changed in one place.
 */
const homecoming = site.milestones.find((m) => m.primary) || site.milestones[site.milestones.length - 1];
export const DEFAULT_SEND_AT = homecoming.flight?.[3] || homecoming.date;
/* 'manual': the email goes only when you press Send. 'auto': it goes at the send time (needs the cron worker). */
export const DEFAULT_MODE = 'manual';

const LANGS = Object.keys(LANGUAGES);
export const pickLang = (lang) => (LANGS.includes(lang) ? lang : site.defaultLanguage || 'en');

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

export const redirect = (url) => new Response(null, { status: 303, headers: { location: url, 'cache-control': 'no-store' } });

export const newToken = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const validEmail = (email) =>
  typeof email === 'string' && email.length <= 254 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;.]{2,}$/.test(email);

/* The site's own address: SITE_URL if set, otherwise wherever this request came in. */
export const siteUrl = (env, request) => (env.SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');

/* Only the site itself may call the public endpoints from a browser. */
export function sameOrigin(request, env) {
  const origin = request.headers.get('origin');
  if (!origin) return true; // not a browser cross-site call
  return origin === new URL(request.url).origin || origin === siteUrl(env, request);
}

/* Compare secrets by their hashes, so the time taken says nothing about how close a guess was. */
export async function isAdmin(request, env) {
  const given = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.ADMIN_TOKEN || env.ADMIN_TOKEN.length < 16 || !given) return false;
  const [a, b] = await Promise.all([sha256(given), sha256(env.ADMIN_TOKEN)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function getSetting(db, key, fallback = null) {
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
  return row ? row.value : fallback;
}

export const setSetting = (db, key, value) =>
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').bind(key, String(value)).run();

export const emailConfigured = (env) => Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);

/* Sends one email through Resend. Throws if it was not accepted. */
export async function sendEmail(env, { to, subject, html, text, unsubscribeUrl }) {
  if (!emailConfigured(env)) throw new Error('Email is not set up: RESEND_API_KEY and EMAIL_FROM are required.');
  const headers = unsubscribeUrl
    ? { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
    : undefined;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, html, text, headers }),
  });
  if (!response.ok) throw new Error(`Resend refused the email (${response.status}): ${(await response.text()).slice(0, 300)}`);
}

export function confirmationEmail(env, request, subscriber) {
  const base = siteUrl(env, request);
  const unsubscribeUrl = `${base}/api/unsubscribe?token=${subscriber.token}`;
  return { ...confirmation[pickLang(subscriber.lang)]({ siteUrl: base, unsubscribeUrl }), unsubscribeUrl };
}

export function arrivalEmail(env, request, subscriber, arrivalAt = DEFAULT_SEND_AT) {
  const base = siteUrl(env, request);
  const unsubscribeUrl = `${base}/api/unsubscribe?token=${subscriber.token}`;
  return { ...arrival[pickLang(subscriber.lang)]({ siteUrl: base, unsubscribeUrl, arrivalAt }), unsubscribeUrl };
}

/*
 * Sends the arrival email to everyone explicitly approved who has not had it.
 * Each person is claimed in the database before their email is sent, so two runs at the
 * same moment, or a second press of the button, can never send anyone a second copy.
 */
export async function sendArrival(env, request, { limit = 40 } = {}) {
  const db = env.DB;
  const arrivalAt = await getSetting(db, 'send_at', DEFAULT_SEND_AT);
  const waiting = await db
    .prepare("SELECT id, email, lang, token FROM subscribers WHERE status = 'approved' AND notified_at IS NULL ORDER BY id LIMIT ?")
    .bind(limit)
    .all();
  let sent = 0;
  const failed = [];
  for (const person of waiting.results) {
    const now = new Date().toISOString();
    const claim = await db.prepare("UPDATE subscribers SET notified_at = ? WHERE id = ? AND status = 'approved' AND notified_at IS NULL").bind(now, person.id).run();
    if (!claim.meta.changes) continue; // someone else is already sending this one
    try {
      const mail = arrivalEmail(env, request, person, arrivalAt);
      await sendEmail(env, { to: person.email, ...mail });
      sent++;
    } catch (error) {
      await db.prepare('UPDATE subscribers SET notified_at = NULL WHERE id = ?').bind(person.id).run();
      failed.push(String(error.message || error).slice(0, 200));
    }
  }
  const left = await db.prepare("SELECT COUNT(*) AS n FROM subscribers WHERE status = 'approved' AND notified_at IS NULL").first();
  if (sent && !left.n) await setSetting(db, 'arrival_sent_at', new Date().toISOString());
  return { sent, failed, remaining: left.n };
}

export async function overview(env) {
  const db = env.DB;
  const counts = await db
    .prepare(
      "SELECT SUM(status != 'approved' AND notified_at IS NULL) AS pending, SUM(status = 'approved') AS confirmed, SUM(notified_at IS NOT NULL) AS notified FROM subscribers",
    )
    .first();
  return {
    pending: counts.pending || 0,
    confirmed: counts.confirmed || 0,
    notified: counts.notified || 0,
    sendAt: await getSetting(db, 'send_at', DEFAULT_SEND_AT),
    mode: await getSetting(db, 'mode', DEFAULT_MODE),
    arrivalSentAt: await getSetting(db, 'arrival_sent_at'),
    emailConfigured: emailConfigured(env),
  };
}
