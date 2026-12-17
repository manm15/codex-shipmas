import * as THREE from "three";

// Draw at the far plane after the opaque scenery. Reconstruct world rays so
// the constellations follow camera rotation, but never translate with the town.
const skyVertex = `
  varying vec3 ray;
  void main() {
    vec2 scale = vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
    ray = vec3(position.xy / scale, -1.) * mat3(viewMatrix);
    gl_Position = vec4(position.xy, 1., 1.);
  }
`;

const skyFragment = `
  varying vec3 ray;
  uniform float clock, spread;

  vec3 hash(vec2 cell) {
    vec3 p = fract(cell.xyx * vec3(.1031, .1030, .0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.xxy + p.yzz) * p.zyx);
  }

  vec3 stars(vec2 uv) {
    vec3 seed = hash(floor(uv));
    vec2 offset = abs(fract(uv) - .18 - .64 * seed.xy);
    float radius = length(offset);
    float size = .027 + .038 * seed.y;
    float aa = max(.016, fwidth(uv.x) * .65);
    float core = (1. - smoothstep(size - aa, size + aa, radius)) * min(1., size / aa);
    float sparkle = .74 + .26 * sin(clock * (1. + seed.y) + seed.x * 63.);
    float glint = max(0., 1. - (min(offset.x, offset.y) * 40. + radius * 4.));
    float bright = smoothstep(.94, 1., seed.z) * (glint + .38 * exp(-radius * 13.));
    return mix(vec3(.67, .86, 1.), vec3(1., .93, .76), seed.x)
      * (core + bright) * sparkle * smoothstep(.53, .91, seed.z);
  }

  // Each sheet has a folded lower edge. Fine rays rise from it and
  // dissolve into a softer violet canopy, with a little shear from the wind.
  vec3 curtain(vec2 uv, float time, float fold) {
    float x = uv.x + uv.y * (.18 + .12 * sin(time)) + fold;
    float wave = 9. * x + .56 * sin(17. * x - time) + time * .4;
    float base = .141 + .048 * sin(wave) + .012 * sin(31. * x + time);
    float h = uv.y - base;
    float rays = sin(124. * x + 5. * sin(23. * x + time) - time * 2.);
    float filaments = .78 + .14 * rays + .08 * sin(311. * x + 4. * rays + time);
    float falloff = exp(-max(0., h) * (15. + 6. * cos(wave)));
    float light = smoothstep(-.035, .014, h) * falloff * filaments;
    light += .15 * exp(-abs(h) * 22.);
    return mix(vec3(.035, .49, .36), vec3(.31, .16, .56), smoothstep(.025, .13, h))
      * light * (.76 + .24 * cos(wave));
  }

  vec3 moonlight(vec3 sky, vec3 direction) {
    vec3 moon = normalize(vec3(.375, .176, -1.));
    float r = distance(direction, moon) / .029;
    float aa = fwidth(r);
    sky += vec3(.52, .64, .78) * (.42 * exp(-.49 * r) + .56 * exp(-1.9 * abs(r - 1.)));
    vec2 p = (direction.xy - moon.xy) / .029;
    float maria = smoothstep(.17, .4, length(p - vec2(-.4, .31)))
                * smoothstep(.11, .23, length(p - vec2(-.15, .03)))
                * smoothstep(.1, .2, length(p - vec2(.47, -.23)));
    vec3 lunar = vec3(1., .97, .84) - (1. - maria) * vec3(.05, .064, .025);
    return mix(lunar, sky, smoothstep(1. - aa, 1. + aa, r));
  }

  void main() {
    vec3 d = normalize(ray);
    vec2 uv = vec2(atan(d.x, -d.z), d.y);
    float dusk = smoothstep(-.07, .18, d.y);
    vec3 horizon = mix(vec3(.39, .58, .76), vec3(.53, .52, .74), smoothstep(-.1, .035, d.y));
    vec3 sky = mix(horizon, vec3(.066, .134, .33), dusk);
    sky = mix(sky, vec3(.017, .037, .16), smoothstep(.12, .36, d.y));
    float wind = clock * .21;
    vec2 arc = uv * vec2(spread, 1.);
    vec3 lights = curtain(arc, wind, .055) + .54 * curtain(arc * vec2(-1.25, .87), -wind, .31);
    sky += lights * (.29 + .71 * smoothstep(.04, .32, abs(arc.x)));
    sky += stars(uv * 46.) * smoothstep(.025, .18, d.y);
    sky = moonlight(sky, d);
    // The palette is authored in display space. Dither the twilight gradient.
    sky += (fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) / 255.;
    gl_FragColor = vec4(sky, 1.);
  }
`;

const snowVertex = `
  attribute vec4 seed;
  uniform float clock, flight, density;
  varying float opacity, blur, streak;
  varying vec2 trailAxis;
  void main() {
    // Grounded flakes stay in world space for dolly parallax. A second
    // population streams past the lens during flight on a continuous loop.
    float fast = step(.8, seed.w);
    float phase = seed.w * 53.;
    float size = fract(phase);
    vec3 p = seed.xyz;
    p.y = mod(p.y - clock * (.41 + size * .53), 18.);
    p.x += .35 * sin(clock * .7 + phase) + .16 * sin(clock + p.y * 1.4);
    vec4 view = modelViewMatrix * vec4(p, 1.);
    float speed = 4. + 3. * size;
    if (fast > .5) {
      view.xyz = vec3(p.x, p.y - 9., -mod(p.z - clock * speed, 14.));
    }
    float depth = max(.1, -view.z);
    gl_Position = projectionMatrix * view;
    vec2 screen = gl_Position.xy / depth;
    float edge = smoothstep(.14, .75, length(screen));
    blur = 1. - smoothstep(1., 6., depth);
    opacity = (.45 + .48 * size) * smoothstep(.85, 2.8, depth)
      * (1. - smoothstep(14., 29., depth)) * (.22 + .78 * edge);
    opacity *= mix(1. - .38 * flight, flight * smoothstep(-14., -10., view.z), fast);
    opacity *= smoothstep(0., .28, p.y) * (1. - .55 * blur);
    float diameter = clamp((20. + 34. * size) / depth, 1.45, 24.);
    // Project the velocity onto the screen, including perspective expansion.
    vec2 velocity = view.xy * speed / depth - vec2(0., .41 + size * .53);
    trailAxis = normalize(vec2(velocity.x, -velocity.y) + .0001);
    streak = fast * flight * edge * (1.6 + 3. * blur);
    gl_PointSize = min(64., diameter * density * (1. + streak));
  }
`;

const snowFragment = `
  varying float opacity, blur, streak;
  varying vec2 trailAxis;
  void main() {
    vec2 p = gl_PointCoord * 2. - 1.;
    vec2 aligned = vec2(dot(p, trailAxis), dot(p, vec2(-trailAxis.y, trailAxis.x)));
    float radius = length(aligned * vec2(1., 1. + streak));
    float alpha = opacity * (1. - smoothstep(.39 - .39 * blur, 1., radius));
    gl_FragColor = vec4(.89, .96, 1., alpha);
  }
`;

export function createAtmosphere() {
  const group = new THREE.Group();
  const clock = { value: 0 }, flight = { value: 0 }, density = { value: 1 };
  const spread = { value: 1 };
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: skyVertex, fragmentShader: skyFragment, depthWrite: false,
    uniforms: { clock, spread },
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 100;

  const geometry = new THREE.BufferGeometry();
  const count = 2800;
  const seeds = new Float32Array(count * 4);
  let state = 867;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) {
    const layer = random();
    const near = layer > .54;
    seeds[i * 4] = (random() - .5) * (near ? 13 : 33);
    seeds[i * 4 + 1] = random() * 18;
    seeds[i * 4 + 2] = near ? random() * 14 : -random() * 19;
    seeds[i * 4 + 3] = layer;
  }
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  geometry.setDrawRange(0, count);
  const flakes = new THREE.Points(geometry, new THREE.ShaderMaterial({
    vertexShader: snowVertex, fragmentShader: snowFragment, depthWrite: false,
    transparent: true, uniforms: { clock, density, flight },
  }));
  flakes.frustumCulled = false;
  flakes.renderOrder = 10;
  group.add(sky, flakes);

  return {
    group,
    update(camera: THREE.Camera, seconds: number, speed: number, reducedMotion: boolean) {
      clock.value = reducedMotion ? 0 : seconds;
      flight.value = reducedMotion ? 0 : THREE.MathUtils.clamp(speed, 0, 1);
      const projection = camera.projectionMatrix.elements;
      const aspect = projection[5] / projection[0];
      spread.value = THREE.MathUtils.clamp(1.22 / aspect, 1, 2.5);
      geometry.setDrawRange(0, aspect < 1 ? 2000 : count);
    },
    resize(pixelRatio: number) {
      density.value = pixelRatio;
    },
  };
}
