/* All GLSL lives here, so the scene code in globe.js stays readable. */

const SURFACE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vUv = uv;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const EARTH_VERT = SURFACE_VERT;

/*
 * dayMap    NASA Blue Marble (4k, or 8k once the detailed set has loaded)
 * nightMap  NASA city lights, one channel (4k or 8k)
 * auxMap    r = terrain height, g = land mask, b = cloud cover
 */
export const EARTH_FRAG = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform sampler2D auxMap;
  uniform vec3 sunDir;
  uniform float cloudShift;
  uniform float cloudAmount;
  uniform float nightGain;
  uniform float reveal;
  uniform vec2 dayTexel; // 1 / size of dayMap, in pixels
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  // Tilt the surface normal by the terrain height, so mountains catch the light.
  vec3 reliefNormal(vec3 N, float scale) {
    vec2 dx = dFdx(vUv);
    vec2 dy = dFdy(vUv);
    // Sample a little wider than one pixel: it smooths the steps in the height data.
    float hx = texture2D(auxMap, vUv + dx * 1.5).r - texture2D(auxMap, vUv - dx * 1.5).r;
    float hy = texture2D(auxMap, vUv + dy * 1.5).r - texture2D(auxMap, vUv - dy * 1.5).r;
    vec3 sx = dFdx(vPosW);
    vec3 sy = dFdy(vPosW);
    vec3 r1 = cross(sy, N);
    vec3 r2 = cross(N, sx);
    float det = dot(sx, r1);
    vec3 grad = sign(det) * (hx * r1 + hy * r2) * scale;
    return normalize(abs(det) * N - grad);
  }

  float grain(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec3 s = vec3(7.0, 157.0, 113.0);
    vec4 h = vec4(0.0, s.yz, s.y + s.z) + dot(i, s);
    vec4 a = fract(sin(h) * 43758.5453);
    vec4 b = fract(sin(h + s.x) * 43758.5453);
    vec4 m = mix(a, b, f.x);
    return mix(mix(m.x, m.y, f.y), mix(m.z, m.w, f.y), f.z);
  }

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    float ndv = max(dot(N, V), 0.0);
    float ndl = dot(N, sunDir);

    vec3 aux = texture2D(auxMap, vUv).rgb;
    float land = aux.g;
    vec2 cloudUv = vec2(vUv.x + cloudShift, vUv.y);
    float cover = texture2D(auxMap, cloudUv).b;
    // The cloud map is only 4k, so its edges are soft. Fine wisps are carved into them here,
    // which keeps cloud edges crisp at any zoom and lets more of the sharp ground show through.
    vec3 cq = normalize(vPosW);
    float wisp = grain(cq * 240.0) * 0.5 + grain(cq * 610.0) * 0.3 + grain(cq * 1500.0) * 0.2;
    float cloud = smoothstep(0.3, 0.92, cover + (wisp - 0.5) * 0.34 * smoothstep(0.08, 0.45, cover)) * cloudAmount;
    // The same clouds, nudged toward the sun: where their shadow falls.
    float shade = smoothstep(0.24, 0.95, texture2D(auxMap, cloudUv + vec2(0.003, 0.0012)).b) * cloudAmount;

    // Sunlight reddens as it passes through more air near the edge of day.
    vec3 sunCol = mix(vec3(1.0, 0.46, 0.2), vec3(1.0, 0.97, 0.93), smoothstep(-0.02, 0.34, ndl));
    float day = smoothstep(-0.1, 0.2, ndl);

    // The -0.6 picks a slightly finer copy of the map than the default, which reads as crisper.
    vec3 albedo = texture2D(dayMap, vUv, -0.6).rgb;

    // Level of detail. "close" rises from 0 to 1 as one pixel of the map starts to cover
    // more than one pixel of the screen, i.e. as the camera gets nearer than the map can resolve.
    float texelsPerPixel = max(length(dFdx(vUv) / dayTexel), length(dFdy(vUv) / dayTexel));
    float close = smoothstep(1.15, 0.3, texelsPerPixel);
    // Restore edge contrast (an unsharp mask): gently always, more as the map is stretched.
    vec3 around = (
      texture2D(dayMap, vUv + vec2(dayTexel.x, 0.0), -0.6).rgb + texture2D(dayMap, vUv - vec2(dayTexel.x, 0.0), -0.6).rgb +
      texture2D(dayMap, vUv + vec2(0.0, dayTexel.y), -0.6).rgb + texture2D(dayMap, vUv - vec2(0.0, dayTexel.y), -0.6).rgb) * 0.25;
    albedo = max(albedo + (albedo - around) * (0.45 + close * 0.7), 0.0);
    if (close > 0.0) {
      // A trace of fine natural variation on land, so close views do not look airbrushed.
      vec3 q = normalize(vPosW);
      float fine = grain(q * 900.0) * 0.6 + grain(q * 2300.0) * 0.4;
      albedo *= 1.0 + (fine - 0.5) * 0.14 * close * land;
    }
    vec3 Nr = reliefNormal(N, 0.0035);
    // Relief only shapes light that is already there; it never darkens flat ground.
    // It fades out up close, where the height data is too coarse and would show as steps.
    float relief = clamp(dot(Nr, sunDir) - ndl, -0.22, 0.22) * land * smoothstep(-0.05, 0.25, ndl) * (1.0 - close * 0.85);
    float diffuse = max(ndl + relief, 0.0);

    vec3 dayCol = albedo * sunCol * diffuse * 1.5 * (1.0 - shade * 0.42);

    // Sun glint: tight on open water, none on land.
    vec3 H = normalize(sunDir + V);
    float glint = pow(max(dot(N, H), 0.0), 260.0) * 0.13 + pow(max(dot(N, H), 0.0), 36.0) * 0.045;
    dayCol += sunCol * glint * (1.0 - land) * (1.0 - cloud) * step(0.0, ndl);

    // Night: city lights, dimmed under cloud, over a faintly moonlit surface.
    float glow = texture2D(nightMap, vUv).r;
    // Warm sodium-lamp colour, running toward pale yellow only in the brightest city centres.
    vec3 lights = mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.86, 0.62), glow) * pow(glow, 1.25) * 2.1 * (1.0 - cloud * 0.8);
    // Lights come on through dusk: from sunset until the sun is about seven degrees down.
    lights *= smoothstep(0.03, -0.13, ndl);
    vec3 nightCol = (lights + albedo * vec3(0.012, 0.018, 0.034)) * nightGain;

    vec3 col = mix(nightCol, dayCol, day);

    // Clouds sit on top and take the same light.
    vec3 cloudCol = sunCol * (0.05 + max(ndl, 0.0) * 1.15) * day + vec3(0.008, 0.012, 0.022);
    col = mix(col, cloudCol, cloud * 0.74);

    // Air between the camera and the ground: a thin blue veil that thickens toward the edge.
    float air = pow(1.0 - ndv, 3.6);
    vec3 airCol = vec3(0.2, 0.42, 0.95) * (0.02 + 0.98 * smoothstep(-0.18, 0.3, ndl));
    col = mix(col, airCol, air * 0.6);

    // Soft shoulder, so bright cloud tops never clip to flat white.
    col = 1.0 - exp(-col * 1.35);

    gl_FragColor = vec4(col * reveal, 1.0);
    #include <colorspace_fragment>
  }
`;

/* A hair-thin line of air just outside the edge of the planet, on the sunlit side only. */
export const AIR_VERT = SURFACE_VERT;
export const AIR_FRAG = /* glsl */ `
  uniform vec3 sunDir;
  uniform float reveal;
  uniform float edge;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    float t = clamp(-dot(N, V) / edge, 0.0, 1.0);
    float rim = pow(t, 2.6);
    float lit = smoothstep(-0.2, 0.35, dot(N, sunDir));
    float a = rim * lit * 0.5 * reveal;
    gl_FragColor = vec4(vec3(0.26, 0.5, 1.0) * a, a);
    #include <colorspace_fragment>
  }
`;

export const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/*
 * The Milky Way: the European Space Agency's Gaia map of the whole sky (1.8 billion measured
 * stars), in galactic coordinates. The direction of each pixel is turned into a place on that
 * map here, so there is no seam and no pinching at the poles.
 */
export const SKY_FRAG = /* glsl */ `
  uniform sampler2D map;
  uniform float gain;     // overall brightness: rises in the opening, eases with local daylight
  uniform float exposure; // 1 at rest; higher while travelling, like a camera opened up for the dark
  uniform float vivid;    // how much of the map's own colour shows: full in the opening, quieter at rest
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float l = atan(d.y, d.x);
    float b = asin(clamp(d.z, -1.0, 1.0));
    vec3 c = texture2D(map, vec2(0.5 - l / 6.28318530718, 0.5 + b / 3.14159265359)).rgb;
    // The galaxy's centre is hundreds of times brighter than its outer band. Compress that
    // range the way an eye or a camera does, so the faint band shows and the centre never glares.
    c = c / (c + 0.3) * 1.3;
    float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = max(vec3(0.0), mix(vec3(grey) * vec3(0.94, 1.0, 1.1), c, vivid));
    vec3 col = vec3(0.0006, 0.0008, 0.002) + c * 0.17 * exposure;
    gl_FragColor = vec4(col * gain, 1.0);
    #include <colorspace_fragment>
  }
`;

/*
 * Stars. Each one carries its own size, colour, and "look": how much of a glow and how strong
 * a set of diffraction spikes it has, and the angle those spikes sit at. Faint stars are plain
 * points; the look only matters for the bright few, as in a real photograph.
 */
export const STAR_VERT = /* glsl */ `
  attribute float size;
  attribute float phase;
  attribute vec3 tint;
  attribute vec3 look; // x: spikes 0..1, y: halo 0..1, z: spike angle in radians
  uniform float time;
  uniform float pixelRatio;
  varying vec3 vTint;
  varying vec3 vLook;
  varying float vShimmer;
  void main() {
    vTint = tint;
    vLook = look;
    // A slow, uneven shimmer, each star at its own pace, so the field is never frozen.
    vShimmer = 0.84 + 0.16 * sin(time * (0.7 + phase * 0.45) + phase * 6.2831);
    float feature = max(look.x, look.y);
    gl_PointSize = max(1.0, size * pixelRatio) * (1.0 + feature * 3.4);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const STAR_FRAG = /* glsl */ `
  uniform float gain;
  varying vec3 vTint;
  varying vec3 vLook;
  varying float vShimmer;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float d = length(p);
    float feature = max(vLook.x, vLook.y);
    // A plain star: a tight point.
    float point = smoothstep(1.0, 0.0, d);
    point = point * point * point;
    // A bright star: small hard core, a soft halo, and spikes at this star's own angle.
    float c = cos(vLook.z);
    float s = sin(vLook.z);
    vec2 r = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    float core = smoothstep(0.2, 0.0, d);
    float halo = exp(-d * 6.5) * 0.3 * vLook.y;
    float fade = smoothstep(1.0, 0.05, d);
    float spikes = (exp(-abs(r.x) * 36.0) * exp(-abs(r.y) * 2.2) + exp(-abs(r.y) * 36.0) * exp(-abs(r.x) * 2.2)) * fade * vLook.x * 0.9;
    float a = mix(point, core + halo + spikes, step(0.001, feature)) * vShimmer * gain;
    // The core of a bright star burns toward white whatever its colour.
    vec3 col = mix(vTint, vec3(1.0), core * 0.5 * step(0.001, feature));
    gl_FragColor = vec4(col * a, a);
    #include <colorspace_fragment>
  }
`;

export const FLAT_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const ARC_VERT = /* glsl */ `
  uniform float thin; // 1 at rest, smaller as the camera comes closer
  varying vec2 vUv;
  void main() {
    vUv = uv;
    // A tube's normals point straight out from its centre line, so this narrows it in place.
    vec3 p = position - normal * (0.0021 * (1.0 - thin));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

export const MARK_FRAG = /* glsl */ `
  uniform vec3 color;
  uniform float time;
  uniform float pulse;   // 1 = the live location, 0 = a quiet dot
  uniform float strength;
  uniform float reveal;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float coreR = mix(0.34, 0.12, pulse);
    float core = smoothstep(coreR, coreR * 0.55, d);
    float glow = exp(-d * mix(4.0, 7.0, pulse)) * mix(0.55, 0.9, pulse);
    float breathe = 0.8 + 0.2 * sin(time * 2.1);
    float rings = 0.0;
    for (int i = 0; i < 2; i++) {
      float p = fract(time * 0.34 + float(i) * 0.5);
      float r = mix(0.14, 0.96, p);
      rings += smoothstep(0.03, 0.0, abs(d - r)) * pow(1.0 - p, 1.6);
    }
    float a = core + glow * mix(1.0, breathe, pulse) + rings * pulse * 0.85;
    a *= smoothstep(1.0, 0.86, d) * strength * reveal;
    vec3 col = mix(color, vec3(1.0), core * 0.55);
    gl_FragColor = vec4(col * a, a);
    #include <colorspace_fragment>
  }
`;

export const ARC_FRAG = /* glsl */ `
  uniform vec3 color;
  uniform float time;
  uniform float planned;
  uniform float dashes;
  uniform float reveal;
  varying vec2 vUv;
  void main() {
    float ends = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.96, vUv.x);
    float drawn = step(vUv.x, reveal * 1.02);
    float dash = smoothstep(0.42, 0.5, abs(fract(vUv.x * dashes - time * 0.22) - 0.5) * 2.0);
    float a = mix(0.7, 0.55 * (1.0 - dash), planned) * ends * drawn;
    gl_FragColor = vec4(color * a, a);
    #include <colorspace_fragment>
  }
`;

export const SUN_FRAG = /* glsl */ `
  uniform float gain;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float disc = smoothstep(0.05, 0.03, d);
    float halo = exp(-d * 9.0) * 0.9 + exp(-d * 3.2) * 0.16;
    float a = (disc * 3.0 + halo) * smoothstep(1.0, 0.7, d) * min(gain, 1.0);
    gl_FragColor = vec4(vec3(1.0, 0.95, 0.86) * a, a);
    #include <colorspace_fragment>
  }
`;

/*
 * Aurora: a thin sheet of light around each magnetic pole, on the night side only.
 * Real auroral ovals sit about 20 degrees from the magnetic poles, reach further toward
 * the equator around midnight, and are made of fine rays that shift slowly.
 */
export const AURORA_FRAG = /* glsl */ `
  uniform vec3 sunDir;
  uniform vec3 pole;
  uniform float time;
  uniform float reveal;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  float grain(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec3 s = vec3(7.0, 157.0, 113.0);
    vec4 h = vec4(0.0, s.yz, s.y + s.z) + dot(i, s);
    vec4 a = fract(sin(h) * 43758.5453);
    vec4 b = fract(sin(h + s.x) * 43758.5453);
    vec4 m = mix(a, b, f.x);
    return mix(mix(m.x, m.y, f.y), mix(m.z, m.w, f.y), f.z);
  }

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    float m = dot(N, pole);
    float night = smoothstep(0.06, -0.2, dot(N, sunDir));
    // Nothing to draw by day or far from the poles: leave early and save the work.
    if (night <= 0.0 || abs(m) < 0.8) discard;

    float colat = acos(clamp(abs(m), 0.0, 1.0)); // angle from the nearer magnetic pole
    vec3 e1 = normalize(cross(pole, vec3(0.3, 0.1, 0.95)));
    vec3 e2 = cross(pole, e1);
    vec2 around = normalize(vec2(dot(N, e1), dot(N, e2))); // position around the oval
    float side = sign(m) * 7.0; // the two poles behave independently

    float centre = 0.33 + 0.05 * night + 0.1 * (grain(vec3(around * 2.2, time * 0.02 + side)) - 0.5);
    float band = exp(-pow((colat - centre) / 0.024, 2.0));
    float rays = grain(vec3(around * 46.0, time * 0.1 + side));
    float folds = grain(vec3(around * 9.0, time * 0.04 + colat * 7.0 + side));
    float curtain = 0.3 + 0.7 * pow(rays, 1.4) * (0.45 + folds);
    float activity = smoothstep(0.38, 0.8, grain(vec3(around * 1.5, time * 0.012 + side)));

    // Seen edge-on near the limb, the sheet is thicker and so brighter.
    float edgeOn = 0.55 + 0.75 * (1.0 - abs(dot(N, V)));
    float a = band * curtain * (0.1 + 0.9 * activity) * night * edgeOn * 0.3 * reveal;

    // Oxygen green, with a trace of violet on the poleward edge.
    vec3 col = mix(vec3(0.16, 1.0, 0.46), vec3(0.5, 0.3, 0.85), smoothstep(0.2, -1.2, (colat - centre) / 0.024) * 0.4);
    gl_FragColor = vec4(col * a, a);
    #include <colorspace_fragment>
  }
`;

/* The Moon: lit by the same sun as the Earth, so its phase is simply whatever the geometry gives. */
export const MOON_FRAG = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 sunDir;
  uniform float reveal;
  varying vec2 vUv;
  varying vec3 vNormalW;
  void main() {
    float ndl = dot(normalize(vNormalW), sunDir);
    float albedo = pow(texture2D(map, vUv).r, 2.2);
    // No air to soften it, and dust that scatters light straight back: the lit face stays
    // bright nearly to its edge and the line between day and night is sharp.
    float lit = smoothstep(-0.015, 0.05, ndl) * pow(max(ndl, 0.0), 0.5);
    // 0.012: earthshine, the faint glow of the dark part lit by the Earth.
    vec3 col = vec3(1.0, 0.97, 0.92) * albedo * (lit * 1.5 + 0.012);
    gl_FragColor = vec4(col * reveal, 1.0);
    #include <colorspace_fragment>
  }
`;

/* A meteor: a short streak, bright at the head, fading along its trail and over its life. */
export const METEOR_FRAG = /* glsl */ `
  uniform float life; // 0 at the start, 1 at the end
  varying vec2 vUv;   // x: 0 at the tail, 1 at the head
  void main() {
    float across = pow(1.0 - abs(vUv.y - 0.5) * 2.0, 2.6);
    float along = pow(vUv.x, 2.4) * smoothstep(1.0, 0.985, vUv.x);
    float a = across * along * sin(life * 3.14159) * 0.85;
    gl_FragColor = vec4(vec3(0.9, 0.95, 1.0) * a, a);
    #include <colorspace_fragment>
  }
`;
