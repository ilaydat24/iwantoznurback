import './style.css';
import config from '../config/site.js';
import { createGlobe } from './globe/globe.js';
import { LANGUAGES, pick } from '../config/translations.js';
import { initNotify } from './notify.js';

const $ = (id) => document.getElementById(id);
const byId = new Map(config.locations.map((l) => [l.id, l]));
const signal = config.appearance?.signal;
if (signal) document.documentElement.style.setProperty('--signal', signal);

const milestones = [...config.milestones]
  .map((m) => ({ ...m, time: new Date(m.date).getTime() }))
  .filter((m) => Number.isFinite(m.time))
  .sort((a, b) => a.time - b.time);

/* ---------- language ---------- */

// Always opens in the default language; the choice is deliberately not remembered between visits.
let lang = LANGUAGES[config.defaultLanguage] ? config.defaultLanguage : 'en';

// Arriving from a link in one of the emails: ?subscription=confirmed|leave|removed|invalid,
// in the language the person subscribed in. The address is tidied once it has been read.
const arrivedWith = new URLSearchParams(location.search);
const emailLink = ['confirmed', 'leave', 'removed', 'invalid'].includes(arrivedWith.get('subscription'))
  ? { state: arrivedWith.get('subscription'), token: arrivedWith.get('token') || '' }
  : null;
if (emailLink) {
  if (LANGUAGES[arrivedWith.get('lang')]) lang = arrivedWith.get('lang');
  history.replaceState(null, '', location.pathname);
}
let L = LANGUAGES[lang];
const text = (value) => pick(value, lang);

/* ---------- small helpers ---------- */

const unit = (n, word) => L.units[word][n === 1 ? 0 : 1];

function split(ms) {
  const total = Math.floor(Math.abs(ms) / 1000);
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/* "132 days", "5 hours", "12 minutes": the largest unit only, for the quiet row. */
function brief(ms) {
  const { days, hours, minutes, seconds } = split(ms);
  if (days) return `${days} ${unit(days, 'day')}`;
  if (hours) return `${hours} ${unit(hours, 'hour')}`;
  if (minutes) return `${minutes} ${unit(minutes, 'minute')}`;
  return `${seconds} ${unit(seconds, 'second')}`;
}

/* Dates and times are always written for a named time zone, never the visitor's own. */
function format(timeZone, date, options) {
  try {
    return new Intl.DateTimeFormat(L.locale, { timeZone, ...options }).format(date);
  } catch {
    return new Intl.DateTimeFormat(L.locale, options).format(date);
  }
}
const longDate = (timeZone, date) => format(timeZone, date, { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = (timeZone, date) => format(timeZone, date, { weekday: 'short', day: 'numeric', month: 'short' });
const narrow = window.matchMedia('(max-width: 560px)');
const clockTime = (timeZone, date) => format(timeZone, date, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/*
 * Writes a number as one box per character, and rolls only the characters that changed.
 * The typeface's fixed-width figures keep the line from shifting as seconds tick.
 */
function setDigits(el, value) {
  const chars = [...String(value)];
  while (el.children.length > chars.length) el.lastChild.remove();
  while (el.children.length < chars.length) {
    const s = document.createElement('span');
    s.className = 'digit';
    el.appendChild(s);
  }
  chars.forEach((c, i) => {
    const box = el.children[i];
    if (box.textContent === c) return;
    const first = box.textContent === '';
    box.textContent = c;
    if (!first) {
      box.classList.remove('roll');
      void box.offsetWidth;
      box.classList.add('roll');
    }
  });
}

/* ---------- the globe ---------- */

const current = byId.get(config.current);
const name = config.traveler?.name?.trim();

const arrive = () => {
  document.body.classList.remove('is-loading');
  document.body.classList.add('is-ready');
};

/*
 * The loading bar. The files arrive in uneven lumps, so the real figure moves in jumps
 * and stalls. The bar shown is a smoothed one: it only ever moves forward, it glides
 * toward the real figure, it keeps creeping while a large file is on its way so it never
 * looks stuck, and when everything is in it runs out to full in a fraction of a second.
 */
const loading = (() => {
  const fill = $('loaderFill');
  let shown = 0;
  let real = 0;
  let done = false;
  let last = 0;
  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const goal = done ? 1 : Math.min(0.9, Math.max(real * 0.9, shown + dt * 0.05));
    shown += (goal - shown) * (1 - Math.exp(-dt * (done ? 14 : 4)));
    if (done && shown > 0.992) shown = 1;
    fill.style.transform = `scaleX(${shown.toFixed(4)})`;
    if (shown < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame((now) => {
    last = now;
    step(now);
  });
  return {
    progress: (p) => (real = Math.max(real, p)),
    finish: () => (done = true),
  };
})();

let slowConnectionTimer = 0;
let globe;
try {
  globe = createGlobe({
    canvas: $('globe'),
    labelLayer: $('places'),
    config,
    placeName: (loc) => text(loc.name),
    onProgress: loading.progress,
    onLoaded: () => {
      // The maps are in, so the opening will bring the words in at its own moment.
      clearTimeout(slowConnectionTimer);
      loading.finish();
      document.body.classList.add('is-approaching');
    },
    onReady: arrive,
  });
} catch (error) {
  // No WebGL (very old device, or graphics turned off): the countdown still works without the globe.
  console.error(error);
  document.body.classList.add('no-globe');
  globe = { flyTo() {}, recenter() {}, renamePlaces() {} };
  arrive();
}

/* ---------- where they are, and what time it is there ---------- */

function renderWhereabouts(now) {
  if (!current) return;
  const place = text(current.name);
  $('whereLine').textContent = name ? L.isIn(name, place) : L.nowIn(place);
  $('whereArea').textContent = [text(current.area), text(current.country)].filter(Boolean).join(', ');
  // Phones get the short form of the date, so the line stays on one row.
  const date = (narrow.matches ? shortDate : longDate)(current.timeZone, now);
  $('whereTime').textContent = L.localTime(date, clockTime(current.timeZone, now));
}
$('whereabouts').addEventListener('click', () => globe.recenter());

/* ---------- the weather there ---------- */

/*
 * Current temperature and conditions from open-meteo.com: free, no key, no cookies.
 * It is asked for once on load and again every 15 minutes. If the request fails or is
 * blocked, the line simply stays hidden; nothing else on the page depends on it.
 */
const WEATHER_KINDS = [
  [[0], 'clear'],
  [[1], 'mostlyClear'],
  [[2], 'partlyCloudy'],
  [[3], 'overcast'],
  [[45, 48], 'fog'],
  [[51, 53, 55, 56, 57], 'drizzle'],
  [[61, 63, 65, 66, 67], 'rain'],
  [[71, 73, 75, 77, 85, 86], 'snow'],
  [[80, 81, 82], 'showers'],
  [[95, 96, 99], 'thunder'],
];

// Small line icons, drawn with the text colour.
const CLOUD = 'M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11.4 3.35 3.35 0 0 0 7 18z';
const WEATHER_ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  moon: '<path d="M19.5 14.2A8 8 0 1 1 9.8 4.5a6.4 6.4 0 0 0 9.7 9.7z"/>',
  partSun: `<path d="M9.2 7.4A3.6 3.6 0 0 1 15.9 9M12 2.6v1.6M5.9 5.1l1.1 1.1M3.4 11H5M18.1 5.1 17 6.2"/><path d="${CLOUD}" transform="translate(1.5 2.5) scale(.9)"/>`,
  partMoon: `<path d="M17.8 8.6a4.6 4.6 0 0 1-5.4-5.4 4.6 4.6 0 0 0-3 5"/><path d="${CLOUD}" transform="translate(1.5 2.5) scale(.9)"/>`,
  cloud: `<path d="${CLOUD}"/>`,
  fog: '<path d="M4 9h16M6 13h12M4 17h16"/>',
  rain: `<path d="${CLOUD}" transform="translate(0 -3)"/><path d="M8.5 18.5 7.5 21M12.5 18.5l-1 2.5M16.5 18.5l-1 2.5"/>`,
  snow: `<path d="${CLOUD}" transform="translate(0 -3)"/><path d="M8 19.5h.01M12 21h.01M16 19.5h.01"/>`,
  thunder: `<path d="${CLOUD}" transform="translate(0 -3)"/><path d="m12.5 16.5-2 3h3l-2 3"/>`,
};
const ICON_FOR = {
  clear: ['sun', 'moon'],
  mostlyClear: ['sun', 'moon'],
  partlyCloudy: ['partSun', 'partMoon'],
  overcast: ['cloud', 'cloud'],
  fog: ['fog', 'fog'],
  drizzle: ['rain', 'rain'],
  rain: ['rain', 'rain'],
  showers: ['rain', 'rain'],
  snow: ['snow', 'snow'],
  thunder: ['thunder', 'thunder'],
};

let weather = null; // { temperature, kind, isDay, at }

function renderWeather() {
  const el = $('weather');
  if (!weather) return (el.hidden = true);
  const icon = WEATHER_ICONS[ICON_FOR[weather.kind][weather.isDay ? 0 : 1]];
  el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span></span>`;
  el.lastChild.textContent = `${Math.round(weather.temperature)}°C, ${L.weather[weather.kind]}`;
  el.title = L.weatherSource;
  el.hidden = false;
}

async function loadWeather() {
  if (config.weather === false || !current) return;
  if (weather && Date.now() - weather.at < 14 * 60 * 1000) return;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 8000);
  try {
    // Two decimals of latitude and longitude: about a kilometre, which is all weather needs.
    const url =
      'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${current.lat.toFixed(2)}&longitude=${current.lon.toFixed(2)}` +
      '&current=temperature_2m,weather_code,is_day';
    const response = await fetch(url, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error(`weather: HTTP ${response.status}`);
    const now = (await response.json()).current;
    const kind = WEATHER_KINDS.find(([codes]) => codes.includes(now.weather_code))?.[1];
    if (!kind || !Number.isFinite(now.temperature_2m)) throw new Error('weather: unexpected answer');
    weather = { temperature: now.temperature_2m, kind, isDay: now.is_day !== 0, at: Date.now() };
  } catch {
    // Offline, blocked or changed: keep whatever was last shown, or nothing.
  } finally {
    clearTimeout(timer);
    renderWeather();
  }
}

/* ---------- day X of Y ---------- */

function renderTrip(now) {
  const start = new Date(config.trip?.start).getTime();
  const end = new Date(config.trip?.end).getTime();
  const el = $('trip');
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return (el.hidden = true);
  el.hidden = false;
  const totalDays = Math.max(1, Math.ceil((end - start) / 864e5));
  const t = now.getTime();
  if (t < start) $('tripText').textContent = L.leavesIn(brief(start - t));
  else if (t >= end) $('tripText').textContent = L.tripDone(totalDays);
  else $('tripText').textContent = L.dayOf(Math.min(totalDays, Math.floor((t - start) / 864e5) + 1), totalDays);
  const progress = Math.min(1, Math.max(0, (t - start) / (end - start)));
  $('tripFill').style.transform = `scaleX(${progress})`;
}

/* ---------- the countdown ---------- */

let active =
  milestones.find((m) => m.primary) || milestones.find((m) => m.time > Date.now()) || milestones[milestones.length - 1];

const unitEls = new Map();

function renderCount(now) {
  if (!active) return;
  const diff = active.time - now.getTime();
  const past = diff <= 0;
  const { days, hours, minutes, seconds } = split(diff);

  // The headline unit steps down as the moment gets close: days, then hours, then minutes.
  const parts = [
    ['day', days],
    ['hour', hours],
    ['minute', minutes],
    ['second', seconds],
  ];
  let lead = parts.findIndex(([, n]) => n > 0);
  if (lead < 0) lead = 3;
  const [bigWord, bigValue] = parts[lead];

  $('countLead').textContent = text(past ? active.after : active.lead);
  setDigits($('countNum'), bigValue);
  $('countNum').parentElement.dataset.digits = String(bigValue).length;
  $('countUnit').textContent = unit(bigValue, bigWord);

  const rest = $('countRest');
  const tail = parts.slice(lead + 1);
  const key = tail.map(([w]) => w).join();
  if (rest.dataset.key !== key) {
    rest.dataset.key = key;
    rest.textContent = '';
    unitEls.clear();
    for (const [word] of tail) {
      const group = document.createElement('span');
      group.className = 'rest-group';
      const num = document.createElement('span');
      num.className = 'rest-num';
      const label = document.createElement('span');
      label.className = 'rest-word';
      group.append(num, label);
      rest.appendChild(group);
      unitEls.set(word, { num, label });
    }
  }
  for (const [word, value] of tail) {
    const els = unitEls.get(word);
    setDigits(els.num, String(value).padStart(2, '0'));
    els.label.textContent = unit(value, word);
  }

  // The date of the moment, in the local time of the place where it happens.
  const place = byId.get(active.location);
  const when = new Date(active.time);
  const date = longDate(place?.timeZone, when);
  const time = clockTime(place?.timeZone, when);
  $('countWhen').hidden = !!active.flight;
  $('countWhen').textContent = active.flight ? '' : place ? L.when(date, time, text(place.name)) : `${date}, ${time}`;
}

/* ---------- the row of countdowns ---------- */

const momentEls = new Map();

function buildMoments() {
  const list = $('moments');
  for (const m of milestones) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'moment';
    const title = document.createElement('span');
    title.className = 'moment-name';
    const left = document.createElement('span');
    left.className = 'moment-left';
    const route = document.createElement('span');
    route.className = 'itinerary';
    button.append(title, left, route);
    button.addEventListener('click', () => select(m, true));
    li.appendChild(button);
    list.appendChild(li);
    momentEls.set(m.id, { button, title, left });
  }
}

function renderMoments(now) {
  for (const m of milestones) {
    const { button, title, left } = momentEls.get(m.id);
    const diff = m.time - now.getTime();
    title.textContent = text(m.name);
    if (m.flight && button.lang !== lang) {
      button.lang = lang;
      const [from,to,dest,arrival] = m.flight;
      const row = button.lastElementChild;
      row.replaceChildren();
      for (const [code,id,t] of [[from,m.location,m.time],[to,dest,arrival]]) {
        const city = byId.get(id);
        if (!city) continue; // a place id in config/site.js that does not exist: skip rather than break the page
        const zone = city.timeZone;
        const d = new Date(t);
        const el = document.createElement('span');
        for (const value of [format(zone,d,{day:'numeric',month:'short',year:'numeric'}), code+'  '+clockTime(zone,d)]) {
          const line = document.createElement('span');
          line.textContent = value;
          el.append(line);
        }
        row.append(el);
      }
    }
    // The big countdown already says how long, and a flight's row carries its dates,
    // so the short "133 days" / "9 days ago" line appears only where neither does.
    left.textContent = m.flight || m === active ? '' : diff > 0 ? L.ahead(brief(diff)) : L.ago(brief(diff));
    left.hidden = !left.textContent;
    button.classList.toggle('is-past', diff <= 0);
    button.classList.toggle('is-active', m === active);
    button.setAttribute('aria-pressed', m === active ? 'true' : 'false');
  }
}

function select(m, fly) {
  if (m === active) {
    if (fly) globe.flyTo(m.location);
    return;
  }
  const count = $('count');
  count.classList.add('is-swapping');
  setTimeout(() => {
    active = m;
    const now = new Date();
    renderCount(now);
    renderMoments(now);
    count.classList.remove('is-swapping');
  }, 260);
  if (fly) globe.flyTo(m.location);
  momentEls.get(m.id).button.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}

/* ---------- the clock ---------- */

function tick() {
  const now = new Date();
  renderCount(now);
  renderMoments(now);
  renderWhereabouts(now);
  renderTrip(now);
}

/* ---------- text that only changes with the language ---------- */

const touch = window.matchMedia('(pointer: coarse)').matches;

function renderStatic() {
  document.documentElement.lang = lang;
  document.title = name ? `${name} · ${L.title}` : L.title;
  $('loaderText').textContent = L.loading;
  $('hint').textContent = touch ? L.hintTouch : L.hintMouse;
  $('whereabouts').title = L.recenter;
  $('globe').setAttribute('aria-label', L.globe);
  $('langs').setAttribute('aria-label', L.languages);
  $('momentsNav').setAttribute('aria-label', L.countdowns);
  for (const button of document.querySelectorAll('.lang')) {
    const on = button.dataset.lang === lang;
    button.classList.toggle('is-active', on);
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  globe.renamePlaces((loc) => text(loc.name));
  renderWeather();
  notify?.render();
}

function setLanguage(next) {
  if (!LANGUAGES[next] || next === lang) return;
  const layers = [$('count'), $('whereabouts'), $('trip'), $('momentsNav'), $('hint')];
  layers.forEach((el) => el.classList.add('is-swapping'));
  setTimeout(() => {
    lang = next;
    L = LANGUAGES[lang];
    $('countRest').dataset.key = '';
    renderStatic();
    tick();
    layers.forEach((el) => el.classList.remove('is-swapping'));
  }, 220);
}
for (const button of document.querySelectorAll('.lang')) {
  button.addEventListener('click', () => setLanguage(button.dataset.lang));
}

// The arrival notification: offered until the day after the flight home is due to land.
let notify = null;
const lastArrival = Math.max(0, ...milestones.map((m) => new Date(m.flight?.[3] || m.date).getTime()));
if (config.notify !== false && (emailLink || Date.now() < lastArrival + 864e5)) {
  notify = initNotify({ words: () => L.notify, initial: emailLink });
}

buildMoments();
renderStatic();
tick();

// Check the clock several times a second and redraw the moment the second changes.
// Every value is computed from the real time, so it cannot drift, even after the tab has been asleep.
let shownSecond = Math.floor(Date.now() / 1000);
setInterval(() => {
  const second = Math.floor(Date.now() / 1000);
  if (second !== shownSecond) {
    shownSecond = second;
    tick();
  }
}, 100);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  tick();
  loadWeather();
});

loadWeather();
setInterval(() => !document.hidden && loadWeather(), 15 * 60 * 1000);

/* ---------- a one-time hint ---------- */

const dismissHint = () => $('hint').classList.add('is-gone');
$('globe').addEventListener('pointerdown', dismissHint, { once: true });
$('globe').addEventListener('wheel', dismissHint, { once: true, passive: true });
setTimeout(dismissHint, 16000);

// On a slow connection the maps can take a while. The countdown does not need them,
// so show the words after a few seconds even if the globe is still on its way.
slowConnectionTimer = setTimeout(arrive, 7000);

// Test hooks: development and VITE_DEBUG=1 builds only.
if (import.meta.env.DEV || import.meta.env.VITE_DEBUG === '1') {
  window.homeward = globe;
  window.homeward.setLanguage = setLanguage;
}
