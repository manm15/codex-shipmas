import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Frame } from "../lib/santaFallback";

type Point = [number, number, number];
type Material = THREE.MeshStandardMaterial;

function fabric(color: string, roughness = .85, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function joint(parent: THREE.Group, x = 0, y = 0, z = 0) {
  const part = new THREE.Group();
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function sculpt(parent: THREE.Group, material: Material, geometry: THREE.BufferGeometry) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function oval(part: THREE.Group, mat: Material, x: number, y: number, z: number, w: number, h = w, d = w) {
  const segments = w >= .4 ? 32 : w >= .17 ? 22 : w >= .08 ? 16 : 12;
  const mesh = sculpt(part, mat, new THREE.SphereGeometry(1, segments, segments * .67));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  return mesh;
}

// Sweep a ribbon of elliptical cross-sections around a curved centreline.
// The same profile controls the rolled tips of the moustache and the hat fold.
function curl(part: THREE.Group, mat: Material, points: Point[], radii: number[], depth = 1) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const segments = points.length * 5;
  const sides = Math.max(...radii) > .35 ? 40 : 12;
  const positions: number[] = [], indices: number[] = [], uv: number[] = [];
  const frames = curve.computeFrenetFrames(segments, false);
  const side = new THREE.Vector3(0, 0, 1);
  const up = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const v = curve.getPointAt(t);
    const a = frames.tangents[i];
    up.crossVectors(a, side).normalize();
    side.crossVectors(up, a).normalize();
    const f = t * (radii.length - 1);
    const k = Math.floor(f);
    const r = THREE.MathUtils.lerp(radii[k], radii[Math.min(k + 1, radii.length - 1)], f - k);
    for (let j = 0; j < sides; j++) {
      const theta = j / sides * Math.PI * 2;
      p.copy(v).addScaledVector(up, r * Math.cos(theta)).addScaledVector(side, -r * depth * Math.sin(theta));
      positions.push(p.x, p.y, p.z);
      uv.push(j / sides, t);
      if (i > 0) {
        const x = (i - 1) * sides + j, y = (i - 1) * sides + (j + 1) % sides;
        indices.push(x, y, x + sides, y, y + sides, x + sides);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return sculpt(part, mat, geometry);
}

// Bake fixed details per material and joint. Only the animated joints move.
function batch(group: THREE.Group) {
  const sets = new Map<Material, THREE.Mesh[]>();
  for (const child of group.children) {
    if (child instanceof THREE.Group) batch(child);
    if (!(child instanceof THREE.Mesh)) continue;
    const list = sets.get(child.material) ?? [];
    list.push(child);
    sets.set(child.material, list);
  }
  for (const [material, list] of sets) {
    if (list.length < 2) continue;
    const joined = mergeGeometries(list.map(mesh => {
      mesh.updateMatrix();
      return mesh.geometry.applyMatrix4(mesh.matrix);
    }));
    for (const mesh of list) {
      group.remove(mesh);
      mesh.geometry.dispose();
    }
    sculpt(group, material, joined);
  }
}

export function createSanta() {
  const group = new THREE.Group();
  const suit = fabric("#ce1033"), darkRed = fabric("#8a1028"), fur = fabric("#fff7de");
  const ivory = fabric("#fffbea"), locks = fabric("#f8e6cd"), skin = fabric("#ffad81", .68);
  const blush = fabric("#f36a57", .73), nose = fabric("#fa7b55", .48);
  const ink = fabric("#231220", .38), leather = fabric("#3b2330", .54);
  const pine = fabric("#0d6055");
  const gold = fabric("#ffc55a", .25, .58);
  const gleam = fabric("#ffffff", .22);
  gleam.emissive.set("#fafaff");
  const chest = joint(group, 0, 1.65);
  oval(chest, suit, 0, .05, 0, 1.37, 1.52, 1.095);
  oval(chest, fur, 0, -.84, 0, 1.20, .32, .98);
  oval(chest, suit, 0, -.73, 0, 1.18, .31, .96);
  oval(chest, leather, 0, -.37, 0, 1.385, .27, 1.11);
  oval(chest, gold, 0, -.4, 1.09, .245, .15, .055);
  oval(chest, leather, 0, -.4, 1.125, .17, .10, .032);
  for (const s of [-1, 1]) {
    oval(group, darkRed, s * .56, .65, .04, .46, .52, .5);
    oval(group, leather, s * .56, .27, .05, .47, .27, .56);
    oval(group, leather, s * .60, .21, .29, .49, .21, .63);
    oval(chest, suit, s * 1.085, .38, .24, .47, .72, .51).rotation.z = .38 * s;
    oval(chest, suit, s * 1.24, .23, .73, .43, .39, .61);
    oval(group, fur, s * 1.2, 1.94, 1.16, .366, .376, .227);
    const hand = joint(group, s * 1.12, 2.02, 1.50);
    hand.rotation.z = s * -.22;
    oval(hand, pine, s * .04, 0, 0, .287, .30, .218);
    oval(hand, pine, -s * .174, .04, .13, .124, .181, .112).rotation.z = s * .67;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const x = Math.sin(a), y = Math.cos(a);
      const point = (r: number, offset = 0): Point => [s * .071 + r * x - offset * y, r * y + offset * x, .225 - .47 * r * r];
      curl(hand, fur, [point(0), point(.12)], [.009, .008]);
      curl(hand, fur, [point(.09, -.032), point(.058), point(.09, .032)], [.008, .008]);
    }
    for (let n = 0; n < 10; n++) {
      const a = n * Math.PI / 5;
      oval(group, fur, s * 1.2 + .283 * Math.cos(a), 1.94 + .30 * Math.sin(a), 1.165, .1, .109, .17);
    }
  }

  const head = joint(group, 0, 3.37, .16);
  const beard = joint(head);
  const jaw = joint(head, 0, -.366, .872);
  const whiskers = joint(head);
  const lenses = joint(head);
  const pupils: THREE.Group[] = [], brows: THREE.Group[] = [], eyes: THREE.Group[] = [];
  oval(head, skin, 0, .016, 0, .864, .782, .708);
  oval(beard, locks, 0, -.45, .24, .91, .69, .596);
  oval(beard, ivory, 0, -.689, .49, .716, .517, .411);
  oval(jaw, ink, 0, 0, 0, .236, .14, .057);
  oval(jaw, blush, 0, -.085, .04, .111, .045, .02);
  for (const s of [-1, 1]) {
    oval(head, skin, s * .85, -.005, -.014, .178, .217, .161);
    oval(head, blush, s * .883, -.006, .073, .108, .138, .089);
    oval(head, locks, s * .735, .062, -.21, .27, .48, .327);
    oval(head, skin, s * .452, -.088, .439, .359, .237, .214).rotation.y = s * .47;
    oval(head, blush, s * .544, -.068, .592, .171, .121, .057).rotation.y = s * .52;
    const eye = joint(head, s * .294, .086, .656);
    eyes.push(eye);
    eye.rotation.y = s * .19;
    oval(eye, ivory, 0, 0, 0, .13, .167, .071);
    const pupil = joint(eye);
    pupils.push(pupil);
    oval(pupil, ink, 0, .005, .058, .091, .127, .051);
    oval(pupil, gleam, -.031, .058, .104, .025);
    oval(pupil, gleam, .033, -.018, .105, .011);
    const brow = joint(head, 0, 0, 0);
    brows.push(brow);
    curl(brow, ivory, [[s*.114,.247,.69],[s*.261,.322,.691],[s*.409,.316,.641],[s*.562,.236,.529]], [.009,.066,.074,.058,.003], .79);
    const rim = sculpt(lenses, gold, new THREE.TorusGeometry(.223, .015, 9, 56));
    rim.position.set(s * .344, -.081, .767);
    rim.scale.y = .729;
    rim.rotation.y = s * .21;
    curl(lenses, gold, [[s*.555,-.078,.723],[s*.709,.002,.494],[s*.87,.11,.052]], [.016,.014]);
    curl(whiskers, ivory, [[s*.003,-.158,.839],[s*.15,-.218,.893],[s*.361,-.262,.864],[s*.523,-.229,.796],[s*.643,-.147,.69]], [.071,.141,.142,.117,.072,.003], .756);
    for (let i = 0; i < 3; i++) {
      const x = .78 - i * .227, y = -.161 - .214 * i, z = .326 + i * .169;
      oval(beard, ivory, s * x, y, z, .222, .27, .205);
      curl(beard, i === 1 ? locks : ivory, [
        [s*x,y,z],[s*(x+.044),y-.184,z+.137],[s*(x-.022),y-.363,z+.177],
        [s*(x-.145),y-.465,z+.195],[s*(x-.221),y-.442,z+.256],
      ], [.148,.193,.184,.141,.083,.002]);
    }
  }
  curl(lenses, gold, [[-.13,-.017,.817],[0,.038,.86],[.13,-.017,.817]], [.018,.018]);
  oval(head, nose, 0, -.064, .817, .214, .161, .159);
  curl(beard, ivory, [[0,-.606,.727],[.022,-.794,.833],[.006,-1.002,.829],[-.175,-1.131,.777],[-.263,-1.092,.769]], [.137,.221,.183,.115,.004]);

  const cap = joint(head, 0, .529, -.024);
  cap.rotation.z = -.035;
  cap.scale.y = .815;
  curl(cap, suit, [[0,-.038,0],[-.034,.342,0],[.086,.643,-.01],[.456,.739,-.013],[.873,.596,0],[1.126,.261,.001],[1.166,.119,.029]], [.857,.796,.666,.511,.387,.267,.199,.115,.001], .90);
  const trim = sculpt(cap, fur, new THREE.TorusGeometry(.824, .144, 18, 62));
  trim.rotation.x = Math.PI / 2;
  trim.scale.y = .872;
  for (let i = 0; i < 31; i++) {
    const angle = i * 2 * Math.PI / 31;
    oval(cap, fur, .826 * Math.sin(angle), .01 * Math.cos(angle*7), .714 * Math.cos(angle), .151, .151 + .013 * Math.sin(angle*5), .146);
  }
  const pom = joint(cap, 1.16, .125, .049);
  pom.scale.y = 1.21;
  oval(pom, fur, 0, -.066, 0, .218);
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    oval(pom, fur, .147 * Math.cos(angle), -.069 + .15 * Math.sin(angle), .049, .091);
  }
  batch(group);

  function update(frame: Frame, pointer: THREE.Vector2) {
    const { beat, t, reducedMotion } = frame;
    const time = reducedMotion ? 0 : frame.seconds;
    const laugh = beat !== "laugh" ? 0 : reducedMotion ? .6 : Math.sin(t * 3 * Math.PI) ** 6;
    const breathing = .026 * Math.sin(time * 2.27);
    const reading = beat === "read" ? 1 : beat === "waiting" ? .55 : beat === "idle" ? .25 * (Math.sin(.88 * time) + 1) : 0;
    const lookX = reducedMotion ? 0 : THREE.MathUtils.clamp(pointer.x, -1, 1);
    const lookY = reducedMotion ? 0 : THREE.MathUtils.clamp(pointer.y, -1, 1);
    head.position.y = 3.37 + breathing + laugh * .076;
    head.rotation.set(.13 * reading - .082 * lookY - laugh * .127, .149 * lookX, -.044 + .031 * Math.cos(time * 1.53) + .046 * laugh);
    chest.position.y = 1.65 + breathing + laugh * .045;
    beard.position.y = -.025 * laugh + .014 * Math.sin(time * 2.27 - .81);
    whiskers.position.y = .053 * laugh + .024 * frame.talking;
    jaw.scale.y = .46 + .845 * laugh + frame.talking * .49;
    jaw.position.y = -.366 - .028 * frame.talking;
    pom.rotation.z = .23 * Math.sin(time * 2.27 - .53) + .61 * laugh;
    pom.position.y = .125 - .064 * laugh;
    lenses.position.y = -.042 * reading + .03 * laugh;
    const blink = Math.min(1, Math.abs((time + .62) % 3.8 - 2.1) * 12);
    for (let i = 0; i < eyes.length; i++) {
      eyes[i].scale.y = Math.max(.044, blink * (1 - .92 * laugh));
      pupils[i].position.set(.026 * lookX + .023 * reading * Math.sin(time * 6.44), .018 * lookY - reading * .032, 0);
      brows[i].position.y = .037 * laugh + (i ? .034 : -.018) * reading;
    }
  }
  return { group, update };
}
