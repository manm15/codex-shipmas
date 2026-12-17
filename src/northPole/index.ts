import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Sheet, Stage } from "@/lib/santaFallback";
import { createSanta } from "./santa";
import { createVillage } from "./village";
import { createLetter } from "./letter";
import { createSleigh } from "./sleigh";
import { createAtmosphere } from "./atmosphere";
import { sampleFlight } from "./flight";
import { createProps } from "./props";
import { createTitle } from "./title";

const { smoothstep, damp } = THREE.MathUtils;

function lighting(scene: THREE.Scene) {
  const key = new THREE.DirectionalLight(0xffe0ba, 2.1);
  key.position.set(-4, 7, 5);
  const rim = new THREE.DirectionalLight(0xaccfff, 2);
  rim.position.set(5, 4, -4);
  scene.add(new THREE.HemisphereLight(0xfff5ff, 0xa5b6e5, 1.55), key, rim);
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
  const atmosphere = createAtmosphere();
  const santa = createSanta();
  const letter = createLetter();
  const village = createVillage();
  const sleigh = createSleigh();
  const rider = new THREE.Group();
  rider.add(santa.group, letter.group, sleigh.group);
  world.add(village.group, rider, atmosphere.group);
  const title = createTitle();
  foreground.add(title);
  let slot = new THREE.Group();
  const keepsakes = createProps();
  foreground.add(keepsakes.group);
  keepsakes.group.visible = false;
  let width = 0, height = 0, last = 0, lastIdle = false;
  let wave = 0, steering = 0, flyingNow = false, dragX: number | null = null;
  let hoverProp: string | null = null;
  const keys = new Set<string>();
  const pointer = new THREE.Vector2();
  const cursor = new THREE.Vector2();
  const look = new THREE.Vector3();
  const goal = new THREE.Vector3();
  let sheet: Sheet | null = null;
  let pressed = false, hover = false;
  function move(e: PointerEvent) {
    cursor.set(2 * e.clientX / width - 1, 1 - 2 * e.clientY / height);
    const target = e.target instanceof Element ? e.target : null;
    hover = !!target?.closest(".check-button");
    hoverProp = target?.closest<HTMLElement>("[data-keep]")?.dataset.keep ?? null;
    if (dragX !== null && flyingNow) steering = THREE.MathUtils.clamp((e.clientX - dragX) / 80, -1, 1);
  }
  const ray = new THREE.Raycaster();
  function greet() { wave = 1; }
  function press(e: PointerEvent) {
    move(e);
    pressed = true;
    if (e.target !== renderer.domElement) return;
    if (flyingNow) {
      dragX = e.clientX;
      renderer.domElement.setPointerCapture(e.pointerId);
    } else if (lastIdle) {
      ray.setFromCamera(cursor, camera);
      if (ray.intersectObject(letter.group, true).length) {
        document.getElementById("audit-target")?.focus({ preventScroll: true });
      } else if (ray.intersectObject(santa.group, true).length) {
        greet();
      }
    }
  }
  function up() { pressed = false; dragX = null; }
  function keyDown(e: KeyboardEvent) {
    if (!flyingNow || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    keys.add(e.key);
  }
  function keyUp(e: KeyboardEvent) { keys.delete(e.key); }
  function blur() { keys.clear(); up(); }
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
    atmosphere.resize(renderer.getPixelRatio());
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
  window.addEventListener("shipmas:wave", greet);
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  window.addEventListener("blur", blur);
  return {
    setSheet(value) { sheet = value; },
    render(frame) {
      const { beat, t, seconds, reducedMotion } = frame;
      const dt = Math.min(.08, Math.max(.001, seconds - last));
      last = seconds;
      const idle = beat === "idle";
      if (idle && (!lastIdle || !slot.children.length)) placeSlot();
      slot.visible = title.visible = idle;
      lastIdle = idle;
      const step = reducedMotion ? 1 : 1 - Math.exp(-4.8 * dt);
      pointer.lerp(cursor, step);
      const px = reducedMotion ? 0 : pointer.x;
      const py = reducedMotion ? 0 : pointer.y;
      wave = Math.max(0, wave - dt / 1.55);
      const isNice = sheet?.tier === "CERTIFIED_NICE" || sheet?.tier === "MOSTLY_NICE";
      flyingNow = beat === "nice" && t > .3;
      if (!flyingNow) keys.clear();
      const keyboard = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
      if (dragX === null) steering = damp(steering, keyboard, 6, dt);
      const progress = beat === "nice" ? THREE.MathUtils.clamp((t - .36) / .64, 0, 1)
        : beat === "result" && isNice ? 1 : 0;
      const flight = sampleFlight(progress, steering, reducedMotion);
      rider.position.lerp(goal.set(flight.x, flight.y, flight.z), step);
      rider.position.y += reducedMotion ? 0 : .008 * progress * Math.sin(seconds * 3.3);
      rider.rotation.set(
        damp(rider.rotation.x, flight.pitch, 6, dt),
        damp(rider.rotation.y, (idle ? px * .15 : 0) + flight.yaw, 6, dt),
        damp(rider.rotation.z, flight.roll, 6, dt),
      );
      const stamp = beat === "nice" || beat === "naughty";
      const movie = beat === "read" || beat === "waiting" || beat === "laugh" || stamp;
      const close = beat === "read" ? smoothstep(t, .08, .29) * (1 - smoothstep(t, .67, .96)) : 0;
      const flying = beat === "nice" ? smoothstep(t, .18, .45) : progress;
      const baseDistance = idle ? 10.9 : movie ? 8.7 : 9.8;
      const wideShot = Math.max(baseDistance, 5.25 / camera.aspect);
      const closeUp = Math.max(4.6, 1.7 + 3.7 / camera.aspect);
      const onPaper = THREE.MathUtils.lerp(wideShot, closeUp, reducedMotion ? 0 : close);
      const distance = THREE.MathUtils.lerp(onPaper, Math.max(11.1, 8.3 / camera.aspect), flying);
      const focusY = beat === "laugh" ? 3.16 : idle ? 2.78 : 2.42 - flying * .32 + (beat === "result" && width <= 800 ? 1.65 : 0);
      const resultShift = beat === "result" && width > 800 ? -distance * .13 * camera.aspect : 0;
      if (!camera.position.z) {
        camera.position.set(0, 3.25, distance);
        look.set(0, focusY, 0);
      }
      const chase = flight.intensity * (reducedMotion ? 0 : 1);
      camera.position.lerp(goal.set(
        rider.position.x + px * .57 + progress * 1.55 + resultShift + 3.9 * chase * Math.sin(progress * 5.8),
        3.25 + py * .3 + rider.position.y - close * .94 + chase * 1.15,
        rider.position.z + distance + chase,
      ), step);
      look.lerp(goal.set(
        rider.position.x + resultShift, focusY + rider.position.y - close * .46, rider.position.z + close * 1.5,
      ), step);
      camera.lookAt(look);
      camera.rotateZ(-flight.roll * .28);
      atmosphere.update(camera, seconds, flight.intensity, reducedMotion);
      village.update(reducedMotion ? 0 : seconds);
      santa.update(frame, pointer, wave, flying);
      letter.update(frame, sheet);
      const tuck = beat === "nice" ? smoothstep(t, .35, .53)
        : beat === "naughty" ? smoothstep(t, .2, .37) * (1 - smoothstep(t, .77, .9))
        : progress;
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
      const dock = beat === "result" ? document.querySelector(".keepsakes") : null;
      keepsakes.group.visible = !!dock;
      if (dock) {
        const bounds = dock.getBoundingClientRect();
        keepsakes.group.position.set(bounds.left + bounds.width / 2 - width / 2, height / 2 - bounds.top - 45, 0);
        keepsakes.group.scale.setScalar(bounds.width / 390);
        const focused = dock.contains(document.activeElement)
          ? (document.activeElement as HTMLElement).dataset.keep ?? null : null;
        keepsakes.update(seconds, hoverProp ?? focused, reducedMotion);
      }
      if (idle || dock) {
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
      window.removeEventListener("shipmas:wave", greet);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
      release(world);
      release(foreground);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
