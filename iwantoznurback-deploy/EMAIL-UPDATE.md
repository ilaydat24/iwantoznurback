# Email notification update — I want Oznur back

This update preserves the approved original email images and the current globe/website design. No change is made to the domain, D1 binding, Resend credentials or build configuration.

## What changed
- Signup automatically sends "Your name is under consideration" (localized for Turkish and Spanish) and stores a pending request. Successful requests do not send another acknowledgement when repeated.
- Only the owner can approve or revoke a request using the authenticated admin list. Old self-confirmation links no longer approve anyone. Existing legacy confirmed addresses remain stored but are treated as pending until approved.
- Arrival sends only to approved, not-yet-notified recipients. Test either email, in any supported language, directly from the admin page.
- Both original JPEGs are served from /email/. Both emails contain a recipient-specific unsubscribe link.
- The existing D1 schema and binding are sufficient; no migration is required for this update.

## Deploy
1. Upload/commit the contents of the update into the existing `iwantoznurback-deploy/` project root on GitHub (overwrite the matching files). Don't create an extra nested project directory.
2. Check the automatic Pages deployment succeeds. Preserve the existing production secrets and D1 binding.
3. Open `https://iwantoznurback.com/admin/`, use the existing admin password, and test Request received and Arrival notification to your own address.
4. Submit a request from the public site. On the admin page, select Show addresses / refresh, then Approve next to that address. Only approved addresses qualify. Revoke approval if needed.
5. For automatic delivery, the separate clock Worker in `cron/` must be deployed, with the same ADMIN_TOKEN and SITE_URL as the Pages project. The provided worker checks every 15 minutes. In admin, select Automatic and save the chosen arrival time (default 1 May 2027, 11:15 Istanbul time). Until the Worker is running and Automatic is selected, no automatic delivery occurs. Do not use Send now during testing.

**Scheduled delivery is not live flight tracking.** If the flight is delayed, adjust the send time or switch temporarily to Manual before the selected time. The large arrival time in the email uses the selected arrival/send time, not a verified aviation event. Keep the original illustrations generic: the dotted South America route represents possible stops, not a verified itinerary.

The source API tests use a local SQLite database and mocked Resend. Real inbox testing and the new Cloudflare build remain to be completed.
