import * as THREE from "three";
import art from "./title.json";

// Flattened outlines of the Fraunces Black wordmark and its joined backplate.
// Each shape stores an outer contour followed by its counters.
type Rim = [outset: number, depth: number, shade: number, highlight: number];

const enamel: Rim[] = [
  [0, 0, 0xffedae, 0xffffff],
  [6, 6, 0xe09b49, 0xfff8c1],
  [8, 12, 0xae5d2a, 0xffcf75],
  [8, 65, 0x81231d, 0xffb052],
  [12, 73, 0x810d18, 0x9a1621],
];
const frame: Rim[] = [
  [0, 76, 0xf43a2a, 0xff7652],
  [10, 88, 0xa00b1e, 0xfe6751],
  [12, 100, 0x730c1d, 0xb01d27],
  [24, 100, 0xd87e21, 0xffc646],
  [43, 108, 0xffc454, 0xffffbb],
  [49, 117, 0xe29a2f, 0xffda78],
  [49, 184, 0x851c19, 0xd28429],
  [45, 192, 0x580e1d, 0x911421],
];

/** A single indexed mesh with baked highlights, facing +Z and one unit wide. */
export function createTitle(): THREE.Group {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  function extrude(shapes: number[][][], profile: Rim[], low: number, high: number) {
    const bottom = new THREE.Color(low);
    const top = new THREE.Color(high);
    const color = new THREE.Color();
    const bands = profile.map(([radius, depth, dark, light]) => ({
      radius, depth, dark: new THREE.Color(dark), light: new THREE.Color(light),
    }));

    for (const shape of shapes) {
      const loops = shape.map((coords) => {
        const loop: THREE.Vector2[] = [];
        for (let i = 0; i < coords.length; i += 2) {
          loop.push(new THREE.Vector2(coords[i], coords[i + 1]));
        }
        return loop;
      });

      // The front cap and rim use separate vertices for a crisp color break.
      const base = positions.length / 3;
      const cap = THREE.ShapeUtils.triangulateShape(loops[0], loops.slice(1));
      for (const [a, b, c] of cap) indices.push(base + a, base + b, base + c);
      for (const loop of loops) {
        for (const p of loop) {
          const height = p.y + 970 * (p.x / 9700 - 0.5) ** 2;
          const tint = THREE.MathUtils.clamp(height / 600, 0, 1);
          color.lerpColors(bottom, top, tint);
          positions.push(p.x, p.y, -bands[0].depth);
          colors.push(color.r, color.g, color.b);
        }
      }

      for (const loop of loops) {
        const start = positions.length / 3;
        const n = loop.length;
        for (let i = 0; i < n; i++) {
          const p = loop[i];
          const before = p.clone().sub(loop[(i + n - 1) % n]).normalize();
          const after = loop[(i + 1) % n].clone().sub(p).normalize();
          const normal = before.add(after).normalize();
          const nx = normal.y;
          const ny = -normal.x;
          const miter = 1 / Math.max(0.6, normal.dot(after));
          const shine = (1 + ny * 0.8 - nx * 0.6) / 2;
          const current = start + i * bands.length;
          const next = start + ((i + 1) % n) * bands.length;

          for (let k = 0; k < bands.length; k++) {
            const { radius, depth, dark, light } = bands[k];
            const offset = depth - bands[0].depth;
            positions.push(
              p.x + nx * radius * miter + offset * 0.12,
              p.y + ny * radius * miter - offset * 0.51,
              -depth,
            );
            color.lerpColors(dark, light, shine);
            colors.push(color.r, color.g, color.b);
            if (k) {
              const a = current + k;
              const b = next + k;
              indices.push(a - 1, a, b, a - 1, b, b - 1);
            }
          }
        }
      }
    }
  }

  extrude(art.backing, frame, 0xac081e, 0xfa2f34);
  extrude(art.letters, enamel, 0xffe9b2, 0xfffdf0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.center();
  const scale = 1 / geometry.boundingBox!.getSize(new THREE.Vector3()).x;
  geometry.scale(scale, scale, scale);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  return new THREE.Group().add(new THREE.Mesh(geometry, material));
}
