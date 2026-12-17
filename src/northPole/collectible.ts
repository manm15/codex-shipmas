import * as THREE from 'three';

/** Fictional keepsakes only: no credit, entitlement, or redeemable value. */
export const collectibles: ReadonlyArray<{ id: string; name: string; description: string }> = [
  { id: 'aurora-token', name: 'Aurora Token', description: 'A mint-and-gold OpenAI-inspired keepsake. A fictional virtual prop; not redeemable.' },
  { id: 'codex-orbit', name: 'Codex Orbit', description: 'A tiny code constellation in a frosted orbital frame. A fictional virtual prop; not redeemable.' },
  { id: 'winter-terminal', name: 'Winter Terminal', description: 'A pocket terminal glowing with holiday possibility. A fictional virtual prop; not redeemable.' },
];

export function createCollectible(): {
  group: THREE.Group;
  update: (id: string | null, opening: number, seconds: number, reducedMotion: boolean) => void;
} {
  const group = new THREE.Group();
  group.name = 'Fictional virtual keepsake — no redeemable value';
  const gold = new THREE.MeshStandardMaterial({ color: 0xf5cf79, metalness: .8, roughness: .23 });
  const mint = new THREE.MeshStandardMaterial({ color: 0x74f8ca, metalness: .35, roughness: .22, emissive: 0x126e53, emissiveIntensity: .35 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x092b36, metalness: .45, roughness: .3 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xe9fff4, metalness: .1, roughness: .35 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xb3ffe1, emissive: 0x5affba, emissiveIntensity: 1.2, roughness: .2 });
  const coral = new THREE.MeshStandardMaterial({ color: 0xff7b81, emissive: 0xb63847, emissiveIntensity: .3 });
  function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
  }
  function ring(parent: THREE.Object3D, radius: number, tube: number, material: THREE.Material, z = 0) {
    return mesh(new THREE.TorusGeometry(radius, tube, 12, 64), material, parent, 0, 0, z);
  }
  function bar(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, material: THREE.Material, radius = .035) {
    const delta = b.clone().sub(a);
    const m = mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 10), material, parent);
    m.position.copy(a).add(b).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    return m;
  }
  function chevron(parent: THREE.Object3D, x: number, direction: number, z: number, material: THREE.Material) {
    bar(parent, new THREE.Vector3(x + direction * .19, .25, z), new THREE.Vector3(x, 0, z), material);
    bar(parent, new THREE.Vector3(x, 0, z), new THREE.Vector3(x + direction * .19, -.25, z), material);
  }
  const token = new THREE.Group(); token.name = 'Aurora Token'; group.add(token);
  const coin = mesh(new THREE.CylinderGeometry(.8, .8, .15, 64), gold, token); coin.rotation.x = Math.PI / 2;
  const inset = mesh(new THREE.CylinderGeometry(.7, .7, .17, 64), navy, token); inset.rotation.x = Math.PI / 2;
  ring(token, .72, .025, mint, .105);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const loop = mesh(new THREE.TorusGeometry(.255, .047, 10, 32), mint, token, Math.cos(a) * .235, Math.sin(a) * .235, .17 + i * .003);
    loop.scale.set(1, .8, 1); loop.rotation.z = a;
  }
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16;
    const detail = mesh(new THREE.BoxGeometry(.025, .075, .025), ivory, token, Math.cos(a) * .765, Math.sin(a) * .765, .092);
    detail.rotation.z = a - Math.PI / 2;
  }
  ring(token, .11, .025, gold).position.y = .91;

  const orbit = new THREE.Group(); orbit.name = 'Codex Orbit'; group.add(orbit);
  const core = mesh(new THREE.OctahedronGeometry(.53), mint, orbit);
  const frame = ring(orbit, .88, .032, gold); frame.rotation.x = .48;
  const frame2 = ring(orbit, .88, .023, ivory); frame2.rotation.y = .85; frame2.rotation.z = .55;
  const code = new THREE.Group(); code.position.z = .57; orbit.add(code);
  chevron(code, -.3, 1, 0, navy); chevron(code, .3, -1, 0, navy);
  bar(code, new THREE.Vector3(.08, .25, 0), new THREE.Vector3(-.08, -.25, 0), navy, .025);
  const moons: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) moons.push(mesh(new THREE.IcosahedronGeometry(i === 0 ? .1 : .065), i === 0 ? coral : gold, orbit));

  const terminal = new THREE.Group(); terminal.name = 'Winter Terminal'; group.add(terminal);
  mesh(new THREE.BoxGeometry(1.43, 1.15, .4), ivory, terminal, 0, .08);
  mesh(new THREE.BoxGeometry(1.25, .88, .045), navy, terminal, 0, .13, .225);
  mesh(new THREE.BoxGeometry(1.15, .045, .03), mint, terminal, 0, .49, .258);
  const prompt = new THREE.Group(); terminal.add(prompt); prompt.position.set(-.32, .19, .26); prompt.scale.setScalar(.55);
  chevron(prompt, 0, -1, 0, glow);
  mesh(new THREE.BoxGeometry(.27, .035, .025), glow, terminal, .02, .08, .26);
  mesh(new THREE.BoxGeometry(.66, .025, .025), mint, terminal, -.12, -.08, .26);
  mesh(new THREE.BoxGeometry(.43, .025, .025), mint, terminal, -.23, -.17, .26);
  const cursor = mesh(new THREE.BoxGeometry(.09, .13, .025), glow, terminal, .28, .17, .26);
  mesh(new THREE.BoxGeometry(.2, .25, .22), gold, terminal, 0, -.58);
  mesh(new THREE.BoxGeometry(.8, .09, .47), navy, terminal, 0, -.73);
  for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(.035, 10, 8), i === 0 ? coral : gold, terminal, .36 + .1 * i, -.39, .23);
  // Little gilded holly leaves distinguish this terminal from ordinary hardware.
  for (let i = 0; i < 2; i++) {
    const leaf = mesh(new THREE.OctahedronGeometry(.18), mint, terminal, .48 + .15 * i, .66, .11);
    leaf.scale.set(.55, 1, .3); leaf.rotation.z = i ? -.7 : .7;
  }
  mesh(new THREE.SphereGeometry(.065, 12, 8), coral, terminal, .56, .59, .2);

  const models = [token, orbit, terminal];
  // A permanent, legible stamp travels with each exported keepsake.
  const stampCanvas = document.createElement('canvas');
  stampCanvas.width = 768; stampCanvas.height = 128;
  const stampContext = stampCanvas.getContext('2d');
  if (stampContext) {
    stampContext.fillStyle = '#092b36'; stampContext.fillRect(0, 0, 768, 128);
    stampContext.fillStyle = '#f5cf79'; stampContext.textAlign = 'center';
    stampContext.font = 'bold 38px sans-serif'; stampContext.fillText('NOVELTY • VIRTUAL PROP', 384, 53);
    stampContext.font = '27px sans-serif'; stampContext.fillText('NOT REDEEMABLE', 384, 98);
  }
  const stampTexture = new THREE.CanvasTexture(stampCanvas);
  stampTexture.colorSpace = THREE.SRGBColorSpace;
  const stampMaterial = new THREE.MeshBasicMaterial({ map: stampTexture, side: THREE.DoubleSide });
  models.forEach(model => {
    const stamp = mesh(new THREE.PlaneGeometry(1.25, .208), stampMaterial, model, 0, -1.02, .3);
    stamp.name = 'NOVELTY — VIRTUAL PROP — NOT REDEEMABLE';
  });
  const sparkles = new THREE.Group(); sparkles.name = 'Opening flourish'; group.add(sparkles);
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 20; i++) sparks.push(mesh(new THREE.OctahedronGeometry(.055), i % 3 ? gold : mint, sparkles));
  group.visible = false;
  return { group, update(id, opening, seconds, reducedMotion) {
    const index = collectibles.findIndex(item => item.id === id);
    group.visible = index >= 0 && opening > .001;
    const progress = THREE.MathUtils.clamp(opening, 0, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    models.forEach((model, i) => {
      model.visible = i === index;
      model.scale.setScalar(Math.max(.001, ease * (reducedMotion ? 1 : 1 + Math.sin(progress * Math.PI) * .16)));
      model.position.y = reducedMotion ? 0 : (1 - ease) * -.6 + Math.sin(seconds * 1.7) * .055 * ease;
      model.rotation.set(0, reducedMotion ? 0 : Math.sin(seconds * .65) * .2 + (1 - ease) * Math.PI * 2, reducedMotion ? 0 : Math.sin(seconds * .9) * .045);
    });
    core.rotation.y = reducedMotion ? 0 : seconds * .3;
    moons.forEach((moon, i) => {
      const a = (reducedMotion ? 0 : seconds * .6) + i * Math.PI * 2 / 3;
      moon.position.set(Math.cos(a) * .88, Math.sin(a) * .78, Math.sin(a) * .4);
    });
    cursor.visible = reducedMotion || Math.sin(seconds * 4) > -.3;
    sparkles.visible = !reducedMotion && progress > .05 && progress < .98;
    sparks.forEach((spark, i) => {
      const a = i * 2.39996;
      const distance = .45 + progress * (1 + (i % 4) * .15);
      spark.position.set(Math.cos(a) * distance, Math.sin(a) * distance + .3 * progress, Math.sin(i * 7) * .4);
      spark.scale.setScalar(Math.sin(progress * Math.PI));
      spark.rotation.set(seconds + i, seconds * .5, a);
    });
  } };
}
