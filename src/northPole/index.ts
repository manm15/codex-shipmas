import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Sheet, Stage } from "@/lib/santaFallback";
import { createSanta } from "./santa";
import { createVillage } from "./village";
import { createLetter } from "./letter";
import { createSleigh } from "./sleigh";
import { certificate } from "./parchment";
import { createTitle } from "./title";

const { smoothstep, damp } = THREE.MathUtils;

function lighting(scene: THREE.Scene) {
  const key = new THREE.DirectionalLight(0xffe0ba, 2.1);
  key.position.set(-4, 7, 5);
  const rim = new THREE.DirectionalLight(0xaccfff, 2);
  rim.position.set(5, 4, -4);
  scene.add(new THREE.HemisphereLight(0xfff5ff, 0xa5b6e5, 1.55), key, rim);
}

function snowfall() {
  const geometry = new THREE.BufferGeometry();
  const seeds = new Float32Array(1300 * 3);
  for (let i = 0; i < seeds.length; i += 3) {
    seeds[i] = Math.random() * 28 - 14;
    seeds[i+1] = Math.random() * 18;
    seeds[i+2] = Math.random() * 23 - 16;
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { clock: { value: 0 }, density: { value: 1 } },
    vertexShader: `
      uniform float clock, density;
      void main() {
        vec3 p = position;
        p.y = mod(p.y-clock*(0.45+0.3*fract(p.x)),18.)-1.;
        p.x += sin(clock*0.8+p.z)*0.32;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(density*29./max(1.,-view.z),1.,10.);
      }`,
    fragmentShader: `
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.88,.96,1.,.82*(1.-smoothstep(.18,.5,d)));
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

function skyDome() {
  return new THREE.Mesh(new THREE.SphereGeometry(68, 48, 32), new THREE.ShaderMaterial({
    depthWrite: false, side: THREE.BackSide,
    vertexShader: `varying vec3 direction;
      void main() {
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec3 direction;
      void main() {
        vec3 d=normalize(direction);
        float t=smoothstep(-.14,.28,d.y);
        vec3 sky=mix(vec3(.39,.63,.82),vec3(.028,.073,.205),t);
        float arc = sin(d.x*8.+.6)*.035 + .15;
        sky+=vec3(.012,.15,.115)*exp(-abs(d.y-arc)*25.)*smoothstep(.02,.26,abs(d.x));
        vec2 uv=d.xy*145.;
        float star=fract(sin(dot(floor(uv),vec2(127.1,311.7)))*43758.5);
        sky+=step(.962,star)*(1.-smoothstep(.02,.18,length(fract(uv)-.5)))*.8;
        gl_FragColor=vec4(sky,1.);
      }`,
  }));
}

function release(root: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  const materials = new Set<THREE.Material>();
  root.traverse(object => {
    if (object instanceof THREE.InstancedMesh) object.dispose();
    if ("geometry" in object && object.geometry instanceof THREE.BufferGeometry) object.geometry.dispose();
    if (!("material" in object)) return;
    for (const m of [object.material].flat()) {
      if (m instanceof THREE.Material) materials.add(m);
    }
  });
  for (const m of materials) {
    for (const prop of Object.values(m)) if (prop instanceof THREE.Texture) textures.add(prop);
    m.dispose();
  }
  textures.forEach(texture => texture.dispose());
}

// The HTML controls supply text selection, paste and keyboard focus. Match their
// screen bounds to the brass case and spring-loaded key in the foreground.
function mailSlot() {
  const group = new THREE.Group();
  const key = new THREE.Group();
  const form = document.querySelector<HTMLFormElement>(".search-form");
  const button = form?.querySelector("button");
  if (!form || !button) return group;
  const rect = form.getBoundingClientRect();
  const buttonRect = button.getBoundingClientRect();
  function bevel(parent: THREE.Group, width: number, height: number, color: number, z: number, metal = 0) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, height, 18, 4, 9),
      new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: .42 }));
    mesh.position.z = z;
    parent.add(mesh);
  }
  bevel(group, rect.width + 14, rect.height + 17, 0x581b19, -10);
  bevel(group, rect.width + 12, rect.height + 12, 0xffbd57, -5, .28);
  bevel(group, rect.width + 4, rect.height + 4, 0x85471c, -1);
  bevel(group, rect.width, rect.height, 0xfff2d2, 2);
  bevel(key, buttonRect.width, buttonRect.height, 0x850519, 5);
  bevel(key, buttonRect.width, buttonRect.height - 2, 0xd51228, 9);
  key.position.x = buttonRect.left - rect.left + (buttonRect.width - rect.width) / 2;
  key.name = "send";
  group.add(key);
  group.position.y = window.innerHeight / 2 - rect.y - rect.height / 2;
  return group;
}

export function mountSanta(host: HTMLElement): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.autoClear = false;
  host.appendChild(renderer.domElement);
  renderer.domElement.dataset.postOffice = "true";
  const world = new THREE.Scene();
  const foreground = new THREE.Scene();
  lighting(world);
  lighting(foreground);
  world.fog = new THREE.Fog(0x6494c2, 9, 43);
  const camera = new THREE.PerspectiveCamera(38, 1, .08, 90);
  const overlay = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 2500);
  overlay.position.z = 1200;
  const sky = skyDome();
  const flakes = snowfall();
  const santa = createSanta();
  const letter = createLetter();
  const village = createVillage();
  const sleigh = createSleigh();
  const rider = new THREE.Group();
  rider.add(santa.group, letter.group, sleigh.group);
  world.add(village.group, rider, sky, flakes);
  const title = createTitle();
  foreground.add(title);
  let slot = new THREE.Group();
  let scroll: THREE.Group | undefined;
  let report: HTMLElement | null = null;
  const reportSize = new THREE.Vector2();
  let width = 0, height = 0, last = 0, lift = 0, lastIdle = false;
  const pointer = new THREE.Vector2();
  const cursor = new THREE.Vector2();
  const look = new THREE.Vector3();
  let sheet: Sheet | null = null;
  let pressed = false, hover = false, spin = 0;
  function move(e: PointerEvent) {
    cursor.set(2 * e.clientX / width - 1, 1 - 2 * e.clientY / height);
    hover = e.target instanceof Element && !!e.target.closest(".check-button");
  }
  const ray = new THREE.Raycaster();
  function press(e: PointerEvent) {
    move(e);
    if (lastIdle && e.target === renderer.domElement) {
      ray.setFromCamera(cursor, camera);
      if (ray.intersectObject(letter.group, true).length) {
        document.getElementById("audit-target")?.focus({ preventScroll: true });
      }
    }
    pressed = true;
    if (e.target === renderer.domElement) spin = Math.sign(cursor.x || 1) * .35;
  }
  function up() { pressed = false; }
  function placeSlot() {
    foreground.remove(slot);
    release(slot);
    slot = mailSlot();
    foreground.add(slot);
  }
  function resize() {
    width = host.clientWidth || 1;
    height = host.clientHeight || 1;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6, Math.sqrt(2300000 / (width * height))));
    renderer.setSize(width, height);
    flakes.material.uniforms.density.value = renderer.getPixelRatio();
    Object.assign(overlay, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
    overlay.updateProjectionMatrix();
    title.scale.setScalar(Math.min(width * .83, height * .89, 890));
    title.position.y = height * .365 - (width < 700 ? 10 : 0);
    placeSlot();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerdown", press);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  return {
    setSheet(value) { sheet = value; },
    render(frame) {
      const { beat, t, seconds, reducedMotion } = frame;
      const dt = Math.min(.08, Math.max(.001, seconds - last));
      last = seconds;
      const idle = beat === "idle";
      if (idle && (!lastIdle || !slot.children.length)) placeSlot();
      if (beat === "result" && !report?.isConnected) report = document.querySelector(".result-focus");
      if (beat !== "result") report = null;
      if (report) {
        const rect = report.getBoundingClientRect();
        if (!scroll || rect.width !== reportSize.x || rect.height !== reportSize.y) {
          if (scroll) {
            foreground.remove(scroll);
            release(scroll);
          }
          scroll = certificate(rect.width, rect.height);
          foreground.add(scroll);
          reportSize.set(rect.width, rect.height);
        }
        scroll.position.set(rect.left + (rect.width - width) / 2, (height - rect.height) / 2 - rect.top, 0);
      }
      if (scroll) scroll.visible = !!report;
      slot.visible = title.visible = idle;
      lastIdle = idle;
      const step = reducedMotion ? 1 : 1 - Math.exp(-4.8 * dt);
      pointer.lerp(cursor, step);
      const px = reducedMotion ? 0 : pointer.x;
      const py = reducedMotion ? 0 : pointer.y;
      spin = damp(spin, 0, 3, dt);
      const isNice = sheet?.tier === "CERTIFIED_NICE" || sheet?.tier === "MOSTLY_NICE";
      const airborne = beat === "nice" ? smoothstep(t, .36, .75) : beat === "result" && isNice ? 1 : 0;
      lift = THREE.MathUtils.lerp(lift, airborne * 5, step);
      rider.position.y = lift + (reducedMotion ? 0 : airborne * Math.sin(seconds * 2) * .11);
      rider.rotation.y = (idle ? px * .16 : 0) + (reducedMotion ? 0 : spin) + airborne * .26;
      const stamp = beat === "nice" || beat === "naughty";
      const movie = beat === "read" || beat === "waiting" || beat === "laugh" || stamp;
      const close = beat === "read" ? smoothstep(t, .08, .29) * (1 - smoothstep(t, .67, .96)) : 0;
      const flying = beat === "nice" ? smoothstep(t, .18, .45) : airborne;
      const baseDistance = idle ? 10.9 : movie ? 8.7 : 9.8;
      const wideShot = Math.max(baseDistance, 5.25 / camera.aspect);
      const closeUp = Math.max(4.6, 1.7 + 3.7 / camera.aspect);
      const onPaper = THREE.MathUtils.lerp(wideShot, closeUp, reducedMotion ? 0 : close);
      const distance = THREE.MathUtils.lerp(onPaper, Math.max(11.1, 8.3 / camera.aspect), flying);
      const focusY = beat === "laugh" ? 3.16 : idle ? 2.78 : 2.42 - flying * .32;
      const resultShift = beat === "result" && width > 800 ? -distance * .13 * camera.aspect : 0;
      if (!camera.position.z) {
        camera.position.set(0, 3.25, distance);
        look.set(0, focusY, 0);
      }
      camera.position.lerp(new THREE.Vector3(px * .57 + airborne * 1.65 + resultShift, 3.25 + py * .3 + lift - close * .94, distance), step);
      look.lerp(new THREE.Vector3(resultShift, focusY + lift - close * .46, close * 1.5), step);
      camera.lookAt(look);
      sky.position.copy(camera.position);
      flakes.material.uniforms.clock.value = reducedMotion ? 0 : seconds;
      village.update(reducedMotion ? 0 : seconds);
      santa.update(frame, pointer);
      letter.update(frame, sheet);
      const tuck = beat === "nice" ? smoothstep(t, .35, .53)
        : beat === "naughty" ? smoothstep(t, .2, .37) * (1 - smoothstep(t, .77, .9))
        : airborne;
      letter.group.position.y = 2 - tuck * 1.2;
      letter.group.scale.setScalar(1 - tuck);
      letter.group.visible = tuck < .995;
      sleigh.update(frame, sheet);
      renderer.clear();
      renderer.render(world, camera);
      if (idle) {
        title.rotation.set(-.025 - py * .036, px * .045, Math.sin(reducedMotion ? 0 : seconds * .75) * .009);
        const key = slot.getObjectByName("send");
        if (key) key.position.y = damp(key.position.y, hover ? pressed ? -3 : 3 : 0, 15, dt);
      }
      if (idle || report) {
        renderer.clearDepth();
        renderer.render(foreground, overlay);
      }
    },
    dispose() {
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      release(world);
      release(foreground);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
