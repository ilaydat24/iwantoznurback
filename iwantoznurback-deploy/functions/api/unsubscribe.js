/*
 * The unsubscribe link.
 * GET  /api/unsubscribe?token=...  ->  returns to the site, which asks "remove my address?".
 *      (Mail scanners open links on their own, so opening the link must not remove anyone.)
 * POST /api/unsubscribe            ->  removes the address. Used by the site's button, and by
 *      mail apps' own one-click "unsubscribe" (token in the address, as the standard requires).
 */
import { json, pickLang, redirect, siteUrl } from '../../server/lib.js';

const validToken = (token) => /^[0-9a-f]{48}$/.test(token || '');

export async function onRequestGet({ request, env }) {
  const base = siteUrl(env, request);
  const token = new URL(request.url).searchParams.get('token') || '';
  if (!env.DB || !validToken(token)) return redirect(`${base}/?subscription=invalid`);
  const person = await env.DB.prepare('SELECT lang FROM subscribers WHERE token = ?').bind(token).first();
  if (!person) return redirect(`${base}/?subscription=removed`);
  return redirect(`${base}/?subscription=leave&token=${token}&lang=${pickLang(person.lang)}`);
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: 'unavailable' }, 503);
  let token = new URL(request.url).searchParams.get('token') || '';
  if (!token) {
    try {
      token = (await request.json()).token || '';
    } catch {
      token = '';
    }
  }
  if (!validToken(token)) return json({ ok: false, error: 'invalid' }, 400);
  // The row is deleted outright: no record of the address is kept.
  await env.DB.prepare('DELETE FROM subscribers WHERE token = ?').bind(token).run();
  return json({ ok: true });
}
