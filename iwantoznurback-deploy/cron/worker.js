/*
 * Optional. Only needed for sending the arrival email automatically at the set time
 * (mode "auto" on the admin page). It wakes every 15 minutes and asks the site whether
 * it is time; the site decides, and can only ever send each person one copy.
 * Deploy from this folder:  npx wrangler deploy   (see README).
 */
export default {
  async scheduled(_event, env) {
    const response = await fetch(`${env.SITE_URL.replace(/\/+$/, '')}/api/admin`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.ADMIN_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'tick' }),
    });
    console.log('tick', response.status, await response.text());
  },
};
