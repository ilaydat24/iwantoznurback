/* GET /api/confirm?token=...  ->  the link in the confirmation email. Marks the address confirmed and returns to the site. */
import { pickLang, redirect, siteUrl } from '../../server/lib.js';

export async function onRequestGet({ request, env }) {
  const base = siteUrl(env, request);
  const token = new URL(request.url).searchParams.get('token') || '';
  if (!env.DB || !/^[0-9a-f]{48}$/.test(token)) return redirect(`${base}/?subscription=invalid`);

  const person = await env.DB.prepare('SELECT id, lang, status FROM subscribers WHERE token = ?').bind(token).first();
  if (!person) return redirect(`${base}/?subscription=invalid`);
  if (person.status !== 'confirmed') {
    await env.DB.prepare("UPDATE subscribers SET status = 'confirmed', confirmed_at = ? WHERE id = ?").bind(new Date().toISOString(), person.id).run();
  }
  return redirect(`${base}/?subscription=confirmed&lang=${pickLang(person.lang)}`);
}
