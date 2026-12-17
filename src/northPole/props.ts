import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const pine = 0x107453, spruce = 0x064132, gold = 0xffc14f, gilt = 0xffe697;
const red = 0xe31732, wine = 0x86132a, paper = 0xfff0cc, ochre = 0xc58242;
const { sin, cos, PI } = Math;
type Path = [number, number][];

// Batch the decorations with their moving part, including the embossed details.
function part() {
  const shapes: THREE.BufferGeometry[] = [];
  function add(color: number, geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0) {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry;
    const rgb = new THREE.Color(color);
    const tint = new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3);
    for (let i = 0; i < tint.count; i++) tint.setXYZ(i, rgb.r, rgb.g, rgb.b);
    geo.setAttribute("color", tint);
    shapes.push(geo.translate(x, y, z));
  }
  function box(color: number, w: number, h: number, d: number, x: number, y: number, z: number, r = 1) {
    add(color, new RoundedBoxGeometry(w, h, d, 1, r), x, y, z);
  }
  function badge(color: number, path: Path, x: number, y: number, z: number) {
    const shape = new THREE.Shape(path.map(([u, v]) => new THREE.Vector2(u, v)));
    add(color, new THREE.ExtrudeGeometry(shape, {
      depth: .6, bevelSize: .3, bevelThickness: .3, bevelSegments: 1,
    }), x, y, z);
  }
  function star(x: number, y: number, z: number, radius: number) {
    const points: Path = [];
    for (let i = 0; i < 16; i++) {
      const r = radius * (i % 2 ? .32 : i % 4 ? .64 : 1);
      points.push([r * sin(PI * i / 8), r * cos(PI * i / 8)]);
    }
    badge(gilt, points, x, y, z);
  }
  function build() {
    return new THREE.Mesh(mergeGeometries(shapes), new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .39, metalness: .06,
    }));
  }
  return { add, box, badge, star, build };
}

function ledger(root: THREE.Group) {
  const book = part();
  book.box(spruce, 60, 72, 5, 0, 0, -8, 2);
  book.box(paper, 55, 67, 12, 0, 0, 0, 1.4);
  for (const z of [-4, 0, 3]) book.box(ochre, 55.3, 67.3, .6, 0, 0, z);
  book.box(spruce, 10, 72, 21, -26, 0, 0, 4);
  for (const y of [-29, -22, 22, 29]) book.box(gold, 11, 2.6, 22, -26, y, 0);
  book.badge(red, [[-5, 0], [5, 0], [5, -17], [0, -13], [-5, -17]], 13, -27, 1);
  book.box(wine, 25, 3, .5, 3, 24, 6.3);
  for (let i = 0; i < 4; i++) {
    const y = 12 - i * 11;
    book.badge(i === 2 ? red : pine, [[-4, 0], [-2, -2], [3, 3], [4, 2], [-2, -4], [-5, -1]], -13, y, 6.3);
    book.box(0x75452f, 25, 1.6, .5, 8, y, 6.3);
    book.box(ochre, 16, 1, .5, 3.5, y - 4, 6.3);
  }
  const lid = part();
  lid.box(pine, 51, 72, 4, 25.5, 0, 0, 1.8);
  for (const side of [-1, 1]) {
    lid.box(gold, 1.2, 60, 1, 25.5 + side * 20, 0, 2);
    lid.box(gold, 41, 1.2, 1, 25.5, side * 30, 2);
    lid.badge(gold, [[0, 0], [-11, 0], [0, -11 * side]], 50, 35 * side, 2);
    lid.star(25.5, side * 23, 2, 2.8);
  }
  lid.add(gold, new THREE.TorusGeometry(15, 1, 6, 36), 25.5, 0, 2);
  lid.star(25.5, 0, 2, 12);
  lid.box(spruce, 44, 65, .6, 25.5, 0, -2);
  const cover = lid.build();
  cover.position.set(-21, 0, 8.8);
  root.add(book.build(), cover);
  return (t: number, open: number) => {
    root.position.x = open * 8;
    root.rotation.set(.24 - .1 * open, -.34 + .26 * open, .16 + .045 * sin(t));
    cover.rotation.y = -2.08 * open;
  };
}

// A hollow casting. Two warm reflected windows run down the curved skirt.
function casting() {
  const section: Path = [
    [0, 21], [7, 21], [14, 18], [18, 13], [20, 6], [22, -9],
    [25, -16], [30, -21], [32, -22], [33, -24], [32, -26],
    [30, -26], [25, -21], [20, -14], [17, 4], [14, 12], [8, 16], [0, 16],
  ];
  const geometry = new THREE.LatheGeometry(section.reverse().map(([r, y]) => new THREE.Vector2(r, y)), 64);
  const material = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 n;
      varying float height;
      void main(){
        n=normalMatrix*normal;
        height=position.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 n;
      varying float height;
      void main(){
        vec3 v=normalize(n);
        float light=dot(v,normalize(vec3(-.55,.65,.55)));
        vec3 brass=mix(vec3(.24,.06,.008),vec3(1.,.58,.058),smoothstep(-.48,.92,light));
        float pane=exp(-pow(abs(v.x+.48)*6.,2.))+.62*exp(-pow(abs(v.x-.79)*9.,2.));
        brass+=vec3(.55,.46,.36)*pane;
        brass+=vec3(.42,.29,.08)*pow(max(0.,1.-abs(v.z)),3.);
        brass*=mix(.32,1.,smoothstep(-.56,-.15,v.y));
        gl_FragColor=vec4(brass,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(geometry, material);
}

function handbell(root: THREE.Group) {
  const trim = part();
  trim.add(gold, new THREE.TorusGeometry(9.5, 3.3, 10, 32), 0, 29);
  trim.box(wine, 17, 6, 12, 0, 22, 0, 3);
  for (const [radius, y, width, color] of [[22, -8, 1, gold], [23.7, -12, 2.6, wine], [25, -16, 1, gilt]]) {
    trim.add(color, new THREE.TorusGeometry(radius, width, 8, 48).rotateX(PI / 2), 0, y);
  }
  for (const side of [-1, 1]) {
    const leaf: Path = [[0, 0], [7, 10], [11, 8], [23, 11], [21, 3], [25, 1], [14, -6], [12, -3], [6, -7]];
    trim.badge(side === 1 ? pine : spruce, leaf.map(([x, y]) => [side * x, y]), 0, 18, 15);
    trim.add(0x32a05f, new THREE.CylinderGeometry(.3, 1, 18, 6).rotateZ(-side * 1.22), side * 10, 21.5, 16);
  }
  for (const [x, y] of [[-5, 19], [5, 18], [0, 12]]) {
    trim.add(red, new THREE.SphereGeometry(5.4, 14, 10), x, y, 19);
  }
  const tongue = part();
  tongue.add(ochre, new THREE.CylinderGeometry(1.7, 1.7, 29, 10), 0, -13);
  tongue.add(gold, new THREE.SphereGeometry(8, 20, 12), 0, -31);
  const clapper = tongue.build();
  root.add(casting(), trim.build(), clapper);
  return (t: number, ring: number) => {
    root.rotation.set(-.31, -.12, -.17 + .07 * sin(1.65 * t) + .38 * ring * sin(11 * t));
    clapper.rotation.z = -.08 * sin(1.65 * t - .6) - ring * .68 * sin(11 * t - .8);
  };
}

function scroll(root: THREE.Group) {
  const sheet = part();
  sheet.box(paper, 75, 30, 1, 0, 0, -5);
  for (const side of [-1, 1]) {
    sheet.box(ochre, 1, 29, .5, side * 33, 0, -4.4);
    for (const y of [-6, -2, 2, 6]) sheet.box(ochre, 16, .9, .4, side * 20, y, -4.4);
  }
  const page = sheet.build();
  const roll = part();
  roll.add(paper, new THREE.CylinderGeometry(9, 9, 83, 32).rotateZ(PI / 2));
  for (const side of [-1, 1]) {
    roll.add(gold, new THREE.CylinderGeometry(9.4, 9.4, 2, 32).rotateZ(PI / 2), side * 36);
    roll.add(ochre, new THREE.TorusGeometry(6, 1, 6, 24).rotateY(PI / 2), side * 41.5);
    roll.add(0x874a2b, new THREE.CircleGeometry(3, 24).rotateY(side * PI / 2), side * 41.6);
  }
  const top = roll.build(), bottom = top.clone();
  const seal = part();
  for (const side of [-1, 1]) {
    const ribbon: Path = [[0, 0], [10, 0], [19, -32], [12, -28], [7, -35]];
    seal.badge(side > 0 ? red : wine, ribbon.map(([x, y]) => [side * x, y]), 0, 0, 10);
  }
  seal.add(wine, new THREE.CylinderGeometry(15.7, 16, 4, 24).rotateX(PI / 2), 0, 0, 12);
  seal.add(red, new THREE.TorusGeometry(13.3, 2.8, 8, 32), 0, 0, 14);
  seal.star(0, 0, 14.2, 10);
  const wax = seal.build();
  root.add(top, bottom, page, wax);
  return (t: number, unroll: number) => {
    root.rotation.set(-.17, .35 - .18 * unroll, -.28 + .2 * unroll + .04 * sin(t + 2));
    top.position.y = 13 + unroll * 15;
    bottom.position.y = -top.position.y;
    page.scale.y = top.position.y / 14;
    wax.position.y = -unroll * 7;
    wax.position.z = unroll * 4;
  };
}

export function createProps() {
  const group = new THREE.Group();
  function mount(name: string, x: number, build: typeof ledger) {
    const target = new THREE.Group();
    target.name = name;
    target.position.x = x;
    const model = new THREE.Group();
    // Keep the touch target stable as the cover swings away or the bell rocks.
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(104, 88), new THREE.MeshBasicMaterial());
    hit.visible = false;
    target.add(hit, model);
    group.add(target);
    const animate = build(model);
    let amount = 0;
    return (t: number, hover: string | null, dt: number, reduced: boolean) => {
      const focused = hover === name ? 1 : 0;
      amount = reduced ? focused : THREE.MathUtils.damp(amount, focused, 10, dt);
      model.position.y = (reduced ? 0 : 2 * sin(1.7 * t + x * .015)) + amount * 9;
      model.scale.setScalar(1 + .07 * amount);
      animate(reduced ? 0 : t, amount);
    };
  }
  const items = [mount("evidence", -130, ledger), mount("carol", 0, handbell), mount("share", 130, scroll)];
  let last = 0;
  function update(seconds: number, hover: string | null, reducedMotion: boolean) {
    const dt = THREE.MathUtils.clamp(seconds - last, 0, .1);
    last = seconds;
    for (const item of items) item(seconds, hover, dt, reducedMotion);
  }
  update(0, null, false);
  return { group, update };
}
