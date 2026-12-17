import * as THREE from "three";

type Point = [number, number, number];

// A skirt of branches with a scalloped lip, used for both the needles and
// the snow piled on top. The narrowest ring is tucked into the next tier.
function firSkirt() {
  const points: number[] = [], indices: number[] = [];
  const steps = 32;
  const profile = [[0.02, 0.07], [0.86, 0.02], [1, 0.09], [0.87, 0.22], [0.45, 0.55], [0, 1]];
  for (const [j, [radius, y]] of profile.entries()) {
    for (let i = 0; i < steps; i++) {
      const a = i * 2 * Math.PI / steps;
      const lobe = (Math.cos(8 * a) + 0.4 * Math.sin(3 * a)) * radius;
      const r = radius * (1 + 0.08 * lobe);
      points.push(Math.sin(a) * r, y - lobe * 0.066, Math.cos(a) * r);
      if (j) {
        const k = j * steps + i, next = j * steps + (i + 1) % steps;
        indices.push(k - steps, next - steps, k, next - steps, next, k);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function createVillage() {
  const group = new THREE.Group();
  let seed = 7143;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);

  // Group props by primitive and lighting so a whole street of houses, trees
  // and decorations only takes a handful of draw calls.
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5, r = i % 2 ? 0.46 : 1;
    if (!i) star.moveTo(0, 1);
    else star.lineTo(Math.sin(a) * r, Math.cos(a) * r);
  }
  star.closePath();
  const shapes = {
    topper: new THREE.ExtrudeGeometry(star, {depth: 0.2, bevelSize: 0.04, bevelThickness: 0.08, bevelSegments: 1}),
    box: new THREE.BoxGeometry(),
    round: new THREE.SphereGeometry(1, 8, 5),
    bulb: new THREE.IcosahedronGeometry(1),
    post: new THREE.CylinderGeometry(1, 1, 1, 8),
    cone: new THREE.ConeGeometry(1, 1, 8),
    fir: firSkirt(),
    wreath: new THREE.TorusGeometry(1, 0.24, 6, 18),
  };
  type Shape = keyof typeof shapes;
  const batches = new Map<string, {shape: Shape; lit: boolean; matrices: THREE.Matrix4[]; colors: number[]}>();
  const local = new THREE.Object3D(), origin = new THREE.Object3D();
  const place = (x = 0, z = 0, yaw = 0, size = 1) => {
    origin.position.set(x, 0, z);
    origin.rotation.y = yaw;
    origin.scale.setScalar(size);
    origin.updateMatrix();
  };
  function add(shape: Shape, color: number, position: Point, dimensions: Point, rotation: Point = [0, 0, 0], lit = true) {
    const key = shape + lit;
    let batch = batches.get(key);
    if (!batch) {
      batch = {shape, lit, matrices: [], colors: []};
      batches.set(key, batch);
    }
    local.position.set(...position);
    local.scale.set(...dimensions);
    local.rotation.set(...rotation);
    local.updateMatrix();
    batch.matrices.push(new THREE.Matrix4().multiplyMatrices(origin.matrix, local.matrix));
    batch.colors.push(color);
  }

  const halos: {center: THREE.Vector3; radius: number; color: number; brightness: number}[] = [];
  const pools: {center: THREE.Vector3; radius: number; brightness: number}[] = [];
  function glow(position: Point, radius: number, color = 0xff8b31, brightness = 0.55) {
    halos.push({center: new THREE.Vector3(...position).applyMatrix4(origin.matrix), radius: radius * origin.scale.x, color, brightness});
  }
  function spill(x: number, z: number, radius: number, brightness: number) {
    pools.push({center: new THREE.Vector3(x, 0, z).applyMatrix4(origin.matrix), radius: radius * origin.scale.x, brightness});
  }
  function bulb(position: Point, radius: number, color = 0xffe294) {
    add("bulb", color, position, [radius, radius * 1.13, radius], [0, 0, 0], false);
    glow(position, radius * 6, color === 0xffe294 ? 0xff952d : color, 0.7);
  }
  const snow = 0xb8d8ff, pine = 0x0f4948, spruce = 0x116161;
  const timber = 0x542e32, trim = 0x9d4e36, brass = 0xd2863d;
  const gold = 0xffe294, ruby = 0xff4545, mint = 0x55ffda;
  function tree(x: number, z: number, height: number, decorated = false) {
    place(x, z, random() * 0.35, height);
    add("post", timber, [0, 0.12, 0], [0.042, 0.34, 0.042]);
    spill(0, 0, 0.26, -0.74);
    for (let tier = 0; tier < 5; tier++) {
      const y = 0.095 + tier * 0.151;
      const r = 0.235 - tier * 0.037;
      const h = 0.43 - tier * 0.036;
      const turn: Point = [0, tier * 0.49, 0];
      add("fir", tier % 2 ? spruce : pine, [0, y, 0], [r, h, r], turn);
      add("fir", snow, [0, y + 0.05, 0], [r * 0.93, h * 0.88, r * 0.93], turn);
      if (decorated) {
        for (let i = 0; i < 11 - tier; i++) {
          const angle = (i / (10 - tier) - 0.5) * Math.PI + 0.08 * tier;
          const d = r * (1.01 + 0.08 * Math.cos(8 * (angle - turn[1])));
          const point: Point = [Math.sin(angle) * d, y + 0.027 + Math.sin(angle * 3) * 0.021, Math.cos(angle) * d];
          bulb(point, 0.008, [gold, ruby, gold, mint, gold][(i + tier) % 5]);
        }
      }
    }
    if (decorated && height < 5) {
      add("topper", 0xffdf68, [0, 1.025, 0], [0.051, 0.051, 0.051], [0, 0, 0], false);
      glow([0, 1.025, 0.02], 0.16, 0xffb82a, 0.87);
    }
    add("round", snow, [0, 0.006, 0], [0.175, 0.054, 0.165]);
  }

  function chalet(x: number, z: number, yaw: number, size: number, siding: number, detailed = false) {
    place(x, z, yaw, size);
    spill(0, 0, 3.3, -0.58);
    add("box", siding, [0, 1.045, 0], [4, 2.25, 3.5]);
    add("box", siding, [0, 2.13, 0], [2.83, 2.83, 3.49], [0, 0, Math.PI / 4]);
    add("box", timber, [0, 2.1, 0], [4.1, 0.15, 3.63]);
    add("box", timber, [0, 0.2, 0], [4.1, 0.26, 3.63]);
    add("box", timber, [0, 1.04, 1.79], [0.94, 1.95, 0.14]);
    add("box", trim, [0, 0.98, 1.87], [0.75, 1.83, 0.07]);
    add("round", brass, [0.26, 0.91, 1.95], [0.055, 0.055, 0.055]);
    add("box", snow, [0, 0.08, 2.03], [1.22, 0.23, 0.57]);
    add("box", trim, [-1.32, 3.35, -0.7], [0.54, 1.8, 0.56]);
    add("box", timber, [-1.32, 4.2, -0.7], [0.69, 0.19, 0.72]);
    add("round", snow, [-1.32, 4.33, -0.7], [0.51, 0.15, 0.48]);
    add("post", snow, [0, 4.47, 0], [0.175, 4.53, 0.175], [Math.PI / 2, 0, 0]);
    const window = (wx: number, y: number, wz: number, side = 0) => {
      const slab = (color: number, w: number, h: number, offset: number, dy = 0, lit = true) => {
        add("box", color, [wx + side * offset, y + dy, wz + (side ? 0 : offset)],
          side ? [0.06, h, w] : [w, h, 0.06], [0, 0, 0], lit);
      };
      slab(timber, 1.02, 1.12, 0.025);
      slab(random() > 0.5 ? 0xffbd59 : 0xffd17e, 0.81, 0.92, 0.065, 0, false);
      slab(trim, 0.06, 0.95, 0.104);
      slab(trim, 0.86, 0.063, 0.103);
      slab(snow, 1.03, 0.083, 0.13, -0.51);
      glow([wx + side * 0.2, y, wz + (side ? 0 : 0.2)], 1.4);
      if (y < 2) spill(wx + side * 0.59, wz + (side ? 0 : 0.59), 1.12, 0.62);
    };
    window(0, 2.96, 1.75);
    for (const sign of [-1, 1]) {
      window(sign * 1.22, 1.24, 1.75);
      window(sign * 2, 1.24, 0.84, sign);
      window(sign * 2, 1.24, -0.84, sign);
      add("box", timber, [sign * 1.93, 1.05, 1.75], [0.18, 2.1, 0.13]);
      const tilt: Point = [0, 0, -sign * Math.PI / 4];
      add("box", timber, [sign * 1.17, 3.05, 0], [3.55, 0.23, 4.37], tilt);
      add("box", trim, [sign * 1.17, 3.05, 2.2], [3.55, 0.15, 0.08], tilt);
      add("box", snow, [sign * 1.24, 3.28, 0], [3.68, 0.28, 4.44], tilt);
      const count = detailed ? 13 : 8;
      for (let i = 0; i < count; i++) {
        const d = (i + 0.5) * 2.43 / count;
        bulb([sign * d, 4.18 - d, 2.26], 0.048, i % 4 === 1 ? ruby : gold);
        if (detailed) {
          add("round", snow, [sign * d, 4.53 - d, 2.18], [0.252, random() * 0.06 + 0.136, 0.142], tilt);
          if (i > 2) add("cone", snow, [sign * d, 4.35 - d, 2.296], [0.035, random() * 0.27 + 0.1, 0.035], [0, 0, Math.PI]);
        }
      }
    }
    if (detailed) {
      for (let i = 0; i < 9; i++) {
        add("box", trim, [0, 0.38 + i * 0.2, 1.755], [3.92, 0.027, 0.018]);
      }
      add("wreath", pine, [0, 1.45, 1.97], [0.23, 0.23, 0.23]);
      for (const sign of [-1, 1]) {
        add("round", 0xd42b37, [sign * 0.09, 1.26, 2.04], [0.1, 0.07, 0.06]);
      }
    }
  }

  function lantern(x: number, z: number, size: number) {
    place(x, z, 0.18, size);
    const iron = 0x202c41;
    add("post", iron, [0, 1.12, 0], [0.054, 2.28, 0.054]);
    add("post", iron, [0, 0.23, 0], [0.136, 0.44, 0.136]);
    add("post", iron, [0, 2.18, 0], [0.238, 0.115, 0.238]);
    add("post", brass, [0, 0.46, 0], [0.106, 0.055, 0.106]);
    add("post", brass, [0, 2.05, 0], [0.095, 0.13, 0.095]);
    add("box", 0xffe59a, [0, 2.469, 0], [0.29, 0.47, 0.29], [0, 0, 0], false);
    for (const a of [-0.156, 0.156]) for (const b of [-0.156, 0.156]) {
      add("post", iron, [a, 2.46, b], [0.023, 0.5, 0.023]);
    }
    add("cone", iron, [0, 2.83, 0], [0.356, 0.3, 0.356]);
    add("cone", snow, [0, 2.92, 0], [0.319, 0.229, 0.319]);
    add("round", brass, [0, 3.04, 0], [0.065, 0.078, 0.065]);
    add("round", snow, [0, 0, 0], [0.38, 0.143, 0.34]);
    glow([0, 2.46, 0.21], 1.13, 0xff9e34, 0.92);
    spill(0, 0, 1.56, 0.86);
    spill(0, 0, 0.38, -0.79);
  }

  // Leave a clearing for Santa, and a street running back through the village.
  for (const sign of [-1, 1]) {
    chalet(sign * 6.64, -5.3, -sign * 0.5, sign < 0 ? 1.12 : 1, sign < 0 ? 0xb55237 : 0x963830, true);
    chalet(sign * 4.51, -11.67, -sign * 0.2, sign < 0 ? 0.82 : 1.1, 0x764132);
    chalet(sign * 11.7, -11.3, -sign * 0.8, 1.2, 0x9e4b36);
    chalet(sign * 2.4, -19, sign * 0.27, 0.94, 0x794539);
    chalet(sign * 9.55, -18, -sign * 0.05, 1.2, 0xa54f3d);
    tree(sign * 3.55, -3.98, sign < 0 ? 4.55 : 4.87, true);
    tree(sign * 9.32, -4.04, 6.36, true);
    tree(sign * 5.91, -0.66, 5.87, true);
    tree(sign * 2.85, -7.98, 3.21);
    tree(sign * 9.47, -9.58, 4.82);
    tree(sign * 6.58, -14.96, 6.38);
    lantern(sign * 3.68, -0.91, 1.03);
    lantern(sign * 2.31, -7.13, 0.79);
  }

  place();
  for (let i = 0; i < 75; i++) {
    const x = random() * 53 - 26.5;
    const z = -21 - random() * 8;
    const h = 1.95 + random() * 3.4;
    for (let j = 0; j < 3; j++) {
      const r = (0.20 - j * 0.04) * h;
      add("cone", 0x27537a, [x, h * (0.26 + 0.228 * j), z], [r, h * 0.58, r]);
      add("cone", 0x739dcc, [x, h * (0.345 + 0.228 * j), z], [r * 0.84, h * 0.46, r * 0.84]);
    }
  }
  for (let i = 0; i < 84; i++) {
    const sign = i % 2 ? 1 : -1;
    const x = (2.4 + random() * 8) * sign;
    const z = -random() * 3.49;
    const r = random() * 0.72 + 0.23;
    add("round", snow, [x, -0.087, z], [r, r * 0.39, r * 0.76]);
    spill(x, z, r * 1.22, -0.26);
  }
  spill(0.15, -0.23, 1.53, -0.55);
  spill(0, 0, 0.87, -0.32);
  for (const sign of [-1, 1]) {
    spill(sign * 0.59, 0.35, 0.72, -0.73);
    spill(sign * 0.59, 0.41, 0.46, -0.87);
  }

  // Bake soft occlusion and the pools of light into the terrain once. This
  // avoids rendering a shadow pass and a point light for every lantern.
  const columns = 116;
  const ground = new THREE.PlaneGeometry(2, 2, columns, 114);
  const vertices = ground.getAttribute("position");
  const tints = [], color = new THREE.Color(), warmth = new THREE.Color(0xffc37c);
  let row = pools;
  for (let i = 0; i < vertices.count; i++) {
    const u = vertices.getX(i), v = vertices.getY(i);
    const x = (9 + 18 * u * u) * u;
    const z = 5 - 6 * (1 + v) - 3.5 * (1 + v) ** 3;
    const hills = THREE.MathUtils.smoothstep(-z, 10, 29);
    const drifts = Math.sin(x * 1.9 + z) * Math.cos(z * 1.4) + 0.55 * Math.sin(z * 3 - x);
    const relief = THREE.MathUtils.smoothstep(Math.abs(x), 1.5, 6);
    vertices.setXYZ(i, x, -0.015 + 0.052 * drifts * relief + hills * (2 + Math.sin(x * 0.41)), z);
    color.set(0xa5c7f8).multiplyScalar(0.98 + drifts * 0.085 - hills * 0.3 - relief * 0.24);
    if (i % (columns + 1) === 0) row = pools.filter(p => Math.abs(z - p.center.z) < 2 * p.radius);
    for (const {center, radius, brightness} of row) {
      if (Math.abs(x - center.x) > radius * 2) continue;
      const d = ((x - center.x) ** 2 + (z - center.z) ** 2) / (radius ** 2);
      if (d > 4) continue;
      const mix = Math.exp(-1.52 * d) * brightness;
      if (mix < 0) color.multiplyScalar(1 + mix);
      else color.lerp(warmth, mix);
    }
    tints.push(color.r, color.g, color.b);
  }
  ground.setAttribute("color", new THREE.Float32BufferAttribute(tints, 3));
  group.add(new THREE.Mesh(ground, new THREE.MeshBasicMaterial({vertexColors: true})));

  const matte = new THREE.MeshLambertMaterial(), luminous = new THREE.MeshBasicMaterial();
  for (const {shape, lit, matrices, colors} of batches.values()) {
    const mesh = new THREE.InstancedMesh(shapes[shape], lit ? matte : luminous, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]);
      mesh.setColorAt(i, color.set(colors[i]));
    }
    group.add(mesh);
  }

  // All lamp and fairy-light blooms use one set of camera-facing quads.
  const clock = {value: 0};
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {clock},
    vertexShader: `
      varying vec2 delta;
      varying vec3 tint;
      uniform float clock;
      void main() {
        vec4 p = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
        float pulse = 0.95 + 0.12 * sin(2.4 * clock + p.x * 8. + p.y * 13.);
        tint = instanceColor * pulse * smoothstep(-32.,-11.,p.z);
        delta = position.xy;
        p.xy += delta * instanceMatrix[0].x;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: `
      varying vec2 delta;
      varying vec3 tint;
      void main() {
        float d = length(delta);
        float alpha = max(0.,1.-d);
        gl_FragColor = vec4(tint,alpha*alpha*alpha);
      }
    `,
  });
  const lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), material, halos.length);
  halos.forEach(({center, radius, color: tint, brightness}, i) => {
    lights.setMatrixAt(i, new THREE.Matrix4().makeScale(radius, radius, radius).setPosition(center));
    lights.setColorAt(i, color.set(tint).convertLinearToSRGB().multiplyScalar(brightness));
  });
  group.add(lights);
  return {group, update(seconds: number) { clock.value = seconds; }};
}
