/* Retired confirmation link. Only an authenticated administrator can approve a request. */
import { redirect, siteUrl } from '../../server/lib.js';
export async function onRequestGet({ request, env }) {
  return redirect(`${siteUrl(env, request)}/?subscription=invalid`);
}
