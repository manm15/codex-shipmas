import * as THREE from "three";
import type { Frame, Sheet } from "../lib/santaFallback";

const red = "#ba1731", pine = "#145146", ink = "#241919", brass = "#ad7033";
const ease = (x: number) => THREE.MathUtils.smoothstep(x, 0, 1);
type Pen = CanvasRenderingContext2D;

function stationery(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d")!;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return { map, c };
}

// Make the fibres once, so the grain stays fixed as the pages turn.
function paper(c: Pen) {
  const { width, height } = c.canvas;
  const g = c.createLinearGradient(0, 0, width * .12, height);
  g.addColorStop(0, "#ffedc7");
  g.addColorStop(.5, "#fff6e3");
  g.addColorStop(1, "#f3d5a5");
  c.fillStyle = g;
  c.fillRect(0, 0, width, height);
  let seed = 29;
  for (let i = 0; i < width * height / 14; i++) {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
    c.fillStyle = seed & 1 ? "#fff9db66" : "#80390019";
    c.fillRect((seed & 65535) / 65536 * width, (seed >>> 16) / 65536 * height, 3, 1.4);
  }
}

function airmail(c: Pen) {
  const { width, height } = c.canvas;
  c.save();
  c.beginPath();
  c.rect(6, 6, width - 12, height - 12);
  c.rect(34, 34, width - 68, height - 68);
  c.clip("evenodd");
  c.transform(1, 0, -.75, 1, 0, 0);
  for (let x = 0; x < width + height; x += 74) {
    c.fillStyle = x % 148 ? "#bd2337" : "#285c78";
    c.fillRect(x, 0, 45, height);
  }
  c.restore();
}

function envelope() {
  const pouch = new THREE.Group();
  const { c, map } = stationery(1175, 510);
  paper(c);
  // Side gussets sit behind a folded pocket with a shadow along its seams.
  c.save();
  c.clip(new Path2D("M0 0H1175L587 290Z"));
  c.fillStyle = "#77412b";
  c.fillRect(0, 0, 1175, 290);
  c.fillStyle = "#efd7a9";
  c.fillRect(95, 39, 985, 255);
  c.fillStyle = "#b6915f";
  c.fillRect(95, 64, 985, 4);
  c.fillRect(95, 75, 985, 2);
  c.restore();
  c.shadowColor = "#6f3619aa";
  c.shadowBlur = 15;
  c.lineWidth = 3;
  c.strokeStyle = "#d6ae82";
  const pocket = new Path2D("M0 510L495 188Q586 140 680 188L1175 510Z");
  const fold = c.createLinearGradient(0, 179, 0, 455);
  fold.addColorStop(0, "#cf9f72");
  fold.addColorStop(.56, "#ffeac8");
  fold.addColorStop(1, "#efd1a4");
  c.fillStyle = fold;
  c.fill(pocket);
  c.stroke(pocket);
  c.shadowBlur = 0;
  c.shadowColor = "transparent";
  const contact = c.createRadialGradient(587, 282, 80, 587, 282, 124);
  contact.addColorStop(0, "#6a3019a3");
  contact.addColorStop(1, "#6a301900");
  c.fillStyle = contact;
  c.fillRect(450, 150, 275, 268);
  airmail(c);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.02, .045),
    new THREE.MeshStandardMaterial({ map, roughness: .94 }));
  pouch.add(body);

  const flap = new THREE.Group();
  flap.position.set(0, .51, .045);
  pouch.add(flap);
  const cover = stationery(1175, 510);
  const pen = cover.c;
  paper(pen);
  airmail(pen);
  pen.textAlign = "center";
  pen.fillStyle = pine;
  pen.font = "bold italic 94px Georgia, serif";
  pen.fillText("North Pole", 587, 156);
  for (const x of [330, 844]) {
    pen.save();
    pen.translate(x, 122);
    pen.fillStyle = brass;
    pen.fill(new Path2D("M0 -31 Q3 -3 24 0 Q3 3 0 31 Q-3 3 -24 0 Q-3 -3 0 -31"));
    pen.restore();
  }
  pen.lineWidth = 5;
  pen.strokeStyle = "#c8995c";
  pen.stroke(new Path2D("M32 4L535 268Q587 294 640 268L1143 4"));

  const outline = new THREE.Shape();
  outline.moveTo(-1.175, 0);
  outline.lineTo(-.12, -.571);
  outline.quadraticCurveTo(0, -.64, .12, -.571);
  outline.lineTo(1.175, 0);
  const face = new THREE.ShapeGeometry(outline);
  const pos = face.attributes.position;
  for (let i = 0; i < pos.count; i++)
    face.attributes.uv.setXY(i, pos.getX(i) / 2.35 + .5, 1 + pos.getY(i) / 1.02);
  const front = new THREE.Mesh(face, new THREE.MeshStandardMaterial({ map: cover.map }));
  const lining = new THREE.Mesh(face, new THREE.MeshStandardMaterial({
    color: "#be8950", side: THREE.BackSide,
  }));
  flap.add(front, lining);
  pouch.add(waxSeal());
  return { pouch, flap };
}

function waxSeal() {
  const seal = new THREE.Group();
  seal.position.set(0, -.024, .059);
  // Lathe a thumbprint and a raised rim, leaving an irregular pool of wax.
  const profile = [[0, .056], [.125, .056], [.13, .047], [.136, .07],
    [.147, .073], [.155, .068], [.17, .038], [.19, .03], [.2, .012], [.195, -.01], [0, -.01]];
  const wax = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 72);
  wax.rotateX(Math.PI / 2);
  const p = wax.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), a = Math.atan2(x, y);
    const r = 1 + ease((Math.hypot(x, y) - .14) / .055) *
      (.05 * Math.sin(5 * a) + .038 * Math.cos(9 * a) - .024 * Math.cos(13 * a));
    p.setXY(i, x * r, y * r);
  }
  wax.computeVertexNormals();
  seal.add(new THREE.Mesh(wax, new THREE.MeshStandardMaterial({ color: "#c01025", roughness: .35 })));

  const flake = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const arm = [[-.011, .02], [-.01, .052], [-.032, .065], [-.025, .079],
      [-.009, .07], [-.009, .106], [0, .117], [.009, .106], [.009, .07],
      [.025, .079], [.032, .065], [.01, .052], [.011, .02]];
    for (const [x, y] of arm) {
      const X = Math.cos(a) * x + Math.sin(a) * y;
      const Y = Math.cos(a) * y - Math.sin(a) * x;
      if (i === 0 && x === arm[0][0] && y === arm[0][1]) flake.moveTo(X, Y);
      else flake.lineTo(X, Y);
    }
  }
  flake.closePath();
  const snowflake = new THREE.Mesh(new THREE.ExtrudeGeometry(flake,
    { depth: .008, bevelSegments: 2, bevelSize: .002, bevelThickness: .003 }),
    new THREE.MeshStandardMaterial({ color: "#f7c365", roughness: .36, metalness: .45 }));
  snowflake.position.z = .057;
  seal.add(snowflake);
  return seal;
}

function subject(c: Pen, text: string) {
  const chars = Array.from(text.trim());
  const lines: string[] = [];
  const size = chars.length < 18 ? 86 : chars.length < 50 ? 63 : 50;
  c.font = `bold ${size}px Georgia, serif`;
  const limit = size === 50 ? 3 : 2;
  while (chars.length && lines.length < limit) {
    let end = 1;
    while (end < chars.length && c.measureText(chars.slice(0, end + 1).join("")).width < 757)
      end++;
    if (end < chars.length) {
      const word = chars.lastIndexOf(" ", end);
      const path = chars.lastIndexOf("/", end - 1) + 1;
      if (word > end / 2) end = word;
      else if (path > end / 2) end = path;
    }
    lines.push(chars.splice(0, end).join(""));
    if (chars[0] === " ") chars.shift();
  }
  if (chars.length) lines[limit - 1] += "…";
  c.fillStyle = ink;
  c.textBaseline = "middle";
  lines.forEach((line, i) => c.fillText(line, 512, 353 + size * 1.05 * (i - (lines.length - 1) / 2), 755));
  c.textBaseline = "alphabetic";
}

function listPage() {
  const { c, map } = stationery(1024, 1024);
  paper(c);
  c.strokeStyle = "#c68c47";
  c.lineWidth = 3;
  c.strokeRect(23, 20, 978, 980);
  c.lineWidth = 1;
  c.strokeRect(30, 27, 964, 966);
  c.fillStyle = "#ac7445";
  c.fillRect(93, 180, 838, 2);
  c.fill(new Path2D("M90 529H454V531H90ZM570 529H934V531H570Z"));
  const blank = document.createElement("canvas");
  blank.width = blank.height = 1024;
  blank.getContext("2d")!.drawImage(c.canvas, 0, 0);
  c.textAlign = "center";
  function print(sheet: Sheet, index: number, stamped: boolean) {
    c.drawImage(blank, 0, 0);
    c.fillStyle = red;
    c.font = "bold 33px Georgia, serif";
    c.fillText(sheet.demo ? "✦   NORTH POLE   •   DEMO   ✦" : "✦   NORTH POLE   ✦", 512, 76);
    c.fillStyle = pine;
    c.font = "bold 75px Georgia, serif";
    c.fillText(sheet.target, 512, 150, 820);
    const row = sheet.rows[index];
    if (row) {
      const tag = row.kind === "pr" ? "PR " + (row.ref ?? "") : "COMMIT";
      c.font = "bold 36px sans-serif";
      c.fillText(`${tag}   /   ${row.repo}`, 512, 232, 790);
      c.font = "bold 34px monospace";
      c.fillText(row.utc.slice(0, 16).replace("T", " ") + " UTC", 512, 487, 824);
      c.font = "bold 26px monospace";
      c.fillText(`${index + 1}/${sheet.rows.length}`, 512, 540, 104);
    }
    if (stamped) {
      const nice = sheet.tier === "MOSTLY_NICE" || sheet.tier === "CERTIFIED_NICE";
      c.save();
      c.translate(512, 350);
      c.rotate(-.075);
      c.strokeStyle = c.fillStyle = nice ? pine : red;
      c.lineWidth = 13;
      c.strokeRect(-363, -78, 726, 156);
      c.lineWidth = 3;
      c.strokeRect(-349, -64, 698, 128);
      c.font = "900 119px Georgia, serif";
      c.fillText(nice ? "★ NICE ★" : "NAUGHTY", 0, 42, 650);
      c.restore();
    } else if (row) {
      c.fillStyle = "#f9d279";
      c.fill(new Path2D("M68 262L945 252L936 311L953 392L943 435L84 443L69 397L79 356Z"));
      subject(c, row.label);
    } else {
      subject(c, "No public activity found");
    }
    map.needsUpdate = true;
  }
  let cachedSheet: Sheet | null = null;
  let cachedIndex = -1;
  let panels: HTMLCanvasElement[] = [];
  function feed(sheet: Sheet, progress: number) {
    const cursor = THREE.MathUtils.clamp(progress, 0, 1) * Math.max(0, sheet.rows.length - 1);
    const index = Math.floor(cursor);
    // Keep only the two adjacent sections in memory. Their ink and fibres
    // travel together over the continuous paper, without replacing a page.
    if (cachedSheet !== sheet || cachedIndex !== index) {
      panels = [index, Math.min(index + 1, sheet.rows.length - 1)].map(i => {
        print(sheet, Math.max(0, i), false);
        const panel = document.createElement("canvas");
        panel.width = 1024;
        panel.height = 600;
        panel.getContext("2d")!.drawImage(c.canvas, 0, 0, 1024, 600, 0, 0, 1024, 600);
        return panel;
      });
      cachedSheet = sheet;
      cachedIndex = index;
    }
    c.drawImage(blank, 0, 0);
    const offset = (cursor - index) * 600;
    panels.forEach((panel, i) => c.drawImage(panel, 0, i * 600 - offset));
    map.needsUpdate = true;
    return cursor;
  }
  return { map, print, feed };
}

// The tail wraps round a spiral. Vertices are spaced by arc length, so the
// print keeps its proportions through the bend as the list feeds out.
function roll() {
  const columns = 12, rows = 108;
  const geometry = new THREE.PlaneGeometry(2.16, 2.16, columns, rows);
  const pos = geometry.attributes.position;
  if (pos instanceof THREE.BufferAttribute) pos.setUsage(THREE.DynamicDrawUsage);
  function bend(open: number, flex: number, recoil: number) {
    const edge = 1.38 * open;
    const step = 2.16 / rows;
    let angle = 0, y = .19 + .6 * open, z = .164 - recoil;
    for (let j = 0; j <= rows; j++) {
      const distance = j * step;
      if (j > 0) {
        const wrapped = Math.max(0, distance - edge);
        const turn = Math.min(step, wrapped) / (.119 - .03 * wrapped);
        y -= Math.cos(angle + turn / 2) * step;
        z += Math.sin(angle + turn / 2) * step;
        angle += turn;
      }
      for (let i = 0; i <= columns; i++) {
        const u = 2 * i / columns - 1;
        const bulge = 1 - u * u;
        pos.setXYZ(j * (columns + 1) + i, 1.08 * u, y - bulge * .017,
          z + bulge * (.047 + flex * .014) + open * .025 * Math.sin(distance * 4 + u + flex));
      }
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { geometry, bend };
}

export function createLetter() {
  const group = new THREE.Group();
  group.position.set(0, 2, 1.45);
  const { pouch, flap } = envelope();
  const page = listPage();
  const { geometry, bend } = roll();
  const scroll = new THREE.Group();
  scroll.add(
    new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: page.map, roughness: .95 })),
    new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ side: THREE.BackSide, color: "#f7deaf" })),
  );
  scroll.visible = false;
  group.add(pouch, scroll);
  let lastSheet: Sheet | null = null, lastStamp = false;

  function update(frame: Frame, sheet: Sheet | null, manualProgress?: number) {
    const { beat, t, reducedMotion } = frame;
    const time = reducedMotion ? 0 : frame.seconds;
    const reading = beat === "read";
    const waiting = beat === "waiting";
    const verdict = beat === "nice" || beat === "naughty" || beat === "result";
    const inspecting = manualProgress !== undefined;
    const flight = waiting && !reducedMotion ? ease(t / .55) : 1;
    group.position.set(-5 * (1 - flight), 2 + 2.3 * Math.sin(flight * Math.PI) + 1.5 * (1 - flight), 1.45 + 3 * (1 - flight));
    group.scale.setScalar(1 + .3 * (1 - flight));
    const lifted = inspecting ? 1 : beat === "idle" ? 0 : waiting ? (reducedMotion ? 1 : ease((t - .65) / .3)) : 1;
    pouch.position.y = -.32 * lifted;
    flap.rotation.x = -(Math.PI + .32) * lifted;
    group.rotation.z = (1 - flight) * -.65 - .024 * (1 - lifted) + .009 * Math.sin(time * 2.1);
    group.rotation.x = -.067 + .014 * Math.cos(time * 2.1);
    scroll.visible = sheet !== null && (inspecting || (!waiting && beat !== "idle"));
    if (!sheet || !scroll.visible) return;

    const open = reading && !inspecting && !reducedMotion ? ease(t * 4.8) : 1;
    const stamped = !inspecting && verdict && (beat === "result" || t >= .105 || reducedMotion);
    const recoil = stamped && beat !== "result" && !reducedMotion
      ? .037 * (1 - ease((t - .105) * 13)) : 0;
    const progress = inspecting ? THREE.MathUtils.clamp(manualProgress!, 0, 1)
      : reading ? THREE.MathUtils.clamp((t - .15) / .8, 0, 1) : 1;
    const cursor = progress * Math.max(0, sheet.rows.length - 1);
    bend(open, Math.sin(time * 2.2 + cursor * Math.PI * 2), recoil);
    if (!stamped) {
      page.feed(sheet, progress);
      lastStamp = false;
    } else if (sheet !== lastSheet || !lastStamp) {
      page.print(sheet, Math.max(0, sheet.rows.length - 1), true);
      lastSheet = sheet;
      lastStamp = true;
    }
  }
  return { group, update };
}
