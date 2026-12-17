import * as THREE from "three";

// A gently bowed certificate, with cylindrical rolls and brass finials.
// Typeset the long, selectable evidence separately for keyboard and zoom users.
export function certificate(width: number, height: number) {
  const group = new THREE.Group();
  const page = new THREE.PlaneGeometry(width, height, 32, 24);
  const p = page.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / width;
    const v = p.getY(i) / height;
    p.setZ(i, 11 * Math.cos(5 * u) + 7 * Math.sin(6 * v) + 10 * Math.pow(2 * v, 8));
  }
  page.computeVertexNormals();
  const paper = new THREE.MeshStandardMaterial({ color: 0xffefca, emissive: 0x5d5138, roughness: .83 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0xaf5422, metalness: .22 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc764, metalness: .23 });
  group.add(new THREE.Mesh(page, paper));
  for (const side of [-1, 1]) {
    const roller = new THREE.Group();
    roller.position.set(0, side * height / 2, 15);
    roller.rotation.z = Math.PI / 2;
    group.add(roller);
    roller.add(new THREE.Mesh(new THREE.CylinderGeometry(15, 15, width + 8, 32), paper));
    for (const sign of [-1, 1]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 8, 24), bronze);
      collar.position.y = sign * (width / 2 + 6);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(11, 24, 12), gold);
      knob.position.y = sign * (width / 2 + 12);
      roller.add(collar, knob);
    }
  }
  return group;
}
