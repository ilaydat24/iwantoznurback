import * as THREE from 'three';
import {
  EARTH_VERT,
  EARTH_FRAG,
  AIR_VERT,
  AIR_FRAG,
  SKY_VERT,
  SKY_FRAG,
  STAR_VERT,
  STAR_FRAG,
  FLAT_VERT,
  ARC_VERT,
  MARK_FRAG,
  ARC_FRAG,
  SUN_FRAG,
  AURORA_FRAG,
  MOON_FRAG,
  METEOR_FRAG,
} from './shaders.js';
import dayUrl from '../assets/textures/earth-day-4k.jpg';
import nightUrl from '../assets/textures/earth-night-4k.jpg';
import dayDetailUrl from '../assets/textures/earth-day-8k.jpg';
import nightDetailUrl from '../assets/textures/earth-night-8k.jpg';
import auxUrl from '../assets/textures/earth-relief-land-clouds.jpg';
import moonUrl from '../assets/textures/moon.jpg';
import skyUrl from '../assets/textures/milkyway-4k.jpg';
import skyDetailUrl from '../assets/textures/milkyway-6k.jpg';

const DEG = Math.PI / 180;

/* Latitude / longitude to a point on a sphere that matches three's default sphere UVs. */
export function latLonToVec3(lat, lon, r = 1) {
  const phi = (90 - lat) * DEG;
  const theta = (lon + 180) * DEG;
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
}

/*
 * Where the Moon is overhead at a given moment, and how far away it is (in Earth radii).
 * A short form of the standard lunar theory: good to about a degree, which is ample here.
 */
function moonPosition(date) {
  const d = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 864e5; // days since J2000
  const L = (218.316 + 13.176396 * d) * DEG; // mean longitude
  const M = (134.963 + 13.064993 * d) * DEG; // mean anomaly
  const F = (93.272 + 13.22935 * d) * DEG; // distance from the ascending node
  const lon = L + 6.289 * DEG * Math.sin(M);
  const lat = 5.128 * DEG * Math.sin(F);
  const tilt = 23.439 * DEG; // tilt of the Earth's axis
  const rightAscension = Math.atan2(
    Math.sin(lon) * Math.cos(tilt) - Math.tan(lat) * Math.sin(tilt),
    Math.cos(lon),
  );
  const declination = Math.asin(
    Math.sin(lat) * Math.cos(tilt) + Math.cos(lat) * Math.sin(tilt) * Math.sin(lon),
  );
  const greenwich = (280.46061837 + 360.98564736629 * d) * DEG; // how far the Earth has turned
  return {
    direction: latLonToVec3(declination / DEG, (rightAscension - greenwich) / DEG, 1).normalize(),
    distance: (385001 - 20905 * Math.cos(M)) / 6371,
  };
}

/* Where the sun is overhead at a given moment (good to about a degree). */
function sunDirection(date) {
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = (date.getTime() - yearStart) / 864e5;
  const declination = -23.44 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365);
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  return latLonToVec3(declination, (12 - hours) * 15, 1).normalize();
}

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = THREE.MathUtils.clamp;

const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  premultipliedAlpha: true,
};

export function createGlobe({ canvas, labelLayer, config, placeName = (loc) => loc.name, onProgress, onLoaded, onReady }) {
  const look = config.appearance || {};
  // Test hooks (?static in the address, window.homeward) exist only in development and in
  // builds made with VITE_DEBUG=1; the published site carries none of them.
  const DEBUG = import.meta.env.DEV || import.meta.env.VITE_DEBUG === '1';
  const query = new URLSearchParams(location.search);
  const isStatic = DEBUG && query.has('static');
  const staticOpening = DEBUG && query.get('static') === 'opening';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000103, 1);
  const pixelRatioCap = Math.min(window.devicePixelRatio || 1, 2);
  let pixelRatio = pixelRatioCap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 1400);

  const signal = new THREE.Color(look.signal || '#4dffa6');
  const bone = new THREE.Color('#f2efe8');

  const uniforms = {
    time: { value: 0 },
    sunDir: { value: sunDirection(new Date()) },
    reveal: { value: 0 },
  };
  if (look.realSunlight === false) uniforms.sunDir.value.copy(latLonToVec3(12, -20, 1)).normalize();

  // Everything the page waits for before the opening starts is counted here.
  const manager = new THREE.LoadingManager();

  /* ---------- deep space ---------- */

  /*
   * The sky is made of real things: the Milky Way is the European Space Agency's Gaia map,
   * and the brightest stars are the 41,000 in ESA's Hipparcos catalogue, each at its true
   * place in that map with its true brightness and colour. How the whole sky is turned
   * behind the Earth, though, is composed like a film shot (see placeSky): it is the same
   * for every visit.
   */
  // Overall brightness of the sky: rises during the opening, and eases down a little in local daytime.
  const skyGain = { value: 0 };
  const skyExposure = { value: 1 };
  const space = new THREE.Group(); // everything infinitely far away; it travels with the camera
  const galaxy = new THREE.Group(); // holds the sky in galactic coordinates
  galaxy.matrixAutoUpdate = false;
  space.add(galaxy);
  scene.add(space);
  // Two sparse layers of faint foreground stars that shift against the sky as the camera moves: depth.
  const farStars = new THREE.Group();
  const midStars = new THREE.Group();
  const nearStars = new THREE.Group();
  const closeStars = new THREE.Group(); // a few specks near enough to pass by during the opening flight
  scene.add(farStars, midStars, nearStars, closeStars);

  /*
   * Where the galaxy sits, as seen by the resting camera: its bright centre is out of
   * frame, up and to the right, and its band falls diagonally behind the globe toward the
   * lower left.
   */
  (function placeSky() {
    const here = config.locations.find((l) => l.id === config.current) || config.locations[0];
    const forward = viewDirectionFor(here).negate(); // the way the resting camera looks
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward);
    const off = 68 * DEG; // how far out of the middle of the view the galaxy's centre rests
    const core = forward
      .clone()
      .multiplyScalar(Math.cos(off))
      .addScaledVector(right, Math.sin(off) * 0.8)
      .addScaledVector(up, Math.sin(off) * 0.6)
      .normalize();
    // A second point the band must pass through: a little below and left of the middle.
    const through = forward.clone().addScaledVector(right, -0.2).addScaledVector(up, -0.16).normalize();
    const pole = new THREE.Vector3().crossVectors(core, through).normalize();
    galaxy.matrix.makeBasis(core, new THREE.Vector3().crossVectors(pole, core), pole);
    galaxy.matrixWorldNeedsUpdate = true;
  })();

  const skyMap = new THREE.TextureLoader(manager).load(skyUrl);
  const dressSky = (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    // Always shown larger than life, so smaller copies would only cost memory.
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    return t;
  };
  const skyVivid = { value: 0.45 };
  const skyUniforms = { map: { value: dressSky(skyMap) }, gain: skyGain, exposure: skyExposure, vivid: skyVivid };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(600, 48, 24),
    new THREE.ShaderMaterial({ uniforms: skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false }),
  );
  skyDome.frustumCulled = false;
  galaxy.add(skyDome);

  const starUniforms = { time: uniforms.time, pixelRatio: { value: pixelRatio }, gain: skyGain };
  const starPoints = (attributes, group, shared = starUniforms) => {
    const g = new THREE.BufferGeometry();
    for (const [name, [array, width]] of Object.entries(attributes)) g.setAttribute(name, new THREE.BufferAttribute(array, width));
    const stars = new THREE.Points(
      g,
      new THREE.ShaderMaterial({ uniforms: shared, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, ...additive }),
    );
    stars.frustumCulled = false;
    group.add(stars);
    return stars;
  };

  // A star's colour from its measured colour index (B-V): blue-white giants to red ones.
  const STAR_COLOURS = [
    [-0.4, 0.61, 0.73, 1.0],
    [0.0, 0.8, 0.87, 1.0],
    [0.3, 0.98, 0.97, 1.0],
    [0.65, 1.0, 0.94, 0.84],
    [1.0, 1.0, 0.85, 0.67],
    [1.5, 1.0, 0.73, 0.5],
    [2.2, 1.0, 0.6, 0.4],
  ];
  const starColour = (bv) => {
    let i = 1;
    while (i < STAR_COLOURS.length - 1 && bv > STAR_COLOURS[i][0]) i++;
    const a = STAR_COLOURS[i - 1];
    const b = STAR_COLOURS[i];
    const k = clamp((bv - a[0]) / (b[0] - a[0]), 0, 1);
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
  };

  /* The real stars. `packed` holds six bytes per star: galactic longitude and latitude, magnitude, colour. */
  function buildCatalogue(packed) {
    const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    // Phones get the 16,000 brightest (to about magnitude 7), computers all of them.
    const count = Math.min(bytes.length / 6, coarse ? 16000 : 1e9);
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    const tint = new Float32Array(count * 3);
    const lookOf = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const l = (view.getUint16(i * 6, true) / 65536) * 2 * Math.PI;
      const b = (view.getInt16(i * 6 + 2, true) / 32767) * (Math.PI / 2);
      const mag = bytes[i * 6 + 4] / 24 - 2;
      const bv = bytes[i * 6 + 5] / 100 - 0.5;
      pos.set([Math.cos(b) * Math.cos(l) * 500, Math.cos(b) * Math.sin(l) * 500, Math.sin(b) * 500], i * 3);
      // Each magnitude is 2.5 times fainter than the last. Faint stars differ in brightness
      // only; bright ones also grow, as they do in a photograph.
      const flux = Math.pow(10, 0.2 * (4.2 - mag));
      size[i] = 1.6 + 1.6 * Math.pow(Math.max(0, flux - 0.3), 0.75);
      phase[i] = (i * 0.618034) % 4;
      const bright = 0.34 + 0.9 * Math.min(flux, 1);
      // Faint stars read as nearly white to the eye; colour shows as they brighten.
      const c = starColour(bv);
      const colour = 0.55 + 0.45 * Math.min(1, flux);
      tint.set([bright * (1 + (c[0] - 1) * colour), bright * (1 + (c[1] - 1) * colour), bright * (1 + (c[2] - 1) * colour)], i * 3);
      // The couple of dozen brightest get a faint glow and diffraction spikes. The spikes
      // come from the camera, not the star, so they all sit at the same angle.
      if (mag < 2.6) {
        const glow = clamp((2.6 - mag) / 3, 0.08, 0.6);
        const spikes = clamp((1.3 - mag) / 2.6, 0.001, 0.55);
        lookOf.set([spikes, glow, 0.42], i * 3);
      }
    }
    starPoints({ position: [pos, 3], size: [size, 1], phase: [phase, 1], tint: [tint, 3], look: [lookOf, 3] }, galaxy);
  }
  // The catalogue is a file of its own; the opening waits for it like it waits for the maps.
  manager.itemStart('stars');
  import('../data/stars.js')
    .then((m) => buildCatalogue(m.default))
    .catch((error) => console.warn('Star catalogue unavailable.', error))
    .finally(() => manager.itemEnd('stars'));

  /*
   * Added stars, for richness and depth: scattered purely at random over the whole sky
   * (no bands, no clusters, no pattern), small, mostly faint, in every star colour. The
   * brighter ones each get a look of their own: a soft glow, or fine spikes of varying strength.
   */
  function buildStars({ count, seed, group, near, far, bright, scale = 1 }) {
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    const tint = new Float32Array(count * 3);
    const lookOf = new Float32Array(count * 3);
    const v = new THREE.Vector3();
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < count; i++) {
      do {
        v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
      } while (v.lengthSq() > 1 || v.lengthSq() < 0.01);
      v.normalize().multiplyScalar(near + rnd() * (far - near));
      pos.set([v.x, v.y, v.z], i * 3);
      // A steep curve: a great many faint ones, very few bright.
      const m = Math.pow(rnd(), bright);
      size[i] = (1.15 + rnd() * 0.95 + m * 3.3) * scale;
      phase[i] = rnd() * 4;
      const b = 0.5 + rnd() * 0.6 + m * 0.6;
      const c = starColour(-0.35 + rnd() * 2.0);
      const colour = 0.45 + 0.55 * Math.min(1, m * 3 + rnd() * 0.5);
      tint.set([b * (1 + (c[0] - 1) * colour), b * (1 + (c[1] - 1) * colour), b * (1 + (c[2] - 1) * colour)], i * 3);
      if (m > 0.5) {
        const style = rnd();
        const strength = Math.min(1, (m - 0.5) * 2.2 + 0.2);
        lookOf.set([style < 0.35 ? 0.001 : strength * (0.3 + rnd() * 0.5), style < 0.35 ? strength * 0.8 : 0.2 + rnd() * 0.4, 0.42], i * 3);
      }
    }
    starPoints({ position: [pos, 3], size: [size, 1], phase: [phase, 1], tint: [tint, 3], look: [lookOf, 3] }, group);
  }
  buildStars({ count: coarse ? 9000 : 16000, seed: 11, group: farStars, near: 430, far: 480, bright: 6 });
  // A scattering of standouts: larger, brighter, each with its own glow or spikes. A handful are in view at a time.
  buildStars({ count: 150, seed: 77, group: farStars, near: 440, far: 470, bright: 0.9, scale: 1.75 });
  buildStars({ count: coarse ? 1200 : 2200, seed: 23, group: midStars, near: 270, far: 400, bright: 5 });
  buildStars({ count: coarse ? 450 : 800, seed: 5, group: nearStars, near: 165, far: 270, bright: 4 });
  buildStars({ count: coarse ? 140 : 260, seed: 41, group: closeStars, near: 50, far: 165, bright: 3, scale: 0.9 });

  // The sun itself, far off in the direction the light comes from.
  const sun = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({ uniforms: { gain: skyGain }, vertexShader: FLAT_VERT, fragmentShader: SUN_FRAG, ...additive }),
  );
  sun.scale.setScalar(120);
  scene.add(sun);

  /*
   * The Moon, at its real place in the sky and its real distance (about 60 Earth radii).
   * It is drawn twice its true size: at true size it would be a dozen pixels across.
   */
  const MOON_SCALE = 2;
  const moonMap = new THREE.TextureLoader().load(moonUrl);
  moonMap.format = THREE.RedFormat;
  const moonGeo = new THREE.SphereGeometry(0.2727 * MOON_SCALE, 48, 32);
  moonGeo.rotateY(-Math.PI / 2); // put the middle of the map on the face that looks at the Earth
  const moon = new THREE.Mesh(
    moonGeo,
    new THREE.ShaderMaterial({
      uniforms: { map: { value: moonMap }, sunDir: uniforms.sunDir, reveal: uniforms.reveal },
      vertexShader: EARTH_VERT,
      fragmentShader: MOON_FRAG,
    }),
  );
  const placeMoon = () => {
    const { direction, distance } = moonPosition(new Date());
    moon.position.copy(direction).multiplyScalar(distance);
    moon.lookAt(0, 0, 0); // the same face always turns to the Earth
  };
  placeMoon();
  scene.add(moon);

  /* Shooting stars: one thin streak, reused, appearing rarely and at random. */
  const meteorUniforms = { life: { value: 0 } };
  const meteor = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: meteorUniforms,
      vertexShader: FLAT_VERT,
      fragmentShader: METEOR_FRAG,
      side: THREE.DoubleSide,
      ...additive,
    }),
  );
  meteor.matrixAutoUpdate = false;
  meteor.frustumCulled = false;
  meteor.visible = false;
  scene.add(meteor);
  const shot = { until: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), start: 0, duration: 1, next: 0 };

  function launchMeteor() {
    // Start at a random point of the visible sky (mostly its upper part), 250 units from the camera.
    const pointAt = (x, y) =>
      new THREE.Vector3(x, y, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(250).add(camera.position);
    const x = (Math.random() * 2 - 1) * 0.85;
    const y = -0.15 + Math.random() * 1.05;
    // Meteors fall: mostly downward on screen, at a slant, crossing 6 to 16 percent of the view.
    const heading = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
    const reach = 0.12 + Math.random() * 0.2;
    shot.from.copy(pointAt(x, y));
    shot.to.copy(pointAt(x + (Math.cos(heading) * reach) / camera.aspect, y + Math.sin(heading) * reach));
    shot.start = clock;
    shot.duration = 0.45 + Math.random() * 0.75; // some quick, some lingering
    meteor.visible = true;
  }

  const mA = new THREE.Vector3();
  const mB = new THREE.Vector3();
  const mX = new THREE.Vector3();
  const mY = new THREE.Vector3();
  const mZ = new THREE.Vector3();
  function stepMeteor() {
    if (!meteor.visible) {
      if (!shot.next) shot.next = clock + 14 + Math.random() * 30;
      if (introDone && !reduceMotion && look.shootingStars !== false && clock > shot.next) launchMeteor();
      return;
    }
    const life = (clock - shot.start) / shot.duration;
    if (life >= 1) {
      meteor.visible = false;
      shot.next = clock + 25 + Math.random() * 65; // rare: about once a minute on average
      return;
    }
    meteorUniforms.life.value = life;
    // The head runs ahead; the tail follows a third of the path behind.
    mA.lerpVectors(shot.from, shot.to, Math.max(0, life * 1.15 - 0.35));
    mB.lerpVectors(shot.from, shot.to, Math.min(1, life * 1.15));
    mX.subVectors(mB, mA);
    const len = Math.max(mX.length(), 0.001);
    mX.divideScalar(len);
    mZ.subVectors(camera.position, mB).normalize();
    mY.crossVectors(mZ, mX).normalize();
    mZ.crossVectors(mX, mY);
    meteor.matrix.makeBasis(mX.clone().multiplyScalar(len), mY.clone().multiplyScalar(0.55), mZ);
    meteor.matrix.setPosition(mA.x + (mB.x - mA.x) / 2, mA.y + (mB.y - mA.y) / 2, mA.z + (mB.z - mA.z) / 2);
  }

  /* ---------- Earth ---------- */

  const loader = new THREE.TextureLoader(manager);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  // kind: 'color' (sRGB picture), 'gray' (one channel, a quarter of the memory) or 'data'.
  const dress = (t, kind) => {
    if (kind === 'color') t.colorSpace = THREE.SRGBColorSpace;
    if (kind === 'gray') t.format = THREE.RedFormat;
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = Math.min(16, maxAniso);
    return t;
  };
  const tex = (url, kind) => dress(loader.load(url), kind);

  const earthUniforms = {
    dayMap: { value: tex(dayUrl, 'color') },
    nightMap: { value: tex(nightUrl, 'gray') },
    auxMap: { value: tex(auxUrl, 'data') },
    dayTexel: { value: new THREE.Vector2(1 / 4096, 1 / 2048) },
    sunDir: uniforms.sunDir,
    cloudShift: { value: 0 },
    cloudAmount: { value: look.clouds === false ? 0 : 1 },
    nightGain: { value: 1 },
    reveal: uniforms.reveal,
  };
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(1, 256, 160),
    new THREE.ShaderMaterial({ uniforms: earthUniforms, vertexShader: EARTH_VERT, fragmentShader: EARTH_FRAG }),
  );
  scene.add(earth);

  const AIR_RADIUS = 1.022;
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(AIR_RADIUS, 128, 64),
      new THREE.ShaderMaterial({
        uniforms: {
          sunDir: uniforms.sunDir,
          reveal: uniforms.reveal,
          edge: { value: Math.sqrt(1 - 1 / (AIR_RADIUS * AIR_RADIUS)) },
        },
        vertexShader: AIR_VERT,
        fragmentShader: AIR_FRAG,
        side: THREE.BackSide,
        ...additive,
      }),
    ),
  );

  // Aurora around both magnetic poles (the northern one is in Arctic Canada, near 80.7 N, 72.7 W).
  if (look.aurora !== false) {
    const aurora = new THREE.Mesh(
      new THREE.SphereGeometry(1.017, 160, 96),
      new THREE.ShaderMaterial({
        uniforms: {
          sunDir: uniforms.sunDir,
          pole: { value: latLonToVec3(80.7, -72.7, 1).normalize() },
          time: uniforms.time,
          reveal: uniforms.reveal,
        },
        vertexShader: AIR_VERT,
        fragmentShader: AURORA_FRAG,
        side: THREE.DoubleSide,
        ...additive,
      }),
    );
    aurora.renderOrder = 1;
    scene.add(aurora);
  }

  /* ---------- places ---------- */

  const byId = new Map(config.locations.map((l) => [l.id, l]));
  const route = (config.route || []).filter((id) => byId.has(id));
  let currentStop = Number.isInteger(config.currentStop) ? config.currentStop : route.indexOf(config.current);
  if (currentStop < 0) currentStop = route.length - 1;
  const visitedIds = new Set(route.slice(0, currentStop));
  const plannedIds = new Set(route.slice(currentStop + 1));

  const markerGeo = new THREE.PlaneGeometry(1, 1);
  const markers = [];
  const places = [];

  for (const loc of config.locations) {
    const isCurrent = loc.id === config.current;
    const isHome = loc.id === config.home;
    const visited = visitedIds.has(loc.id);
    const state = isCurrent ? 'current' : isHome ? 'home' : visited ? 'visited' : plannedIds.has(loc.id) ? 'planned' : 'visited';
    const normal = latLonToVec3(loc.lat, loc.lon, 1).normalize();

    const mesh = new THREE.Mesh(
      markerGeo,
      new THREE.ShaderMaterial({
        uniforms: {
          color: { value: state === 'current' || state === 'visited' ? signal : bone },
          time: uniforms.time,
          pulse: { value: isCurrent ? 1 : 0 },
          strength: { value: isCurrent ? 1 : state === 'planned' ? 0.55 : 0.9 },
          reveal: uniforms.reveal,
        },
        vertexShader: FLAT_VERT,
        fragmentShader: MARK_FRAG,
        side: THREE.DoubleSide,
        ...additive,
      }),
    );
    mesh.position.copy(normal).multiplyScalar(1.004);
    mesh.lookAt(normal.clone().multiplyScalar(3));
    mesh.userData.base = isCurrent ? 0.2 : isHome ? 0.05 : 0.036;
    mesh.renderOrder = isCurrent ? 4 : 3;
    earth.add(mesh);
    markers.push(mesh);

    const el = document.createElement('div');
    el.className = `place place--${state}`;
    const label = document.createElement('span');
    label.className = 'place-name';
    label.textContent = placeName(loc);
    el.appendChild(label);
    labelLayer.appendChild(el);
    places.push({ loc, state, normal, el, x: 0, y: 0, front: false, shown: false });
  }

  /* ---------- journey lines: great-circle arcs lifted off the surface ---------- */

  const arcThin = { value: 1 };
  const arcs = [];
  for (let i = 0; i < route.length - 1; i++) {
    const a = byId.get(route[i]);
    const b = byId.get(route[i + 1]);
    if (!a || !b || a.id === b.id) continue;
    const va = latLonToVec3(a.lat, a.lon, 1).normalize();
    const vb = latLonToVec3(b.lat, b.lon, 1).normalize();
    const angle = va.angleTo(vb);
    const isPlanned = i >= currentStop;
    // Planned legs ride a little higher, so an out-and-back route reads as two lines.
    const lift = Math.min(0.34, 0.012 + angle * 0.13) * (isPlanned ? 1.3 : 1);
    const q = new THREE.Quaternion().setFromUnitVectors(va, vb);
    const steps = Math.max(12, Math.ceil(angle * 48));
    const pts = [];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const p = va.clone().applyQuaternion(new THREE.Quaternion().slerp(q, t));
      pts.push(p.multiplyScalar(1.004 + Math.sin(Math.PI * t) * lift));
    }
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps * 2, 0.0021, 6, false),
      new THREE.ShaderMaterial({
        uniforms: {
          color: { value: isPlanned ? bone : signal },
          time: uniforms.time,
          planned: { value: isPlanned ? 1 : 0 },
          dashes: { value: Math.max(3, Math.round(angle * 34)) },
          reveal: { value: 0 },
          thin: arcThin,
        },
        vertexShader: ARC_VERT,
        fragmentShader: ARC_FRAG,
        ...additive,
      }),
    );
    mesh.renderOrder = 2;
    earth.add(mesh);
    arcs.push({ mesh, order: i });
  }

  /* ---------- camera, turning and zooming ---------- */

  let zoomTarget = 4;
  let restDistance = 4;
  let minDistance = 1.5; // set in layout() from the map's resolution and the screen
  let maxDistance = 8;

  /* Wheel zoom sets a target distance; the camera glides to it instead of stepping. */
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 32 : 1;
      // Pinching on a trackpad arrives as wheel + ctrl, with small deltas.
      const k = e.ctrlKey ? 0.011 : 0.0016;
      const altitude = (zoomTarget - 1) * Math.exp(clamp(e.deltaY * unit, -240, 240) * k);
      zoomTarget = clamp(1 + altitude, minDistance, maxDistance);
      cancelTween();
    },
    { passive: false },
  );

  /*
   * Turning and pinching are handled here directly (no controls library), for two reasons:
   * the surface follows the pointer or finger at once, with no lag, and momentum after
   * release can be tuned separately for mouse and touch.
   */
  const orbit = new THREE.Spherical();
  const pointers = new Map(); // pointer id -> last position
  const spin = { theta: 0, phi: 0 }; // rotation gathered from input since the last frame
  const velocity = { theta: 0, phi: 0 }; // radians per second, carried on after release
  let pinchGap = 0;
  let lastMoveAt = 0;
  let lastPointerType = 'mouse';

  // How far the globe turns per pixel of movement. At 1.0 the surface stays exactly under
  // the pointer at any zoom; a touch more than that makes it feel light.
  function radiansPerPixel() {
    const d = camera.position.length();
    const exact = (Math.tan((camera.fov * DEG) / 2) * (d - 1)) / (height / 2);
    return exact * (lastPointerType === 'touch' ? 1.45 : 1.15);
  }

  let width = 1;
  let height = 1;
  let shiftX = 0;
  let shiftY = 0;

  function applyPixelRatio() {
    minDistance = closestSharpDistance();
    starUniforms.pixelRatio.value = pixelRatio;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
  }

  /*
   * Level of detail.
   *
   * The page starts on a 4k set of maps, which is quick to load and light on memory.
   * A device that can hold it then gets an 8k set (twice the detail in each direction):
   * computers shortly after the opening, phones and tablets only once the visitor zooms in.
   * The 8k files are decoded off the main thread and swapped in whole, so nothing flickers.
   * If the graphics memory runs out the page reloads once and stays on the 4k set.
   *
   * Going sharper than 8k would mean streaming map tiles for only the visible area
   * (for example NASA GIBS or another tile service) and drawing them over this globe.
   */
  let liteOnly = false;
  try {
    liteOnly = sessionStorage.getItem('homeward-lite') === '1';
  } catch {
    /* storage unavailable: carry on without the note */
  }
  // Who gets the 8k set: not phones (their memory is too tight to risk the tab being closed),
  // not visitors who asked their browser to save data, and not slow connections.
  const phone = coarse && Math.min(window.screen.width, window.screen.height) < 700;
  const roomy = !phone || (navigator.deviceMemory || 0) >= 8;
  const link = navigator.connection;
  const thrifty = !!link && (link.saveData || /(^|-)2g$|^3g$/.test(link.effectiveType || ''));
  const wantsDetail =
    look.detail === 'high' ||
    (look.detail !== 'standard' && !liteOnly && roomy && !thrifty && renderer.capabilities.maxTextureSize >= 8192);
  let detail = 'none'; // 'none' -> 'loading' -> 'ready'
  let mapWidth = 4096;

  function loadDetail() {
    if (!wantsDetail || detail !== 'none') return;
    detail = 'loading';
    const ua = navigator.userAgent;
    const safari = /^((?!chrome|android).)*safari/i.test(ua);
    const offThread = typeof createImageBitmap === 'function' && !safari;
    const load = (url, kind) =>
      new Promise((resolve, reject) => {
        if (offThread) {
          const bitmaps = new THREE.ImageBitmapLoader();
          bitmaps.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' });
          bitmaps.load(
            url,
            (bitmap) => {
              const t = new THREE.Texture(bitmap);
              t.flipY = false; // already flipped while decoding
              t.needsUpdate = true;
              resolve(dress(t, kind));
            },
            undefined,
            reject,
          );
        } else {
          new THREE.TextureLoader().load(url, (t) => resolve(dress(t, kind)), undefined, reject);
        }
      });
    Promise.all([load(dayDetailUrl, 'color'), load(nightDetailUrl, 'gray')])
      .then(([day, night]) => {
        // Send both to the graphics card first, then switch in a single frame.
        renderer.initTexture(day);
        renderer.initTexture(night);
        const old = [earthUniforms.dayMap.value, earthUniforms.nightMap.value];
        earthUniforms.dayMap.value = day;
        earthUniforms.nightMap.value = night;
        earthUniforms.dayTexel.value.set(1 / 8192, 1 / 4096);
        old.forEach((t) => t.dispose());
        mapWidth = 8192;
        detail = 'ready';
        minDistance = closestSharpDistance();
      })
      .catch((error) => {
        console.warn('Detailed maps unavailable; staying on the standard set.', error);
        detail = 'failed';
      });
    // The larger map of the Milky Way, on computers whose graphics card can hold it.
    if (!coarse && renderer.capabilities.maxTextureSize >= 6144) {
      load(skyDetailUrl, 'color')
        .then((t) => {
          dressSky(t);
          renderer.initTexture(t);
          const old = skyUniforms.map.value;
          skyUniforms.map.value = t;
          old.dispose();
        })
        .catch(() => {});
    }
  }

  // If the graphics context is lost (memory pressure, a driver reset), reload once on the
  // lighter maps. If it happens again in the same visit, fall back to the page without a globe.
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stop();
    let already = liteOnly;
    try {
      sessionStorage.setItem('homeward-lite', '1');
    } catch {
      already = true; // cannot leave a note, so do not risk a reload loop
    }
    if (already) document.body.classList.add('no-globe');
    else location.reload();
  });

  // The nearest the camera may come while the map still looks sharp: where one pixel of the
  // map would be stretched over about three of the screen (the shader's sharpening covers that much).
  function closestSharpDistance() {
    const mapPixel = (2 * Math.PI) / mapWidth; // size of one map pixel on the globe, in radians
    const stretch = 3.2;
    const altitude = (mapPixel * height * pixelRatio) / (2 * Math.tan((camera.fov * DEG) / 2) * stretch);
    return 1 + clamp(altitude, 0.22, 0.85);
  }

  function layout() {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    applyPixelRatio();
    camera.aspect = width / height;
    const portrait = width / height < 0.85;

    // How much of the frame the globe fills at rest, and where it sits.
    const halfV = Math.tan((camera.fov * DEG) / 2);
    const halfH = halfV * camera.aspect;
    // On wide screens the planet spans 82.5% of the screen's height. On upright phones and
    // tablets it takes the space between the top line and the countdown: up to 96% of the
    // width, but never so large that it runs under the numbers.
    const top = 58;
    const countTop = document.getElementById('count')?.getBoundingClientRect().top || 0;
    const room = (countTop > top + 80 && countTop < height ? countTop : height * 0.52) - top;
    const diameter = Math.min(width * 0.96, room * 1.05);
    const fill = portrait ? (diameter / height) * halfV : Math.min(halfV * 0.825, halfH * 0.536);
    const previousRest = restDistance;
    restDistance = Math.sqrt(1 + 1 / (fill * fill));
    maxDistance = restDistance * 1.6;
    minDistance = closestSharpDistance();
    if (Math.abs(zoomTarget - previousRest) < 0.01) zoomTarget = restDistance;
    zoomTarget = clamp(zoomTarget, minDistance, maxDistance);

    // Shift the picture without moving the orbit centre: right on wide screens, up on phones.
    shiftX = portrait ? 0 : -Math.round(width * (width / height > 1.25 ? 0.17 : 0.1));
    shiftY = portrait ? Math.round(height / 2 - (top + room / 2)) : Math.round(height * 0.02);
  }

  /* Pointer-driven depth: everything leans a little toward where the pointer is. */
  const afloat = new THREE.Vector2(); // how far the ambient drift has carried the camera, for star parallax
  const sway = new THREE.Vector2();
  const swayTarget = new THREE.Vector2();
  let hasMouse = false;
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      hasMouse = true;
      swayTarget.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => swayTarget.set(0, 0));

  const rootStyle = document.documentElement.style;
  let lastSwayX = 9;
  let lastSwayY = 9;

  let openingLag = 0; // how far the camera still has to travel in the opening
  const heading = new THREE.Vector3();
  function applySway(dt) {
    // The sky is infinitely far away, so it goes wherever the camera goes. The two foreground
    // layers hang back a little during the opening flight: the camera moves through them,
    // and they spread slowly outward from the point it is heading for.
    heading.copy(camera.position).normalize();
    space.position.copy(camera.position);
    farStars.position.copy(camera.position);
    midStars.position.copy(camera.position).addScaledVector(heading, -openingLag * 0.5);
    nearStars.position.copy(camera.position).addScaledVector(heading, -openingLag * 1.2);
    closeStars.position.copy(camera.position).addScaledVector(heading, -openingLag * 2.3);
    if (reduceMotion) return camera.setViewOffset(width, height, shiftX * settle, shiftY * settle, width, height);
    if (!hasMouse) {
      // No pointer (phones): a slow drift of its own, so the scene still breathes.
      swayTarget.set(Math.sin(clock * 0.11) * 0.55, Math.cos(clock * 0.083) * 0.45);
    }
    sway.lerp(swayTarget, 1 - Math.exp(-dt * 2.2));
    // The whole sky also turns very slowly on its own, so the scene is never quite still.
    const drift = clock * 0.0013;
    space.rotation.set(sway.y * 0.022, sway.x * 0.034 + drift, 0);
    farStars.rotation.set(sway.y * 0.028 + afloat.y * 0.2, sway.x * 0.042 + drift * 1.7 + afloat.x * 0.2, drift * 0.3);
    midStars.rotation.set(sway.y * 0.036 + afloat.y * 0.5, sway.x * 0.054 + drift * 2.8 + afloat.x * 0.5, -drift * 0.5);
    nearStars.rotation.set(sway.y * 0.05 + afloat.y * 0.9, sway.x * 0.078 + drift * 4.4 + afloat.x * 0.9, drift * 0.8);
    closeStars.rotation.set(sway.y * 0.07 + afloat.y * 1.3, sway.x * 0.1 + drift * 6.5 + afloat.x * 1.3, 0);
    camera.setViewOffset(
      width,
      height,
      shiftX * settle + sway.x * width * 0.008,
      shiftY * settle + sway.y * height * 0.008,
      width,
      height,
    );
    if (Math.abs(sway.x - lastSwayX) + Math.abs(sway.y - lastSwayY) > 0.002) {
      lastSwayX = sway.x;
      lastSwayY = sway.y;
      rootStyle.setProperty('--sx', sway.x.toFixed(3));
      rootStyle.setProperty('--sy', sway.y.toFixed(3));
    }
  }

  /* Camera moves */
  let tween = null;
  let lastTouch = -1e9;
  let clock = 0;

  function viewDirectionFor(loc) {
    // Look at the place almost straight on, from a touch nearer the equator so north stays comfortably up.
    return latLonToVec3(loc.lat * 0.95, loc.lon, 1).normalize();
  }

  function flyTo(id, { duration = 2.2, distance } = {}) {
    const loc = byId.get(id);
    if (!loc) return;
    // Name the place we are heading to for a few seconds.
    pinned = places.find((p) => p.loc.id === id) || null;
    pinnedUntil = clock + duration + 5;
    const from = camera.position.clone();
    const toDir = viewDirectionFor(loc);
    const toDist = distance ?? Math.min(camera.position.length(), restDistance);
    if (reduceMotion || isStatic) {
      camera.position.copy(toDir).multiplyScalar(toDist);
      camera.lookAt(0, 0, 0);
      zoomTarget = toDist;
      return;
    }
    const fromDir = from.clone().normalize();
    tween = {
      fromDir,
      fromDist: from.length(),
      q: new THREE.Quaternion().setFromUnitVectors(fromDir, toDir),
      toDist,
      start: clock,
      duration,
      ease: easeInOut,
    };
  }

  let settle = 1; // 0 = globe centred (start of the opening), 1 = globe in its resting place
  let skyReveal = 1;
  const identity = new THREE.Quaternion();

  /* ---------- the opening: in through the Milky Way to the Earth ---------- */

  let frameDt = 0;
  let openingPath = null;
  let skipOpening = false;
  let readySent = false;
  const turnQ = new THREE.Quaternion();

  /*
   * The pace of the whole opening, as one curve (0 to 1 over 0 to 1): a camera with weight.
   * It gathers way gently, travels at an even pace through the middle, and spends the last
   * third coming to rest. Everything that moves in the opening follows this one curve, so
   * the camera, the sky and the foreground stars read as a single motion.
   */
  const glide = (raw) => 1 - Math.pow(1 - Math.pow(raw, 1.15), 2);

  /*
   * Where the camera is at each moment of the opening (raw runs 0 to 1). It starts low
   * over the traveler's city, as near as the map stays sharp, and draws back to the
   * resting view. The city stays at one spot on the screen throughout: the spot where the
   * centre of the globe rests.
   */
  function openingPose(raw, out) {
    const { fromDir, q, ratio, toDist } = openingPath;
    // The camera holds over the city for the first half second, while the dark is still
    // parting, so the closest view is seen before it starts to recede.
    const u = glide(clamp((raw - 0.12) / 0.88, 0, 1));
    // Distance grows by an even proportion per moment, so the ground falls away at a
    // steady rate the eye reads as constant speed: no lurch at any point.
    const distance = toDist * Math.pow(ratio, 1 - u);
    return out.copy(fromDir).applyQuaternion(turnQ.identity().slerp(q, u)).multiplyScalar(distance);
  }

  /*
   * The opening begins in the dark, and the dark parts: see .veil in style.css. `open`
   * runs from 0 (black) to 1 (gone). The clearing is centred on the traveler's city, so the
   * first thing through the gap is a sliver of land and sea with the green light in the middle of it.
   */
  const veil = document.getElementById('veil');
  function setVeil(open) {
    if (!veil) return;
    if (open >= 1) {
      veil.hidden = true;
      return;
    }
    const x = width / 2 - shiftX;
    const y = height / 2 - shiftY;
    const reach = Math.max(y, height - y);
    // It widens as well as opens: a lens of light at first, the whole sky at the end.
    veil.style.setProperty('--veil-x', `${x.toFixed(1)}px`);
    veil.style.setProperty('--veil-y', `${y.toFixed(1)}px`);
    veil.style.setProperty('--veil-rx', `${(width * (0.75 + 2.6 * open)).toFixed(1)}px`);
    veil.style.setProperty('--veil-ry', `${Math.max(0.01, reach * 3.1 * open).toFixed(2)}px`);
    veil.hidden = false;
  }

  const hurry = () => {
    if (tween?.opening) skipOpening = true;
  };
  window.addEventListener('pointerdown', hurry, { passive: true });
  window.addEventListener('keydown', hurry);

  function stepTween() {
    let raw;
    if (tween.opening) {
      /*
       * The opening keeps its own time. If the device stalls for a moment (a large picture
       * being sent to the graphics card, a busy phone), the opening waits for it instead of
       * leaping ahead to catch up: a stall becomes a brief hold, never a jump. The first
       * few frames are drawn behind the black veil without the clock running, which is
       * when the pictures are sent to the graphics card.
       */
      if (isStatic) tween.elapsed = clock - tween.start;
      else if (tween.warm > 0) tween.warm--;
      else tween.elapsed += Math.min(frameDt, 0.06) * (skipOpening ? 4 : 1); // a tap or key press runs the rest four times faster
      raw = Math.min(1, tween.elapsed / tween.duration);
    } else {
      raw = Math.min(1, (clock - tween.start) / tween.duration);
    }
    const t = tween.ease(raw);
    const dir = tween.fromDir.clone().applyQuaternion(new THREE.Quaternion().slerp(tween.q, t));
    // Pull back a little mid-flight on long moves, like a camera crane.
    const crane = tween.lift ?? Math.sin(Math.PI * t) * Math.min(0.9, tween.q.angleTo(identity) * 0.28);
    const dist = THREE.MathUtils.lerp(tween.fromDist, tween.toDist, t) + crane;
    if (tween.opening) {
      // The opening follows its own path (see openingPose).
      openingPose(raw, camera.position);
      camera.lookAt(0, 0, 0);
      zoomTarget = tween.toDist;
      openingLag = camera.position.length() - tween.toDist;
      // The camera also unwinds a slight roll as it rises, the way a crane shot levels out.
      camera.rotateZ(openingPath.roll * (1 - glide(clamp((raw - 0.12) / 0.88, 0, 1))));
      // The veil holds for a breath and then parts, slowly at first and then with a long, soft finish.
      const v = clamp((raw - 0.05) / 0.33, 0, 1);
      setVeil(Math.pow(v * v * v * (v * (v * 6 - 15) + 10), 1.6));
      if (!readySent && raw >= 0.6) {
        readySent = true;
        onReady?.();
      }
      if (!introDone && raw >= 0.93) {
        introDone = true;
        introEnd = clock;
        lastTouch = clock;
      }
      if (raw >= 1) {
        openingLag = 0;
        setVeil(1);
        tween = null;
      }
      return;
    }
    camera.position.copy(dir).multiplyScalar(dist);
    camera.lookAt(0, 0, 0);
    zoomTarget = tween.toDist;
    if (raw >= 1) tween = null;
  }

  function cancelTween() {
    if (tween && !tween.locked) tween = null;
    lastTouch = clock;
  }

  /* Finding the place under the pointer */
  let hovered = null;
  let pinned = null;
  let pinnedUntil = 0;
  let downAt = null;

  function nearest(x, y, radius) {
    let best = null;
    let bestD = radius * radius;
    for (const p of places) {
      if (!p.front) continue;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    hovered = nearest(e.clientX, e.clientY, 26);
    canvas.style.cursor = hovered ? 'pointer' : '';
  });
  canvas.addEventListener('pointerleave', () => (hovered = null));
  canvas.addEventListener('pointerdown', (e) => {
    cancelTween();
    lastPointerType = e.pointerType;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer has already gone; nothing to hold on to */
    }
    velocity.theta = velocity.phi = 0;
    lastMoveAt = e.timeStamp;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchGap = Math.hypot(a.x - b.x, a.y - b.y);
    }
    downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  });

  canvas.addEventListener('pointermove', (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    last.x = e.clientX;
    last.y = e.clientY;
    const k = radiansPerPixel();
    // The time the movement happened, not the time it was handled: keeps momentum right on slow frames.
    const now = e.timeStamp;

    if (pointers.size === 1) {
      spin.theta -= dx * k;
      spin.phi -= dy * k;
      // Remember how fast the globe was moving, for the glide after release.
      const dt = Math.max(now - lastMoveAt, 6) / 1000;
      velocity.theta += ((-dx * k) / dt - velocity.theta) * 0.45;
      velocity.phi += ((-dy * k) / dt - velocity.phi) * 0.45;
    } else if (pointers.size === 2) {
      // Two fingers: the gap between them zooms, and moving them together turns.
      const [a, b] = [...pointers.values()];
      const gap = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchGap > 0 && gap > 0) {
        zoomTarget = clamp(1 + (zoomTarget - 1) * (pinchGap / gap), minDistance, maxDistance);
      }
      pinchGap = gap;
      spin.theta -= dx * k * 0.5;
      spin.phi -= dy * k * 0.5;
      velocity.theta = velocity.phi = 0;
    }
    lastMoveAt = now;
  });

  // iOS Safari would otherwise zoom the whole page on a pinch.
  for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, (e) => e.preventDefault());
  const release = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    pinchGap = 0;
    // A finger that paused before lifting should not send the globe gliding.
    if (e.timeStamp - lastMoveAt > 90) velocity.theta = velocity.phi = 0;
    lastTouch = clock;
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerup', (e) => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    const quick = performance.now() - downAt.t < 400;
    downAt = null;
    if (moved > 8 || !quick) return;
    const hit = nearest(e.clientX, e.clientY, e.pointerType === 'touch' ? 40 : 26);
    pinned = hit;
    pinnedUntil = clock + 4;
    if (hit) flyTo(hit.loc.id, { duration: 1.4 });
  });

  /* ---------- per-frame work ---------- */

  const tmp = new THREE.Vector3();
  let introDone = false;
  let introEnd = 0;

  function updatePlaces() {
    const cam = camera.position;
    const dist = cam.length();
    const close = dist < restDistance * 0.72;
    const zoomScale = clamp((dist - 1) / (restDistance - 1), 0.1, 1.25);
    arcThin.value = clamp(zoomScale, 0.12, 1);
    for (let i = 0; i < places.length; i++) {
      const p = places[i];
      // During the opening the lights grow in as the planet settles, rather than hanging on a far-off dot.
      markers[i].scale.setScalar(Math.max(1e-4, markers[i].userData.base * (0.25 + 0.75 * zoomScale) * settle));

      // On the near side of the globe, with a little margin at the edge.
      p.front = p.normal.dot(cam) - 1 > 0.02 * dist;
      tmp.copy(p.normal).multiplyScalar(1.004).project(camera);
      p.x = (tmp.x * 0.5 + 0.5) * width;
      p.y = (-tmp.y * 0.5 + 0.5) * height;

      const wanted =
        introDone && p.front && (p.state === 'current' || p === hovered || (p === pinned && clock < pinnedUntil) || close);
      if (wanted !== p.shown) {
        p.shown = wanted;
        p.el.classList.toggle('is-shown', wanted);
      }
      if (p.front) p.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
    }
  }

  // If frames run slow, render fewer pixels rather than stutter.
  let slowFrames = 0;
  let fastFrames = 0;
  function watchPerformance(dt) {
    if (dt > 0.034) slowFrames++;
    else fastFrames++;
    if (slowFrames + fastFrames < 90) return;
    if (slowFrames > 45 && pixelRatio > 1) {
      pixelRatio = Math.max(1, pixelRatio - 0.25);
      applyPixelRatio();
    }
    // And step back up once every frame in the sample was comfortably fast.
    if (fastFrames === 90 && pixelRatio < pixelRatioCap && dt < 0.021) {
      pixelRatio = Math.min(pixelRatioCap, pixelRatio + 0.25);
      applyPixelRatio();
    }
    slowFrames = fastFrames = 0;
  }

  let previous = 0;
  function frame(seconds) {
    const dt = clamp(seconds - previous, 0, 0.1);
    frameDt = dt;
    previous = seconds;
    clock = seconds;
    uniforms.time.value = seconds;
    earthUniforms.cloudShift.value = (seconds * 0.00035) % 1;

    if (tween) {
      stepTween();
      velocity.theta = velocity.phi = 0;
    } else {
      orbit.setFromVector3(camera.position);
      // Glide toward the zoom target; follow a pinch almost at once.
      const rate = pointers.size >= 2 ? 34 : 7.5;
      orbit.radius += (zoomTarget - orbit.radius) * (1 - Math.exp(-dt * rate));

      if (pointers.size) {
        orbit.theta += spin.theta;
        orbit.phi += spin.phi;
      } else {
        // Momentum: touch glides a little longer than a mouse.
        velocity.theta = clamp(velocity.theta, -5.5, 5.5);
        velocity.phi = clamp(velocity.phi, -5.5, 5.5);
        orbit.theta += velocity.theta * dt;
        orbit.phi += velocity.phi * dt;
        const friction = Math.exp(-dt * (lastPointerType === 'touch' ? 2.5 : 3.4));
        velocity.theta *= friction;
        velocity.phi *= friction;
        // Ambient drift. A few seconds after the last input the camera begins to float around
        // where it was left: about fifteen degrees side to side, five up and down, a breath
        // in and out, over about a minute and a half. The sky turns with it. It eases in,
        // never travels far, and stops the instant the visitor touches anything.
        const idleFor = clock - lastTouch;
        const WAIT = 2.5;
        if (introDone && idleFor > WAIT && !reduceMotion && look.idleDrift !== false) {
          const k = Math.min(1, (idleFor - WAIT) / 7);
          const ease = k * k * (3 - 2 * k);
          const t = idleFor - WAIT;
          const w = (2 * Math.PI) / 84;
          const dTheta = 0.27 * w * Math.cos(w * t) * dt * ease;
          const dPhi = 0.095 * w * 0.63 * Math.cos(w * 0.63 * t + 1) * dt * ease;
          orbit.theta += dTheta;
          orbit.phi += dPhi;
          // The nearer star layers slide a little further than the far sky: that difference is depth.
          afloat.x += dTheta;
          afloat.y += dPhi;
          zoomTarget = clamp(zoomTarget * (1 + 0.055 * w * 0.41 * Math.cos(w * 0.41 * t) * dt * ease), minDistance, maxDistance);
          // If the globe was left turned away from the traveler, come back, unhurried.
          if (idleFor > 45 + WAIT && hereNormal.dot(tmp.copy(camera.position).normalize()) < 0.45) {
            flyTo(config.current, { duration: 7, distance: restDistance });
          }
        }
      }
      spin.theta = spin.phi = 0;

      // Pole to pole, and all the way round.
      const limit = 0.04;
      if (orbit.phi < limit || orbit.phi > Math.PI - limit) velocity.phi = 0;
      orbit.phi = clamp(orbit.phi, limit, Math.PI - limit);
      camera.position.setFromSpherical(orbit);
      camera.lookAt(0, 0, 0);
    }

    // Local day or night where the traveler is: eases the sky and the night-side glow.
    daylight += (daylightTarget - daylight) * (1 - Math.exp(-dt * 0.8));
    skyGain.value = skyReveal * THREE.MathUtils.lerp(1.28, 0.84, daylight);
    earthUniforms.nightGain.value = THREE.MathUtils.lerp(1.3, 1.0, daylight);
    if (Math.abs(daylight - shownDaylight) > 0.004) {
      shownDaylight = daylight;
      rootStyle.setProperty('--day', daylight.toFixed(3));
    }

    applySway(dt);
    sun.position.copy(uniforms.sunDir.value).multiplyScalar(500).add(camera.position); // infinitely far: it travels with the camera
    sun.quaternion.copy(camera.quaternion);
    stepMeteor();

    // The lines draw themselves in order once the globe has arrived.
    if (introDone) {
      for (const a of arcs) {
        const u = a.mesh.material.uniforms.reveal;
        if (u.value < 1) u.value = reduceMotion ? 1 : clamp((clock - introEnd - a.order * 0.22) / 1.1, 0, 1);
      }
    }

    updatePlaces();
    renderer.render(scene, camera);
    if (introDone && !isStatic && !(coarse && document.body.classList.contains('notify-editing'))) watchPerformance(dt);

    // Ask for the detailed maps: at once on computers, on first zoom-in on touch devices.
    // Never during the opening: sending an 8k picture to the graphics card can hold a frame.
    if (introDone && !tween && clock - introEnd > 1.5 && detail === 'none' && wantsDetail) {
      if (look.detail === 'high' || !coarse || zoomTarget < restDistance * 0.8) loadDetail();
    }
  }

  let raf = 0;
  let running = false;
  let t0 = performance.now();
  let pausedAt = 0;

  let tick = 0;
  let lastEditingFrame = 0;
  function loop() {
    raf = requestAnimationFrame(loop);
    // Leave most of the mobile GPU budget to the keyboard and editable field.
    // The background still drifts softly and normal frame rate returns on close.
    const now = performance.now();
    if (introDone && coarse && document.body.classList.contains('notify-editing')) {
      if (now - lastEditingFrame < 100) return;
      lastEditingFrame = now;
    }
    // Nobody has touched the page for a while and nothing fast is happening: draw every
    // other frame. The slow drift looks the same, and the device does half the work.
    const resting = introDone && !tween && !meteor.visible && !pointers.size && clock - lastTouch > 12;
    if (resting && tick++ % 2) return;
    frame((now - t0) / 1000);
  }
  function start() {
    if (running || isStatic) return;
    running = true;
    // The clock starts when drawing starts, not when the page began loading,
    // so the opening always plays from its first frame.
    if (pausedAt) t0 += performance.now() - pausedAt;
    else t0 = performance.now();
    loop();
  }
  function stop() {
    if (!running) return;
    running = false;
    pausedAt = performance.now();
    cancelAnimationFrame(raf);
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : loaded && start()));

  // How high the sun is where the traveler is right now: 0 = night, 1 = full day.
  const here = byId.get(config.current);
  const hereNormal = here ? latLonToVec3(here.lat, here.lon, 1).normalize() : new THREE.Vector3(0, 1, 0);
  const measureDaylight = () => {
    const h = hereNormal.dot(uniforms.sunDir.value);
    const k = clamp((h + 0.12) / 0.34, 0, 1);
    return k * k * (3 - 2 * k);
  };
  let daylightTarget = measureDaylight();
  let daylight = daylightTarget;
  let shownDaylight = -1;

  // Twice a minute: move the sun and the Moon to where they now are.
  setInterval(() => {
    if (look.realSunlight !== false) {
      uniforms.sunDir.value.copy(sunDirection(new Date()));
      daylightTarget = measureDaylight();
      placeMoon();
    }
  }, 30000);

  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 250));
  layout();
  zoomTarget = restDistance;

  /*
   * Opening: four and a half seconds, one unbroken camera move, outward.
   *   0.0 to 0.3 s  black.
   *   0.2 to 1.7 s  the dark parts from the middle: a hairline, a lens, the whole frame.
   *                 Through it: the ground from low over the traveler's city, the green
   *                 light pulsing at the centre of the clearing.
   *   0.5 to 4.5 s  the camera draws back at an even, weighty pace and levels a slight
   *                 roll; coast, continent, then the curve of the planet and the stars
   *                 behind it come into frame.
   *   2.7 s         the words begin to arrive.
   *   3.0 to 4.5 s  a long coming to rest in the resting view.
   * A tap, click or key press runs the remainder four times faster.
   */
  function intro() {
    const loc = byId.get(config.current) || config.locations[0];
    const toDir = viewDirectionFor(loc);
    if (reduceMotion || (isStatic && !staticOpening)) {
      camera.position.copy(toDir).multiplyScalar(restDistance);
      camera.lookAt(0, 0, 0);
      uniforms.reveal.value = 1;
      introDone = true;
      introEnd = isStatic ? -10 : clock;
      for (const a of arcs) a.mesh.material.uniforms.reveal.value = 1;
      onReady?.();
      return;
    }
    // Start straight above the city, as low as the map now in memory stays sharp.
    const fromDir = latLonToVec3(loc.lat, loc.lon, 1).normalize();
    const fromDist = clamp(closestSharpDistance() * 1.03, 1.25, restDistance * 0.5);
    openingPath = {
      fromDir,
      q: new THREE.Quaternion().setFromUnitVectors(fromDir, toDir),
      ratio: fromDist / restDistance,
      roll: 0.13,
      toDist: restDistance,
    };
    openingPose(0, camera.position);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    skyReveal = 1;
    setVeil(0);
    uniforms.reveal.value = 1;
    tween = {
      fromDir,
      fromDist,
      q: openingPath.q,
      toDist: restDistance,
      start: clock,
      elapsed: 0,
      warm: 3,
      duration: 4.5,
      ease: (t) => t,
      opening: true,
      locked: true,
    };
  }

  let loaded = false;
  manager.onProgress = (_url, done, total) => onProgress?.(done / total);
  manager.onLoad = () => {
    loaded = true;
    // Upload textures before the first visible frame to avoid a hitch mid-flight.
    renderer.compile(scene, camera);
    const begin = () => {
      if (begun) return;
      begun = true;
      layout(); // the words are in place by now, so the planet can be sized around them
      onLoaded?.();
      start();
      intro();
    };
    /*
     * The opening starts close to the ground, where the 8k map is what makes it sharp. On
     * computers that will use that map anyway, fetch it now and begin when it is in. If it
     * has not arrived within five seconds, begin on the 4k map from a little higher up.
     */
    const closeUp = !reduceMotion && (!isStatic || staticOpening) && !coarse && wantsDetail && look.detail !== 'standard';
    if (!closeUp) return begin();
    loadDetail();
    const waitedSince = performance.now();
    const check = () => {
      if (detail === 'loading' && performance.now() - waitedSince < 5000) return setTimeout(check, 60);
      begin();
    };
    check();
  };
  let begun = false;
  manager.onError = (url) => console.error(`Could not load ${url}`);

  const api = {
    flyTo,
    recenter: () => flyTo(config.current, { distance: restDistance }),
    /* Rewrite the names on the globe, e.g. after a language change. */
    renamePlaces(nameOf) {
      for (const p of places) p.el.firstChild.textContent = nameOf(p.loc);
    },
  };
  if (DEBUG) {
    // For still captures and automated checks.
    api.renderStill = (seconds = 20) => frame(seconds);
    Object.defineProperty(api, 'cameraPosition', { get: () => camera.position.toArray() });
    Object.defineProperty(api, 'detail', { get: () => detail });
    // Where a point of the sky (galactic longitude and latitude, degrees) sits in the scene, and where the sun is.
    api.skyAt = (l, b) => new THREE.Vector3(Math.cos(b * DEG) * Math.cos(l * DEG), Math.cos(b * DEG) * Math.sin(l * DEG), Math.sin(b * DEG)).applyMatrix4(galaxy.matrix).toArray();
    api.sunAt = () => uniforms.sunDir.value.toArray();
    api.starCount = () => galaxy.children.reduce((n, c) => n + (c.isPoints ? c.geometry.attributes.position.count : 0), 0);
    api.lookFrom = (lat, lon, distance = restDistance) => {
      camera.position.copy(latLonToVec3(lat, lon, distance));
      camera.lookAt(0, 0, 0);
      zoomTarget = distance;
    };
    api.lookAtMoon = () => {
      // Stand on the far side of the Earth from the Moon, a little off the line, so it shows beside the planet.
      const away = moon.position.clone().normalize().negate().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.4);
      camera.position.copy(away).multiplyScalar(restDistance);
      camera.lookAt(0, 0, 0);
      zoomTarget = restDistance;
      camera.updateMatrixWorld();
      const at = moon.position.clone().project(camera);
      return [(at.x * 0.5 + 0.5) * width, (-at.y * 0.5 + 0.5) * height];
    };
    api.meteor = () => {
      launchMeteor();
      const at = shot.from.clone().lerp(shot.to, 0.5).project(camera);
      return [(at.x * 0.5 + 0.5) * width, (-at.y * 0.5 + 0.5) * height, shot.duration];
    };
  }
  return api;
}
