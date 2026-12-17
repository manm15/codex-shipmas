import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Frame } from "../lib/santaFallback";

import { niceGiftPose } from "./sleigh";

type Point = [number, number, number];
type Material = THREE.MeshStandardMaterial;

function fabric(color: string, roughness = .85, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

// The nap lives in the local coordinates of each joint. Fade the smallest
// fibres at a distance so a moving sleeve never sparkles from undersampling.
function velvet(color: string) {
  const mat = fabric(color, .93);
  mat.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec3 vCloth;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\nvCloth = position;"
    );
    shader.fragmentShader = "varying vec3 vCloth;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>", `
        vec3 thread = vCloth * vec3(64., 38., 64.);
        float detail = 1. - smoothstep(.55, 2.2, length(fwidth(thread)));
        vec3 cell = fract(floor(thread) * vec3(.1031, .1030, .0973));
        cell += dot(cell, cell.yzx + 33.33);
        float nap = fract((cell.x + cell.y) * cell.z) - .5;
        float rim = 1. - saturate(dot(normal, normalize(vViewPosition)));
        outgoingLight *= .96 + nap * .21 * detail;
        outgoingLight += (.36 * diffuseColor.rgb + .068) * rim * rim;
        #include <opaque_fragment>`
    );
  };
  return mat;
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
  const suit = velvet("#db0d30"), darkRed = velvet("#8a1028"), fur = velvet("#fff7de");
  const ivory = fabric("#fffbea"), locks = fabric("#f8e6cd"), skin = fabric("#ffad81", .68);
  const blush = fabric("#f36a57", .73), nose = fabric("#fa7b55", .48);
  const ink = fabric("#231220", .38), leather = fabric("#3b2330", .54);
  const pine = velvet("#086c58");
  const gold = fabric("#ffbe43", .29, .42);
  gold.emissive.set("#492406");
  const gleam = fabric("#ffffff", .22);
  gleam.emissive.set("#fafaff");
  const chest = joint(group, 0, 1.65);
  oval(chest, suit, 0, .05, 0, 1.37, 1.52, 1.095);
  oval(chest, fur, 0, -.84, 0, 1.20, .32, .98);
  oval(chest, suit, 0, -.73, 0, 1.18, .31, .96);
  oval(chest, leather, 0, -.37, 0, 1.385, .27, 1.11);
  const buckle = sculpt(chest, gold, new THREE.TorusGeometry(.171, .037, 10, 48));
  buckle.position.set(0, -.402, 1.121);
  buckle.scale.set(1.49, .86, 1);
  oval(chest, leather, 0, -.4, 1.085, .23, .14, .037);
  oval(chest, gold, .135, -.4, 1.141, .135, .025, .029);
  for (const y of [-.06, .264, .56]) {
    oval(chest, gold, 0, y, 1.1 - y*y*.25, .072, .072, .043);
  }

  const legs = [-1, 1].map(s => {
    const hip = joint(group, s * .56, .85, .04);
    oval(hip, darkRed, 0, -.20, 0, .46, .52, .5);
    const boot = joint(hip, 0, -.58, .01);
    oval(boot, leather, 0, 0, 0, .47, .27, .56);
    oval(boot, leather, s * .04, -.06, .24, .49, .21, .63);
    return { s, hip, boot };
  });

  const arms = [-1, 1].map(s => {
    const upper = joint(group), lower = joint(group);
    oval(upper, suit, 0, 0, 0, .474, 1, .475);
    oval(lower, suit, 0, 0, 0, .415, 1, .413);
    const cuff = joint(group);
    oval(cuff, fur, 0, 0, 0, .366, .376, .207);
    const hand = joint(group);
    oval(hand, pine, s * .04, 0, 0, .283, .318, .218);
    oval(hand, pine, -s * .185, .033, .13, .119, .189, .112).rotation.z = s * .67;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const x = Math.sin(a), y = Math.cos(a);
      const point = (r: number, offset = 0): Point => [s * .053 + r * x - offset * y, .026 + r * y + offset * x, .225 - 1.12 * r * r - .082 * y * r];
      curl(hand, fur, [point(0), point(.137)], [.01, .008]);
      curl(hand, fur, [point(.107, -.038), point(.07), point(.107, .038)], [.009, .009]);
    }
    for (let n = 0; n < 10; n++) {
      const a = n * Math.PI / 5;
      oval(cuff, fur, .283 * Math.cos(a), .30 * Math.sin(a), 0, .1, .109, .17);
    }
    const shoulder = new THREE.Vector3(), elbow = new THREE.Vector3();
    return { s, upper, lower, cuff, hand, shoulder, elbow };
  });

  // Solve the sleeves back from the mitten grip. The elbow can lift without
  // pulling the other hand off the edge of the envelope.
  const axis = new THREE.Vector3(0, 1, 0), front = new THREE.Vector3(0, 0, 1);
  const direction = new THREE.Vector3(), gaitTarget = new THREE.Vector3();
  function sleeve(part: THREE.Group, a: THREE.Vector3, b: THREE.Vector3, endCap = .342) {
    direction.subVectors(b, a);
    part.position.lerpVectors(a, b, .5);
    part.scale.y = (direction.length() + .342 + endCap) * .5;
    direction.normalize();
    part.position.addScaledVector(direction, (endCap - .342) * .5);
    part.quaternion.setFromUnitVectors(axis, direction);
  }

  const head = joint(group, 0, 3.37, .16);
  const beard = joint(head);
  const jaw = joint(head, 0, -.371, .891);
  const whiskers = joint(head);
  const lenses = joint(head);
  const creases: THREE.Group[] = [];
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
    for (const [x, y, z] of [[.484, -.086, .689], [.54, -.044, .660], [.592, -.092, .635]]) {
      oval(head, skin, s * x, y, z, .017);
    }
    const crease = joint(head, s * .294, .086, .721);
    curl(crease, ink, [[-.113,-.023,0],[0,.023,.006],[.113,-.025,0]], [.009,.024,.009]);
    creases.push(crease);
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
    // Flatter on top so he can look over his spectacles.
    const rim = new THREE.TorusGeometry(.223, .015, 9, 56);
    const pos = rim.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setY(i, y * (y > 0 ? .38 : .71));
    }
    rim.computeVertexNormals();
    rim.rotateY(s * .21).translate(s * .344, -.093, .767);
    sculpt(lenses, gold, rim);
    oval(lenses, gold, s * .563, -.073, .725, .032);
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
  oval(head, skin, -.067, .014, .942, .043, .021, .016).rotation.z = .36;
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

  const { smoothstep, clamp } = THREE.MathUtils;
  function windowed(x: number, start: number, high: number, low: number, end: number) {
    return smoothstep(x, start, high) * (1 - smoothstep(x, low, end));
  }

  function update(frame: Frame, pointer: THREE.Vector2, interaction = 0, airborne = 0, walking = 0) {
    const { beat, reducedMotion } = frame;
    const time = reducedMotion ? 0 : frame.seconds;
    const t = reducedMotion ? (frame.t < .4 ? 0 : 1) : frame.t;
    const talking = reducedMotion ? 0 : frame.talking;
    const idle = beat === "idle", waiting = beat === "waiting", read = beat === "read";
    const flight = beat === "nice" ? smoothstep(t, .36, .55) : beat === "result" ? airborne : 0;
    const presenting = beat === "nice" || (beat === "result" && airborne > .5);
    const giftTime = beat === "result" ? 1 : t;
    const shrug = beat === "naughty" ? windowed(t, .31, .44, .72, .88) : 0;
    const grab = beat === "naughty" ? windowed(t, .48, .64, .67, .8) : 0;
    const stamp = beat === "nice" || beat === "naughty" ? windowed(t, .04, .106, .12, .23) : 0;
    const click = reducedMotion || !idle ? 0 : windowed(1 - interaction, 0, .18, .75, 1);
    const hello = Math.max(click, flight);
    const wave = click * Math.sin((1 - interaction) * 19) +
      flight * (1 - click) * Math.sin(time * 6) * .65;
    // A planted stance alternates with a lifted swing; blend back to the
    // original reading pose as travel stops, without changing the root motion.
    const stride = time * 8;
    const travel = reducedMotion ? 0 : clamp(walking, 0, 1) * (1 - flight);
    const step = Math.sin(stride);
    const bob = .09 * Math.abs(step) * travel;
    for (const { s, hip, boot } of legs) {
      const swing = s * step;
      hip.rotation.x = .48 * swing * travel;
      hip.position.y = .85 + .14 * Math.max(0, swing) * travel;
      boot.rotation.x = -.20 * swing * travel;
    }
    const breath = Math.sin(time * 2.27);
    const adjust = waiting ? windowed(t, .09, .31, .41, .66) : 0;

    // Eyes lead the downward tilt, scan, then peek over the rims before the laugh.
    const glance = idle && travel < .01 ? windowed(time % 6, 2.36, 2.66, 3.91, 4.25) : 0;
    const reading = waiting ? .7 : read ? (reducedMotion ? 1 : 1 - smoothstep(t, .78, .91))
      : glance * (1 - hello);
    const tilt = idle ? windowed(time % 6, 2.5, 2.96, 4.02, 4.5) * (1 - hello)
      : read && !reducedMotion ? 1 - smoothstep(t, .84, .98) : reading;
    const curious = read ? (reducedMotion ? .6 : windowed(t, .66, .76, .94, 1)) : adjust;
    const scan = Math.asin(.98 * Math.sin(time * 6.42)) * reading;
    const follow = (idle || beat === "result") && !reducedMotion ? 1 - reading : 0;
    const lookX = follow * clamp(pointer.x, -1, 1);
    const lookY = follow * clamp(pointer.y, -1, 1);
    const bounce = (lag: number) => beat !== "laugh" ? 0 : reducedMotion ? .57
      : Math.sin(Math.PI * 3 * Math.max(0, t - lag)) ** 4 * (1.08 - .38 * t);
    const laugh = bounce(0);
    const shoulders = bounce(.033);
    const lean = .033 * Math.sin(time * 1.12) + .07 * lookX + .08 * hello - .08 * grab;
    const lift = .037 * breath + .103 * shoulders - .095 * stamp + bob;
    chest.position.set(lean * .52, 1.65 + lift, 0);
    chest.scale.set(1 + .012 * breath + .035 * shoulders, 1 - .022 * shoulders, 1 + .016 * breath);
    chest.rotation.z = -.32 * lean + .035 * step * travel;
    chest.rotation.y = .055 * step * travel;
    head.position.set(lean, 3.37 + lift + .036 * laugh - .063 * tilt, .16 + .092 * tilt);
    head.rotation.set(
      .225 * tilt - .13 * lookY - laugh * .19 - .063 * hello + .067 * stamp,
      .204 * lookX + .038 * Math.sin(time * 1.39) - .17 * grab + .052 * scan - .118 * flight,
      -.033 + .043 * Math.cos(time * 1.53) + .069 * laugh + .133 * hello - .131 * curious,
    );
    beard.position.y = -.057 * bounce(.051) + .018 * Math.sin(time * 2.27 - .81);
    beard.rotation.z = .027 * Math.sin(time * 1.42 - .81) - .048 * wave;
    whiskers.position.y = .055 * laugh + .034 * talking + .026 * hello;
    whiskers.rotation.z = -.032 * curious;
    jaw.scale.set(1 + .18 * hello - .28 * talking, .52 + .93 * laugh + talking * .68 + .26 * hello, 1);
    jaw.position.y = -.374 - .031 * talking;
    pom.rotation.z = .12 * Math.sin(stride - .6) * travel + .37 * Math.sin(time * 2.27 - .53) + .9 * bounce(.069) - .6 * wave;
    pom.position.y = .125 - .092 * bounce(.074) + .029 * Math.sin(time * 3.1);
    cap.rotation.z = -.035 + .03 * bounce(.052) - .019 * wave;
    lenses.position.y = -.052 * tilt + .041 * bounce(.056) + .072 * adjust;
    lenses.rotation.z = -.027 * curious;
    const blink = smoothstep(Math.abs((time + .62) % 3.8 - 2.1), .024, .117);
    for (let i = 0; i < eyes.length; i++) {
      const wink = i === 0 ? windowed(1 - interaction, .27, .32, .42, .49) * click : 0;
      const open = blink * (1 - .97 * laugh) * (1 - wink);
      eyes[i].visible = open > .19;
      eyes[i].scale.y = open;
      creases[i].visible = !eyes[i].visible;
      pupils[i].position.set(.033 * lookX + .021 * scan, .025 * lookY - reading * .034, 0);
      brows[i].position.y = .043 * laugh + (i ? .063 : -.033) * curious + .034 * hello - .042 * wink;
      brows[i].rotation.z = (i ? -.04 : .052) * tilt;
    }

    for (const { s, hand, shoulder, elbow, upper, lower, cuff } of arms) {
      const raised = s < 0 ? hello : 0;
      const flick = s < 0 ? wave : 0;
      const nudge = s > 0 ? adjust : 0;
      const reach = raised + nudge;
      const release = s > 0 ? flight : 0;
      const tiltWrist = .53 * flick + .31 * raised + .55 * nudge;
      hand.position.set(
        s * (1.12 + .51 * raised - .37 * nudge + .33 * shrug + .18 * release) - .165 * flick - .29 * grab,
        2.02 + .019 * s * breath + 1.25 * raised + 1.03 * nudge + .41 * shrug - .175 * release + .051 * shoulders,
        1.53 - .72 * raised - .48 * nudge - .57 * release + .13 * shrug,
      );
      hand.rotation.set(-.12 * raised, s * .126 * shrug, s * (-.22 + .99 * shrug) + tiltWrist);
      shoulder.set(s * .96 + lean * .55, 2.245 + lift, .212);
      elbow.set(s * (1.284 + .24 * raised + .16 * shrug), 1.83 + lift + .56 * reach + .32 * shrug, .52);
      // Keep a waving hand free while the other arm counter-swings against
      // its leg. A slight elbow bend gives the mittens a relaxed weight.
      const armTravel = travel * (1 - Math.max(raised, nudge));
      const armSwing = s * step;
      hand.position.lerp(gaitTarget.set(s * 1.49, 1.28 + bob + .06 * Math.cos(stride * 2), .32 + .44 * armSwing), armTravel);
      hand.rotation.x += -.35 * armSwing * armTravel;
      elbow.lerp(gaitTarget.set(s * 1.43, 1.85 + bob, .19 + .22 * armSwing), armTravel);
      if (presenting) {
        if (s < 0) {
          // The list stays in the other mitten throughout the delivery.
          hand.position.set(-1.12, 2.02, 1.53);
          hand.rotation.set(0, 0, .22);
          elbow.set(-1.40, 1.83 + lift, .70);
        } else {
          const pickup = smoothstep(giftTime, .43, .58);
          const scale = niceGiftPose(giftTime, time, gaitTarget);
          gaitTarget.y -= .47 * scale;
          gaitTarget.z += .08;
          hand.position.set(1.12, 2.02, 1.53).lerp(gaitTarget, pickup);
          hand.rotation.set(-.32 * pickup, 0, -.22 + .30 * pickup);
          elbow.set(1.44 + .18 * pickup, 1.83 + lift, .52 + .78 * smoothstep(giftTime, .60, .86));
        }
      }
      // Rotate each cuff with its forearm as the grip unfolds into a wave.
      direction.set(-s * .08 - .13 * flick - .28 * nudge, .077 + .48 * reach + .13 * shrug,
        .34 - .22 * reach).normalize();
      if (presenting) direction.subVectors(hand.position, elbow).normalize();
      cuff.position.copy(hand.position).addScaledVector(direction, -.353);
      cuff.quaternion.setFromUnitVectors(front, direction);
      sleeve(upper, shoulder, elbow);
      sleeve(lower, elbow, cuff.position, .085);
    }
  }
  return { group, update };
}
