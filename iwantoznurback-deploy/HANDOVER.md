# Homeward: handover

Written 19 December 2026 for whoever takes this project on. `README.md` is the manual
(setup, configuration, deployment, troubleshooting); this file is the briefing: what
exists, how far it has been verified, what is left, and why it is built this way.

## What it is

A single web page with an interactive 3D Earth. It shows where one traveler is (currently
Palermo Hollywood, Buenos Aires), where they flew from (Istanbul), and counts down to the
flight home (30 April 2027, 16:25 from São Paulo/Guarulhos, landing in Istanbul on
1 May 2027 at 11:15). Visitors can leave an email address and receive one message when
that flight lands. English by default, with Turkish and Spanish.

Status: feature-complete and building cleanly. **Not yet deployed anywhere public.** The
domain has been bought and is registered through Cloudflare; no Cloudflare Pages project,
database or email account has been set up yet.

## What is built

**The page**
- Countdown to the primary moment, switching to counting up once it passes; a second
  moment (the outbound flight) selectable below it; "Day N of M" of the trip.
- Flight itinerary rows (airport codes, dates, local times) for both flights.
- Where the traveler is, with that place's local date and time, and live weather in
  Celsius from Open-Meteo (refreshed every 15 minutes; hidden if unreachable).
- Language switch, EN / TR / ES, always opening in English.
- "Notify me upon arrival": a framed button that opens a one-field form, with a light
  sweep across the lettering every nine seconds.
- A smoothed loading bar.

**The globe**
- three.js r170 with custom shaders: day and night sides lit from the sun's real position,
  NASA city lights through dusk, drifting clouds, terrain relief, atmosphere, aurora, the
  Moon at its real position and phase, occasional shooting stars.
- Sky: ESA Gaia map of the Milky Way and 41,411 real stars (Hipparcos), plus about 19,000
  added stars in four parallax layers, all shimmering slowly.
- Markers and labels for the places, a great-circle route with visited and planned legs,
  a pulsing green light at the current place.
- Drag to turn (with momentum), wheel or pinch to zoom, limited to where the map stays sharp.
- Ambient drift when idle; pointer parallax on computers; half-rate drawing at rest.
- Opening (4.5 s): black, the dark parts from the middle onto a low view over Buenos
  Aires, the camera draws back to the resting view. Skippable; skipped under reduced motion.
- Level of detail: 4k maps, with 8k Earth and 6k sky on capable computers.
- Fallbacks: no WebGL (countdown still works), lost graphics context (reload once on
  lighter maps), slow connection (words appear after 7 s regardless), a missing map.

**The arrival email**
- Sign-up with double opt-in, in the visitor's language; duplicates handled; one-click
  and link unsubscribe that deletes the address; rate limit, honeypot, same-origin check.
- Owner's page at `/admin` behind a password: counts, send time, manual or automatic mode,
  test email, Send now, list and remove.
- Arrival email sent once per person, safely re-runnable; optional 15-minute cron Worker
  for automatic sending. Default is manual.

**Project hygiene**
- Everything configurable is in `config/` (three files).
- Strict content-security policy and other headers in `public/_headers`; `noindex` on.
- No cookies, no analytics, no third-party scripts; fonts and all assets are bundled.

## How far it has been verified

Verified in this handover's packaging step, from the unpacked ZIP in an empty folder:
`npm ci`, `npm run build`, `npm test` (30 of 30), and the built site served and loaded.

Verified during development, in headless Chrome with **software rendering** (no GPU):
- Layout at ten sizes from 360x640 to 2560x1440 with no overlaps or scrolling; five phone
  and tablet sizes in three languages with the form open; touch drag and pinch.
- Countdown arithmetic at simulated dates before, during and after the trip.
- The opening, frame by frame, on desktop and phone sizes.
- The fallbacks listed above.
- No console errors, CSP violations or unexpected network requests.
- The back end in Cloudflare's local runner (`wrangler pages dev`) with a local database.

**Not verified. Treat these as the first things to check:**
1. **Real devices.** Nothing has been run on a real GPU, a real iPhone, or Safari. Frame
   rate, the smoothness of the opening, memory use with 8k textures, and Safari's handling
   of `background-clip: text` and the CSS veil are all unobserved.
2. **Real email.** No message has ever been sent through Resend. The confirmation link,
   deliverability, spam placement and the look of the emails in real clients are untested.
3. **Real Cloudflare.** Pages, the D1 binding, secrets, the custom domain and the cron
   Worker have never been deployed.
4. **Live weather.** The Open-Meteo call was mocked in tests (the host was unreachable
   from the development machine). The code was written without ever seeing a live response.

## Known issues and limits

- **Map sharpness.** The Earth map tops out at 8k (about 5 km per pixel). The zoom limit is
  set so it never looks soft; closer zoom would need streamed map tiles.
- **Load weight.** A first visit on a computer downloads about 11 MB (before network
  compression of the scripts), nearly all of it before the opening can start: the 4k maps
  load first, then the 8k maps the close opening view needs. If the 8k maps take more than
  five seconds the opening starts on the 4k ones from higher up. Phones load about 4.7 MB.
  Loading the 8k maps instead of the 4k ones on computers, not after them, would save about
  2 MB and is an easy improvement.
- **Small phones with the form open.** At 360x640 the open form pushes the countdown label
  up over the bottom of the globe. Readable, not ideal.
- **Phones held sideways.** The itinerary row runs across the globe. Legible, not designed for.
- **Clamped opening clock.** The opening advances at most 60 ms per frame, so on a device
  below about 17 frames a second it runs slower than 4.5 s instead of skipping.
- **The sky's orientation is composed**, not astronomical, and the added stars are not
  real. The README says so; do not describe the sky as "the real sky".
- **Clouds** are one static NASA snapshot.
- **Milky Way image provenance.** `milkyway-4k.jpg` and `milkyway-6k.jpg` were made from a
  file named `Gaia_EDR3_darkened.png` taken from a public GitHub mirror whose address was
  not recorded. It is ESA's Gaia EDR3 sky map (CC BY-SA 3.0 IGO), already darkened by
  someone else. Before a public launch, either confirm that source or rebuild the two
  files from ESA's original. The credit currently appears only in
  `public/THIRD-PARTY-LICENSES.txt`; decide whether the licence's attribution should also
  be visible on the page.
- **Earth 8k maps** came from github.com/franky-adl/threejs-earth (NASA imagery, public
  domain). Worth re-confirming for a commercial use.
- **Generated data is not reproducible from this folder.** `src/data/stars.js` and the two
  Milky Way files were produced by one-off Python scripts (OpenCV, NumPy) that are not
  included. The recipe is under "How the generated files were made" below.
- **No browser tests in the repository**, no linter configuration, no CI.
- **`wrangler.toml` holds a placeholder** `database_id`; `compatibility_date` is 2026-12-01.
- **The traveler has no name** on the page (`traveler.name` is empty by choice).
- **The current location is manual.** When the traveler moves, `config/site.js` is edited
  and the site redeployed.

## Outstanding tasks

In order:

1. Watch the page on a real phone and a real computer; adjust the opening's pace
   (`duration` and `glide` in `src/globe/globe.js`) if needed.
2. **Privacy decision** (the owner's, not the developer's): the page shows a real person's
   neighbourhood, flight times and absence from home until 30 April 2027 to anyone with
   the address. It ships with `noindex`. Options: leave it unlisted, or put Cloudflare
   Access in front of it (free up to 50 users).
3. Create a private Git repository from this folder; create the Cloudflare Pages project
   from it (README, "Deploying to Cloudflare Pages").
4. Attach the domain (already at Cloudflare) under Custom domains; set `VITE_SITE_URL`.
5. Email: create a Resend account, verify the domain, create the D1 database, run the
   migration, set the four secrets, redeploy (README, "Arrival email"). Send yourself a
   test from `/admin` and walk through sign-up, confirm and unsubscribe once for real.
6. **Final email wording and design** have not been decided by the owner. The current
   text in `config/emails.js` is a working draft.
7. Decide manual or automatic sending for 1 May 2027; deploy `cron/` only if automatic.
8. Replace `public/og.jpg` if a different link-preview picture is wanted (it is a
   screenshot of the resting view).
9. Resolve the image provenance and attribution points above.
10. After the trip: the countdown counts up from the landing and the sign-up form hides
    itself a day later. Decide what the page should become, and delete the subscriber list.

Ideas raised and not approved (do not build without asking): distance between the two
cities, two clocks side by side, a special mode on flight day, postcards, a homecoming
moment, sound, an installable home-screen app.

## Decisions and why

- **No framework.** One page with one live number; plain modules keep the bundle small
  (three.js is the only runtime dependency) and leave nothing to upgrade.
- **Custom shaders rather than three.js materials**, for the day/night blend, city lights,
  cloud detail, the unsharp mask that keeps the map crisp, and the atmosphere.
- **Custom orbit control rather than OrbitControls**, to get immediate tracking, momentum
  measured from event timestamps, and a zoom limit tied to map sharpness.
- **Level of detail by swapping whole maps**, not tiles: simple, and no map server.
- **The opening has its own clock** (`tween.elapsed`), advanced by clamped frame time and
  preceded by three warm-up frames behind the black veil. An earlier version followed wall
  time and visibly jumped whenever a large texture upload stalled a frame.
- **The 8k map loads before the opening on computers**, because the opening begins close
  to the ground. Costs load time; buys a sharp first shot.
- **The reveal is a CSS layer** (`.veil`, a radial gradient driven by four custom
  properties), not part of the 3D scene: resolution-independent and cheap.
- **The sky is composed.** A physically oriented sky was built and then dropped: its look
  changed with the hour, and the owner wanted one fixed composition.
- **The opening went through many versions** at the owner's direction (approach from deep
  space, a fly-past of planets, an approach through the Milky Way, and finally the
  pull-back from Buenos Aires). The current one is the approved direction; the owner
  dislikes fast or abrupt motion and anything sliding in from a side.
- **Design constraints from the owner:** Manrope typeface; signal green `#4dffa6`; dark,
  realistic space, nothing that reads as a video game; no repeated information on the
  page; the resting view and its background are liked as they are and should not change
  without asking.
- **Double opt-in and deletion on unsubscribe**, because the list holds other people's
  addresses. Send mode defaults to manual because flights are delayed.
- **The arrival time has one source**: the primary milestone's `flight[3]` in
  `config/site.js`. The email's default send time is read from it.
- **Strict CSP** (`script-src 'self'`, one allowed outside host). Consequence: no inline
  scripts or styles anywhere, including the admin page; the star catalogue ships as a
  JavaScript module rather than being fetched.
- **Free tier throughout**: Cloudflare Pages, Functions, D1, optional Worker cron; Resend.

## How the generated files were made

- `src/data/stars.js`: `data/stars.8.json` from the npm package `d3-celestial` (Hipparcos,
  to magnitude 8). Each star's right ascension and declination were converted to galactic
  longitude and latitude with the standard J2000 matrix and packed as six bytes (uint16
  longitude, int16 latitude, magnitude as `(mag + 2) * 24`, colour index as
  `(B-V + 0.5) * 100`), brightest first, then base64-encoded. `buildCatalogue` in
  `src/globe/globe.js` reads that layout.
- `milkyway-*.jpg`: the 8000x4000 Gaia map (galactic coordinates, centre in the middle,
  longitude increasing to the left), bilateral-filtered and blurred to remove grain,
  smoothed further where it is dark, tone-compressed, resized to 6144 and 4096 wide, and
  saved as progressive JPEG at quality 88. The sky shader expects exactly that projection.
- Earth and Moon maps: resized from the NASA originals named in the README; all JPEGs were
  passed through a lossless optimiser.

## Where things stand outside this folder

- **Accounts:** none created by the developer. The owner holds the domain at Cloudflare.
- **Secrets:** none exist yet, and none are in this folder. `.env.example` and
  `.dev.vars.example` list every name that will be needed.
- **Data:** no subscriber data exists.

## Deployment update

Domain: https://iwantoznurback.com. Public site, private source repository, noindex retained. D1 database ID supplied by owner and configured in wrangler.toml. Database schema execution, Cloudflare Pages deployment and Resend setup are still pending.
