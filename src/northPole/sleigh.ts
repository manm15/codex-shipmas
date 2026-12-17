import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Frame, Sheet } from "../lib/santaFallback";

type Finish = THREE.MeshStandardMaterial;
type Point = [number, number];

// Bake the fixed ornaments of a moving part into one draw call per finish.
function part() {
  const pieces = new Map<Finish, THREE.BufferGeometry[]>();
  function add(finish: Finish, geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0) {
    const mesh = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!pieces.has(finish)) pieces.set(finish, []);
    pieces.get(finish)!.push(mesh.translate(x, y, z));
  }

  function box(finish: Finish, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    add(finish, new RoundedBoxGeometry(w, h, d, 1, .04), x, y, z);
  }

  function bead(finish: Finish, r: number, x: number, y: number, z: number) {
    add(finish, new THREE.SphereGeometry(r, 12, 8), x, y, z);
  }

  function wire(finish: Finish, path: Point[], r: number, z: number, depth = 1) {
    const spline = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, y, 0)));
    add(finish, new THREE.TubeGeometry(spline, path.length * 5, r, 8).scale(1, 1, depth), 0, 0, z);
  }

  function star(finish: Finish, rays: number, r: number, x: number, y: number, z: number) {
    const shape = new THREE.Shape();
    for (let i = 0; i < rays * 2; i++) {
      const a = i * Math.PI / rays;
      const radius = i % 2 ? r * .35 : r;
      if (i === 0) shape.moveTo(0, r);
      else shape.lineTo(Math.sin(a) * radius, Math.cos(a) * radius);
    }
    add(finish, new THREE.ExtrudeGeometry(shape, {
      depth: .012, bevelSegments: 1, bevelSize: r * .06, bevelThickness: .01,
    }), x, y, z);
  }

  function build() {
    const group = new THREE.Group();
    for (const [finish, geometries] of pieces) {
      group.add(new THREE.Mesh(mergeGeometries(geometries), finish));
    }
    return group;
  }

  return { add, box, bead, wire, star, build };
}

// Shared with Santa's mitten: the parcel remains in his grip from pickup
// through the forward presentation, including the settled result pose.
export function niceGiftPose(t: number, time: number, target: THREE.Vector3) {
  const rise = THREE.MathUtils.smoothstep(t, .29, .43);
  const delivery = THREE.MathUtils.smoothstep(t, .60, .86);
  const arc = Math.sin(delivery * Math.PI);
  target.set(1.71 - .66 * delivery + .40 * arc,
    1.56 - 3.4 * (1 - rise) + .70 * arc + delivery * (.20 + .035 * Math.sin(time * 3)),
    .32 + 2.68 * delivery);
  return .62 + .38 * delivery;
}

export function createSleigh() {
  const group = new THREE.Group();
  group.visible = false;
  const gold = new THREE.MeshStandardMaterial({
    color: 0xffbc42, roughness: .28, metalness: .36, emissive: 0x593000,
  });
  const silk = new THREE.MeshStandardMaterial({
    color: 0xffd96f, roughness: .32, metalness: .22, emissive: 0x442408,
  });
  const cherry = new THREE.MeshStandardMaterial({ color: 0xc31028, roughness: .31 });
  const wine = new THREE.MeshStandardMaterial({ color: 0x620e23 });
  const pine = new THREE.MeshStandardMaterial({ color: 0x00634f });
  const jade = new THREE.MeshStandardMaterial({ color: 0x109673 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xffe7b9 });

  const coach = part();
  coach.box(wine, 3.25, .16, 2.45, 0, .26);
  const rim: Point[] = [[-2.36, 1.83], [-1.92, 1.79], [-1.28, 1.28], [-.8, 1.11],
    [.44, 1.04], [1.34, 1.17], [2.08, 1.52], [2.17, 1.44]];
  const hull: Point[] = [[2.17, 1.44], [2.07, .78], [1.78, .29], [1.24, .08],
    [-1.35, .08], [-1.8, .26], [-2.15, .9], [-2.36, 1.83]];
  const side = new THREE.Shape();
  side.moveTo(...rim[0]);
  for (const curve of [rim, hull]) {
    side.splineThru(curve.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
  }
  const panel = new THREE.ExtrudeGeometry(side, {
    depth: .14, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 5,
  });
  for (const sign of [-1, 1]) {
    const z = sign * 1.23;
    coach.add(cherry, panel.clone(), 0, 0, z - .07);
    coach.wire(gold, rim, .085, z, 1.45);
    coach.wire(gold, hull, .055, z, 2.04);
    // A curled brass skate carried by two pairs of arched struts.
    coach.wire(gold, [[-2.43, -.24], [-2.18, -.45], [-1.65, -.5], [1.72, -.5],
      [2.45, -.31], [2.78, .19], [2.69, .6], [2.38, .6], [2.36, .34], [2.48, .31]], .076, z);
    coach.bead(silk, .12, 2.48, .31, z);
    coach.bead(silk, .078, -2.43, -.24, z);
    for (const s of [-1, 1]) {
      coach.wire(gold, [[s * .9, .12], [s * 1.19, -.14], [s * 1.55, -.45]], .07, z);
      coach.wire(gold, [[s * 1.7, .23], [s * 1.28, -.16], [s * .68, -.5]], .05, z);
      coach.bead(silk, .1, s * 1.22, -.16, z);
    }
  }
  for (const [x, y] of [rim[0], hull[0]]) {
    coach.box(gold, .13, .14, 2.46, x, y);
    for (const z of [-1.23, 1.23]) coach.bead(silk, .165, x, y, z);
  }

  // An enamel compass rose with two gilded scrolls.
  coach.add(pine, new THREE.CylinderGeometry(.36, .36, .08, 32).rotateX(Math.PI / 2), 0, .55, 1.36);
  coach.add(gold, new THREE.TorusGeometry(.37, .045, 8, 32), 0, .55, 1.39);
  coach.star(silk, 8, .29, 0, .55, 1.41);
  coach.bead(gold, .07, 0, .55, 1.44);
  for (const s of [-1, 1]) {
    coach.wire(gold, [[s * .36, .55], [s * .74, .78], [s * 1.34, .57],
      [s * 1.65, .7], [s * 1.59, .91], [s * 1.45, .83]], .032, 1.35);
    coach.bead(silk, .052, s * 1.45, .83, 1.35);
    coach.star(silk, 4, .115, s * .88, .46, 1.34);
    for (let i = 0; i < 4; i++) coach.bead(gold, .038, s * (.5 + .23 * i), .25, 1.34);
  }
  const sleigh = coach.build();

  function parcel(paper: Finish, lid: Finish, ribbon: Finish) {
    const wrap = part();
    wrap.box(paper, 1.36, 1.02, 1.08);
    const top = part();
    top.box(lid, 1.45, .24, 1.17, 0, .42);
    wrap.box(ribbon, .25, .8, 1.1, 0, -.12);
    wrap.box(ribbon, 1.39, .8, .22, 0, -.12);
    top.box(ribbon, .25, .26, 1.19, 0, .42);
    top.box(ribbon, 1.47, .27, .22, 0, .42);
    const bow = part();
    for (const s of [-1, 1]) {
      wrap.star(silk, 4, .107, s * .42, -.08, .54);
      wrap.star(silk, 4, .048, s * .56, .13, .54);
      wrap.star(silk, 4, .046, s * .26, -.28, .54);
      // Flattened satin loops stand on edge over the crossed ribbon bands.
      bow.wire(ribbon, [[0, .07], [s * .25, .34], [s * .5, .35], [s * .54, .18],
        [s * .39, .09], [s * .03, .06]], .034, 0, 3.5);
      bow.wire(ribbon, [[0, .08], [s * .21, .13], [s * .44, .06], [s * .57, .08]], .034, .16, 2);
    }
    bow.box(ribbon, .23, .21, .27, 0, .12);
    const box = wrap.build();
    const knot = bow.build();
    knot.position.y = .54;
    const cover = top.build();
    cover.add(knot);
    box.add(cover);
    return { box, knot, cover };
  }

  const stack = parcel(pine, jade, gold).box;
  stack.scale.set(.65, .87, .72);
  stack.position.set(-1.8, 1.75, -.55);
  stack.rotation.set(-.05, -.32, .17);
  const small = parcel(ivory, ivory, cherry).box;
  small.scale.setScalar(.57);
  small.position.set(-1.77, 1.54, .41);
  small.rotation.set(.08, .15, -.13);
  sleigh.add(stack, small);

  const { box, knot, cover } = parcel(pine, jade, gold);
  group.add(sleigh, box);

  function update(frame: Frame, sheet: Sheet | null, opening = 0) {
    const { beat, reducedMotion } = frame;
    const nice = beat === "nice" || (beat === "result" &&
      (sheet?.tier === "CERTIFIED_NICE" || sheet?.tier === "MOSTLY_NICE"));
    const t = beat === "result" ? 1 : reducedMotion ? (frame.t < .4 ? 0 : 1) : frame.t;
    const ease = (start: number, end: number) => THREE.MathUtils.smoothstep(t, start, end);
    group.visible = nice ? t > .29 : beat === "naughty" && t > .28 && t < .79;
    if (!group.visible) return;
    sleigh.visible = nice;
    cover.position.set(opening * .93, opening * .69, -opening * .38);
    cover.rotation.set(-opening * .75, opening * .22, -opening * .62);
    if (nice) {
      const rise = ease(.29, .43);
      const delivery = ease(.60, .86);
      const arc = Math.sin(delivery * Math.PI);
      const time = reducedMotion ? 0 : frame.seconds;
      sleigh.position.y = -3.4 * (1 - rise);
      box.scale.setScalar(niceGiftPose(t, time, box.position));
      box.rotation.set(.04 * delivery, .33 - .53 * delivery, -.1 + .2 * arc + .055 * delivery);
      const bounce = Math.max(0, t - .855) * 75;
      knot.scale.y = 1 - .32 * Math.sin(bounce) * Math.exp(-.36 * bounce);
    } else {
      const offer = ease(.28, .45);
      const retreat = ease(.54, .79);
      box.position.set(-2.24 * ease(.54, .695), .64 + .98 * offer + .42 * Math.sin(Math.PI * retreat),
        1.57 + .93 * offer - 3.38 * ease(.61, .79));
      box.scale.setScalar(offer * (1 - ease(.67, .79)));
      box.rotation.set(.04, -.16 + 1.5 * retreat, .06 + .38 * retreat);
      knot.scale.y = 1;
    }
  }

  return { group, present: box, update };
}
