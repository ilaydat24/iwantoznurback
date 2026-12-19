# Homeward

A single page: an interactive globe that shows where someone is, where they have been,
and how long until they are home. Visitors can ask for one email when the flight home lands.

Plain JavaScript with [three.js](https://threejs.org), built with [Vite](https://vite.dev),
hosted on Cloudflare Pages. Everything it uses is on a free plan.

New to the project? Read `HANDOVER.md` first: what is built, what is not yet verified,
what is left to do, and why things are the way they are.

Contents: [Quick start](#quick-start) · [What is where](#what-is-where) ·
[Architecture](#architecture) · [Testing](#testing) ·
[Changing things](#changing-things) · [Settings and secrets](#settings-and-secrets) ·
[Deploying](#deploying-to-cloudflare-pages) · [Arrival email](#arrival-email) ·
[Backup and restore](#backup-and-restore) · [Troubleshooting](#troubleshooting) ·
[How it works](#how-it-works) · [Credits](#credits-and-licences)

## Quick start

You need [Node.js](https://nodejs.org) 22 or newer (20 works for everything except `npm test`).

    npm install        # once, and again after pulling changes to package.json
    npm run dev        # the page at http://localhost:5173, reloading as you edit

To try it on a phone, open the "Network" address `npm run dev` prints, from a phone on the same Wi-Fi.

| Command | What it does |
| --- | --- |
| `npm run dev` | The page alone, with live reload. The arrival-email form shows but cannot send. |
| `npm run build` | Writes the finished site to `dist/`. |
| `npm run preview` | Serves `dist/` with the same security headers as production. |
| `npm run dev:full` | Builds, then runs the page **and** the email back end with a local database (see [Arrival email](#arrival-email)). |
| `npm test` | Runs the email back end's 30 checks against a real SQLite database. |
| `npm run deploy` | Builds and uploads to Cloudflare Pages. |
| `npm run db:migrate` | Creates or updates the tables in the Cloudflare database. |
| `npm run db:backup` | Saves the subscriber list to `backup/subscribers.sql`. |

## What is where

    config/                 everything you are likely to edit
      site.js               places, flights, countdown dates, appearance, on/off switches
      translations.js       every word of the interface, in English, Turkish and Spanish
      emails.js             the wording and design of the two emails
    src/                    the page
      main.js               countdowns, text, language switch, weather
      notify.js             the "Notify me upon arrival" form
      style.css             layout and typography
      globe/globe.js        the 3D scene, camera, opening and interaction
      globe/shaders.js      how the Earth, sky, stars and markers are drawn
      data/stars.js         41,411 real stars (generated; do not edit by hand)
      assets/               Earth, Moon and Milky Way imagery; the Manrope typeface
    functions/api/          the email back end (Cloudflare requires this folder name)
    server/lib.js           code shared by those functions
    migrations/             the database tables
    cron/                   optional: sends the arrival email automatically
    public/                 copied to the site as is: icons, link-preview picture,
                            security headers (_headers), the owner's page (admin/), licences
    tests/                  checks for the email back end
    index.html              the page's skeleton and meta tags
    vite.config.js          build settings
    wrangler.toml           Cloudflare settings
    .env.example            build-time settings, explained
    .dev.vars.example       back-end secrets for local runs, explained

Not in the folder, and safe to delete at any time: `node_modules/` (recreated by
`npm install`), `dist/` (recreated by `npm run build`), `.wrangler/` (local test database).

## Architecture

There is no framework and no client-side router: one HTML page, three JavaScript modules
and a stylesheet, bundled by Vite into static files. The server side is four small
Cloudflare Pages Functions and one SQLite (D1) database, used only by the arrival email.

**In the browser**

    index.html ── src/main.js ──┬── config/site.js, config/translations.js   (data)
                                ├── src/globe/globe.js ── shaders.js, data/stars.js, assets/
                                └── src/notify.js ── POST /api/subscribe, /api/unsubscribe

- `src/main.js` owns the words: it reads the config, renders the countdown once a second,
  the itinerary, the language switch and the weather (one request to open-meteo.com), and
  reacts to links from emails (`?subscription=confirmed|leave|removed|invalid`).
- `src/globe/globe.js` exports one function, `createGlobe(options)`, and owns everything
  drawn on the canvas: scene, textures and their loading, camera and its custom orbit
  control (drag, momentum, wheel, pinch), the opening, ambient drift, level of detail, and
  the fallback when WebGL is missing or lost. It reports back through three callbacks:
  `onProgress`, `onLoaded`, `onReady`. It sets a few CSS variables (`--day`, `--veil-*`).
- `src/globe/shaders.js` is all GLSL, one exported string per material.
- State lives in module variables; nothing is stored in the browser except one
  session-storage flag (`homeward-lite`).

**On the server**

    functions/api/subscribe.js    POST  store a pending address, send the request email
    functions/api/confirm.js      GET   retired public confirmation link; cannot approve addresses
    functions/api/unsubscribe.js  GET   link in any email: redirect to a page that asks first
                                  POST  delete the address (also serves one-click unsubscribe)
    functions/api/admin.js        GET/POST, bearer token: counts, settings, test, send, list, remove
    server/lib.js                 shared: validation, tokens, hashing, Resend call, sendArrival
    config/emails.js              the two emails, three languages each
    cron/worker.js                optional Worker on a 15-minute timer: asks /api/admin to send if due

- Tables (`migrations/0001_init.sql`): `subscribers` (email, lang, status, token,
  notified_at ...), `settings` (send time, mode, sent marker), `attempts` (rate limit).
- The arrival email cannot go to anyone twice: each row is claimed (`notified_at` set)
  before its email is sent, and released only if that send fails.
- Sign-ups are limited to 6 an hour per visitor address (stored as a salted hash), refuse
  cross-site requests, and carry a hidden honeypot field.
- The admin password is compared by hash and is never stored in the browser beyond the
  open tab.

**Build and delivery.** `vite build` writes `dist/`. Cloudflare Pages serves `dist/` as
static files, applies `public/_headers`, and runs `functions/` beside it. `wrangler.toml`
names the Pages project and binds the database as `DB`.

## Testing

- `npm test` runs `tests/api.test.mjs`: 30 checks of the email back end against a real
  SQLite database, with the email service replaced by a recorder. It needs Node 22.5+.
- `npm run dev:full` runs the built site with its functions and a local database in
  Cloudflare's own local runner, for checking the whole sign-up flow by hand.
- `VITE_DEBUG=1 npm run build` adds hooks for scripted browser checks (see
  [Checking it](#checking-it)). The browser checks used during development (layout at ten
  screen sizes, three languages, touch, the opening frame by frame) were run with
  Playwright from outside this folder and are not included; see `HANDOVER.md`.
- There is no linter or CI configuration in the project.

## Changing things

### Places, flights and dates: `config/site.js`

Each setting has a comment beside it. The ones you will touch:

- **locations**: every place on the globe (name, latitude, longitude, time zone).
- **current**: the place with the pulsing green light. Its local time, date, weather and
  daylight drive the page.
- **route**: the itinerary in order. Stops before `current` are drawn as visited, stops
  after it as planned.
- **milestones**: the countdowns, with their flights. The one marked `primary: true` shows
  when the page opens. Once a moment passes, its clock counts up. The landing time of the
  primary flight is also the default time for the arrival email.
- **trip**: start and end, for the "Day 10 of 143" line.
- **weather**, **notify**: on/off switches.
- **appearance**: the green, ambient drift, aurora, shooting stars, clouds, map detail.

Dates carry their own UTC offset (`+03:00` for Istanbul, `-03:00` for São Paulo and Buenos
Aires), so a countdown is exact wherever the page is opened.

**When the traveler moves on:** add the place to `locations` if needed, put it in `route`,
set `current` to its id, deploy.

### Words: `config/translations.js`

The page opens in the language set by `defaultLanguage` in `config/site.js`; visitors
switch with EN / TR / ES. Your own text in `config/site.js` (place names, countdown names)
can be one string or one per language: `{ en: 'Flight home', tr: 'Dönüş uçuşu', es: 'Vuelo de regreso' }`.
To add a language, copy one block in `config/translations.js`, translate it, add a button
in `index.html`, and add the same language to both emails in `config/emails.js`.

### Emails: `config/emails.js`

The request acknowledgement and the arrival email, each in three languages, with their design.

### Look: `src/style.css`, `src/globe/`

Colours and type sizes are variables at the top of `src/style.css`. The opening's timing
and path are in `openingPose`, `openingStart` and `intro` in `src/globe/globe.js`.

## Settings and secrets

There are two kinds, kept apart on purpose.

**Build-time, public** (they end up in the page). Set in `.env.production`, or in Cloudflare
Pages under Settings, Variables and Secrets. See `.env.example`.

| Name | Needed | Meaning |
| --- | --- | --- |
| `VITE_SITE_URL` | before launch | The site's address, e.g. `https://example.com`. Link previews need it. |
| `VITE_DEBUG` | never in production | `1` adds test hooks (see [Checking it](#checking-it)). |

**Run-time, secret** (the email back end). Set in Cloudflare Pages under Settings, Variables
and Secrets; for local runs, in `.dev.vars` (see `.dev.vars.example`). Never committed.

| Name | Meaning |
| --- | --- |
| `RESEND_API_KEY` | Key from resend.com, used to send email. |
| `EMAIL_FROM` | Sender, e.g. `Homeward <hello@your-domain.com>`. The domain must be verified in Resend. |
| `ADMIN_TOKEN` | A password you invent, 16 characters or more, for the `/admin` page. |
| `SITE_URL` | The site's address; used for the links inside emails. |
| `DB` (a binding, not a variable) | The D1 database. Declared in `wrangler.toml`. |

Nothing in the project refers to a path on one particular computer. The folder can be
copied, zipped or cloned anywhere; `npm install` is all a new machine needs.

## Deploying to Cloudflare Pages

**From a Git repository (recommended).** Push this folder to a private GitHub or GitLab
repository. In the Cloudflare dashboard: Workers & Pages, Create, Pages, Connect to Git.
Build command `npm run build`, output directory `dist`. Every push then publishes by itself.
The Node version comes from `.nvmrc`.

**From your computer.** `npm run deploy` (it asks you to log in the first time). The project
name is `name` in `wrangler.toml`.

**Your domain.** The domain is registered through Cloudflare, so its DNS is already there.
In the Pages project open Custom domains, Set up a custom domain, and enter it (and `www.`
if wanted). Cloudflare adds the DNS record and issues the certificate by itself; nothing
needs to be changed at the registrar. Then set `VITE_SITE_URL` and `SITE_URL` to
`https://your-domain` and deploy again.

**Cost.** Pages, Functions, D1 and the scheduled Worker all fit Cloudflare's free plan at
this size; Resend's free plan covers the email. The domain's yearly fee is the only cost.

### Before going public

1. Set `VITE_SITE_URL` (above).
2. **Decide who may see it.** The page shows a real person's whereabouts and flight times
   to anyone with the address. By default it asks search engines not to list it (`noindex`
   in `index.html` and `public/_headers`); remove both if it should be found. To require a
   login instead, put Cloudflare Access in front of it (free for up to 50 users).
3. **Keep the repository private**: `config/site.js` holds the same details.
4. Optionally replace `public/og.jpg`, the link-preview picture (1200 x 630).

`public/_headers` sets a strict content-security policy (the only outside address allowed
is the weather service), HTTPS only, no framing, and long caching for the fingerprinted
files in `assets/`.

## Arrival email

Visitors leave an address ("Notify me upon her arrival") and receive an acknowledgement email. Only people explicitly approved on the authenticated admin page receive the arrival notification. Both templates retain the original supplied imagery and include an unsubscribe link. Legacy self-confirmed requests must be approved again. Existing D1 tables work without migration. Email dates come from site.js and the selected arrival/send time. The scheduler does not verify the actual landing; adjust or pause it if the flight is delayed.

### One-time setup

1. **Resend** (resend.com, free): create an account, add your domain and the DNS records it
   shows, create an API key.
2. **Database**: The owner has already created `iwantoznurback` and its ID is configured in `wrangler.toml`. Run `npm run db:migrate` when authenticated, or execute `migrations/0001_init.sql` in the database Console.
3. **Secrets**: set the four names from [Settings and secrets](#settings-and-secrets) in the
   Pages project. If the site deploys from Git, also add the database there: Settings,
   Bindings, type D1, name `DB`, database `iwantoznurback`.
4. Deploy again so the settings take effect.

### On the day

Open `https://iwantoznurback.com/admin/`, enter the admin password, test both templates, and use Show addresses / refresh and Approve to select recipients. Change the send time if the flight is late. In manual mode, tick the box and press **Send now** once it has landed.

By default nothing goes out until you press Send now. For automatic sending at the send
time, choose Automatic on that page and deploy the small clock in `cron/`:
`cd cron`, `npx wrangler deploy`, `npx wrangler secret put ADMIN_TOKEN`,
`npx wrangler secret put SITE_URL`. It checks every 15 minutes.

### Trying it on your computer

    cp .dev.vars.example .dev.vars      # then fill in .dev.vars
    npm run db:migrate:local
    npm run dev:full                    # http://localhost:8788, admin page at /admin

To switch the feature off, set `notify: false` in `config/site.js`.

## Backup and restore

The project has three parts, and each is backed up differently.

1. **The folder.** Everything needed to rebuild the site, in about 11 MB. Keep it in a
   private Git repository, or zip it without `node_modules`, `dist` and `.wrangler`.
2. **The subscriber list.** It lives in Cloudflare, not in the folder. `npm run db:backup`
   writes it to `backup/subscribers.sql` (that folder is never committed: it holds email
   addresses). To restore into a new, migrated database:
   `npx wrangler d1 execute iwantoznurback --remote --file=backup/subscribers.sql`.
3. **The secrets.** The four values in [Settings and secrets](#settings-and-secrets) exist
   only in the Cloudflare dashboard. Keep a copy in a password manager.

To set up again from nothing: copy the folder, `npm install`, `npm run build`. For a new
Cloudflare account, repeat [One-time setup](#one-time-setup) and restore the list.

## Troubleshooting

| What you see | Likely cause and fix |
| --- | --- |
| `npm: command not found` | Node.js is not installed, or the terminal was open before it was. Install it, open a new terminal. |
| `npm install` fails with `EACCES` or permission errors | The folder was copied with another user's permissions, or npm was once run with `sudo`. Delete `node_modules`, run `npm install` again without `sudo`. |
| Errors mentioning an unsupported engine or syntax | Node is older than 20. `node -v` shows the version. |
| `npm run dev` says the port is in use | Another copy is running. Close it, or use the other address it prints. |
| A blank page, or "Cannot find module" after pulling changes | `npm install` again; then `npm run dev`. |
| The globe is missing but the countdown shows | The browser has no WebGL (old device, or hardware acceleration switched off in the browser's settings). The page is built to work without it. |
| The Earth looks soft when zoomed in | The device is on the 4k maps (phones do this until the first zoom, and any device does after running out of graphics memory once). Reload; or set `appearance.detail` in `config/site.js`. |
| No weather line | The weather service could not be reached, or an ad blocker stopped it. The page carries on without it. |
| "That did not go through" on the notify form | Locally with `npm run dev` this is expected: the back end is not running. Use `npm run dev:full`. In production, check the four secrets and the `DB` binding, then redeploy. |
| The admin page says the password was not accepted | `ADMIN_TOKEN` is missing, shorter than 16 characters, or the site was not redeployed after setting it. |
| The admin page says email is not set up | `RESEND_API_KEY` or `EMAIL_FROM` is missing. |
| Confirmation emails do not arrive | In Resend, check the domain is verified and that `EMAIL_FROM` uses that domain; look in Resend's log; check the spam folder. |
| `npm run db:migrate` cannot find the database | `database_id` in `wrangler.toml` is still the placeholder. |
| `npm test` fails at once with an error about `node:sqlite` | Node is older than 22.5. |
| Link previews show no picture | `VITE_SITE_URL` was not set when the site was built. |
| A change does not appear on the live site | The browser cached the page; reload. For Git deploys, check the build log in the Pages project. |

## How it works

### The opening

Four and a half seconds, one unbroken camera move, outward. The screen is black; the dark
parts from the middle, first a hairline, then a widening lens, then the whole frame.
Through it is the ground from low over the traveler's city, with the green light pulsing
at the centre. The camera holds there for a moment, then draws back at an even, weighty
pace and levels a slight roll: coast, continent, the curve of the planet, and the stars
behind it. The last second and a half is a long coming to rest in the resting view, and
the words arrive. A tap, click or key press runs the rest four times faster; visitors who
have asked their device to reduce motion skip it.

The opening keeps its own clock: if a device stalls for a moment, the motion pauses and
resumes instead of jumping ahead. On computers the sharp 8k map is fetched before the
opening begins, because the close view needs it (if it takes more than five seconds, the
opening starts on the 4k map from a little higher up). Phones start on the 4k map. Its
length is `duration` in `intro()` and its pace is the `glide` curve, both in
`src/globe/globe.js`; how low it starts is set by how sharp the loaded map is.

### What is real

- **The sky's contents.** The Milky Way is the European Space Agency's Gaia map; the
  brightest stars are the 41,411 in ESA's Hipparcos catalogue, each at its true position in
  that map, with its true brightness and colour.
- **Sunlight, day and night.** The globe is lit from where the sun is. City lights (NASA
  Black Marble) come on through dusk.
- **The Moon** is at its real place and distance, so its phase is right. It is drawn twice
  its true size.
- **Aurora** around both magnetic poles, on the night side only.
- **Weather** where the traveler is, from open-meteo.com: the page's only request to
  another site. `weather: false` turns it off.

### What is not

- **How the sky is turned.** It is composed like a film shot (`placeSky` in
  `src/globe/globe.js`), the same on every visit: the galaxy's centre rests out of frame
  and its band falls diagonally behind the globe.
- **Added stars.** About 19,000 more small stars are scattered at random over the real ones
  in four depth layers, with a few larger, brighter standouts, and all stars shimmer slowly.
- **Clouds** are a fixed NASA snapshot that drifts slowly, not today's weather.
- **Shooting stars**, about one a minute, are random.
- **Ambient drift.** A few seconds after the last input the camera floats slowly around
  the Earth (about fifteen degrees either way over a minute and a half), the sky turns
  with it, and the star layers slide past one another. Any touch stops it at once. While resting, the page draws at half rate to save battery.

### Detail and zoom

Computers load the 8k maps of the Earth before the opening and a 6k map of the sky; phones
and tablets start on 4k maps and switch the Earth when the visitor first zooms in. The camera
stops at the distance where the maps would begin to look soft. Sharper than this needs map
tiles streamed from a server as you zoom, which is a larger change.

### Privacy

No cookies. The only personal data held is the email addresses people choose to leave,
kept in your Cloudflare database until they remove themselves or you delete them. One note
is kept in the browser's session storage (`homeward-lite`) if a device ran out of graphics
memory, so the reload uses lighter maps.

### Checking it

`VITE_DEBUG=1 npm run build` makes a build with test hooks: `?static` in the address stops
the animation loop, `window.homeward.renderStill(seconds)` draws one frame, and
`?static=opening` keeps the opening so it can be stepped through. The normal build
contains none of this.

## Credits and licences

- Earth imagery: NASA Visible Earth, public domain (Blue Marble, topography, clouds,
  Earth's City Lights). The 8k files came via github.com/franky-adl/threejs-earth; the
  terrain/land/cloud file from the three.js examples.
- Milky Way: ESA/Gaia/DPAC, Gaia Early Data Release 3, **CC BY-SA 3.0 IGO**. The licence asks
  for credit: it is given in `public/THIRD-PARTY-LICENSES.txt`, which is served with the site.
  The images here were darkened, denoised, desaturated and resized from the original.
- Stars: the Hipparcos Catalogue (ESA, 1997) via d3-celestial, BSD 3-Clause.
- Moon map: NASA Lunar Reconnaissance Orbiter, public domain (via the three.js examples).
- Weather data by Open-Meteo.com, CC BY 4.0.
- three.js: MIT. Manrope typeface: SIL Open Font Licence.
