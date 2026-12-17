export type Row = {
  kind: "commit" | "pr";
  repo: string;
  label: string;
  utc: string;
  ref?: string;
};

export type Sheet = {
  target: string;
  rows: Row[];
  score: number;
  tier: "CERTIFIED_NICE" | "MOSTLY_NICE" | "ON_THIN_ICE" | "PURE_COAL";
  demo: boolean;
};

export type Frame = {
  beat: "idle" | "waiting" | "read" | "laugh" | "naughty" | "nice" | "result";
  t: number;
  seconds: number;
  talking: number;
  reducedMotion: boolean;
};

export type Stage = {
  setSheet(sheet: Sheet | null): void;
  render(frame: Frame): void;
  dispose(): void;
};

// Everything is drawn in local coordinates on a 780 × 760 sheet of stationery.
type Paint = string | CanvasGradient;
const red = "#c8102e", wine = "#8a1430", gold = "#f5bd53", pine = "#165b43";
const white = "#fffaf0", shade = "#edceae", brown = "#643625", ink = "#262429";
const ease = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

function illustration(c: CanvasRenderingContext2D) {
  const paths = new Map<string, Path2D>();
  function path(d: string, fill: Paint, stroke?: Paint, width = 2) {
    let shape = paths.get(d);
    if (!shape) {
      shape = new Path2D(d);
      paths.set(d, shape);
    }
    c.fillStyle = fill;
    c.fill(shape);
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke(shape);
    }
  }

  function oval(x: number, y: number, rx: number, ry: number, fill: Paint) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  }

  function box(x: number, y: number, w: number, h: number, r: number, fill: Paint) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
  }

  function wash(start: number, end: number, ...colors: string[]) {
    const g = c.createLinearGradient(0, start, 0, end);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  function glint(x: number, y: number, size: number, color: Paint) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    path("M0-1 Q.07-.07.67 0 Q.07.07 0 1 Q-.07.07-.67 0 Q-.07-.07 0-1", color);
    c.restore();
  }

  function mirror(draw: (side: number) => void) {
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      draw(side);
      c.restore();
    }
  }

  function village(time: number, flight: number) {
    // A brass-edged arch frames the view of the village.
    path("M-308 620V335a308 308 0 0 1 616 0V620Z", "#c38a49", "#e4b975", 4);
    path("M-300 620V335a300 300 0 0 1 600 0V620Z", wash(36, 520, "#102539", "#235367", "#86c0be"));
    c.save();
    c.clip(new Path2D("M-300 620V335a300 300 0 0 1 600 0V620Z"));
    path("M-310 492Q-189 394 8 442T310 396V630H-310", "#e1efe8");
    for (let i = 0; i < 15; i++) {
      c.save();
      c.translate((i * 58 + 870 - flight * 590) % 870 - 435, 429 + 20 * Math.sin(i * 4));
      if (i % 3 === 0) {
        path("M0-85L-18-38H-10L-25-7H-14L-34 25H34L14-7H25L10-38H18Z", "#134149");
        path("M0-85L-18-38Q-9-45 0-42L8-53Z", "#d5eeef");
      } else {
        box(-23, -13, 46, 53, 2, i % 2 ? "#334354" : "#973833");
        path("M-28-12L0-41L28-12Z", white);
        box(-15, -3, 10, 13, 0, gold);
        box(5, -3, 10, 13, 0, gold);
      }
      c.restore();
    }
    path("M-310 457Q-153 513 0 462T310 467V625H-310", "#fffcf5");
    for (let i = 1; i <= 113; i++) {
      const x = (i * 131 + 1800 - flight * 1360 + Math.sin(i + time) * 7) % 600 - 300;
      const y = (i * 173 + time * (i % 3 + 1) * 7) % 530;
      oval(x, y, i % 3 + 1, i % 3 + 1, "#ffffffbe");
    }
    c.restore();
    mirror((side) => {
      glint(250, 305 + 28 * side, 25, gold);
      glint(339, 256 + 75 * side, 31, "#ce9338");
      glint(358, 223 + 75 * side, 12, "#ce9338");
      glint(193, 97, 18, white);
    });
  }

  function face(time: number, gaze: number, laugh: number, talking: number, waiting: number, tilt: number) {
    c.save();
    c.translate(0, 276 + Math.sin(time * 2.2) * 4 - laugh * 16);
    c.rotate(tilt);
    // Folded cap and the weighted tip.
    path("M-138-79 C-146-212-1-279 124-227 Q211-194 218-94 Q177-131 114-108 L118-65Z", wash(-230, -87, "#f34434", red, wine));
    path("M92-175Q148-199 215-100Q173-126 134-109Z", "#961029");
    path("M-114-114Q-107-171-33-210Q-92-167-93-113Z", "#ff6646");
    oval(214, -82 + 8 * Math.sin(time * 2.2 - .8), 39, 39, shade);
    oval(211, -89 + 8 * Math.sin(time * 2.2 - .8), 36, 35, white);
    // Layered whiskers and scalloped beard.
    const ivory = wash(-70, 278, white, "#fff1d4", shade);
    path("M-142-58C-216-37-179 10-190 46 Q-212 93-172 111 C-190 142-158 170-143 167 Q-149 207-103 211 Q-93 260-44 246 Q-8 302 42 249 Q83 260 102 210 Q155 209 146 166 Q197 153 171 108 Q211 87 187 38 Q207-20 143-62Z", ivory);
    mirror(() => {
      oval(144, 12, 34, 37, "#ee8a62");
      oval(149, 11, 19, 21, "#ca4b43");
    });
    oval(0, 0, 147, 122, wash(-106, 95, "#e06c49", "#ffb681", "#ff946b"));
    mirror((side) => {
      oval(101, 32, 33, 27, "#ef6754");
      oval(95, 23, 13, 5, "#ff8b6d");
      oval(115, 33, 3, 3, "#ce483e");
      oval(104, 39, 2, 2, "#ce483e");
      c.save();
      c.translate(56, -14);
      const blink = Math.abs(time % 4.5 - 3.1) < .09 || laugh > .4;
      if (blink) path("M-17 3Q0-19 17 3", "transparent", ink, 6);
      else {
        oval(-side * gaze * 5, gaze * 6, 12, 18, "#342328");
        oval(-side * (4 + gaze * 5), -6 + gaze * 6, 4, 5, white);
      }
      c.translate(0, side === 1 ? -12 * gaze : 0);
      path("M-29-30Q-29-60 9-53Q24-50 38-36Q12-43-12-29Q-26-22-29-30", white);
      c.restore();
      // Spectacles sit low enough to peer over the rims.
      c.translate(0, -waiting * 19);
      path("M16 22 Q55 1 101 14 C95 70 23 67 16 22Z", "#fffcd143", brown, 6);
      path("M16 20 Q55-1 101 12 C95 68 23 65 16 20Z M100 16L145-9", "transparent", gold, 4);
      path("M72 14L60 31M81 14L75 23", "transparent", white, 3);
    });
    path("M-149-54Q-172-109-122-125Q14-158 137-116Q171-107 150-42Q-2-84-149-54", shade);
    path("M-152-63Q-174-106-121-130Q17-165 137-122Q175-104 152-51Q-7-93-152-63", white);
    oval(0, 98, 42, 23 + talking * 18 + laugh * 24, "#5b2022");
    oval(0, 110 + talking * 12 + laugh * 19, 23, 9 + laugh * 7, "#f77868");
    mirror(() => {
      c.translate(0, -laugh * 6);
      path("M0 51C50 18 82 92 144 57C131 117 47 144 0 80Z", "#e2ba97");
      path("M-3 45C53 12 77 88 144 57C123 102 66 123-3 75Z", white);
      path("M39 127Q119 129 154 93 Q132 134 90 141Q151 136 169 116 Q141 173 91 164 Q113 157 117 151Q56 159 39 127", "#fff8e9");
    });
    oval(0, 30, 40, 33, "#ca4d40");
    oval(0, 24, 39, 32, wash(-10, 48, "#ff9d71", "#f45b42"));
    oval(-8, 7, 12, 6, "#ffc695");
    c.restore();
  }

  function mitten(open: number, waiting: number, zoom: number) {
    c.save();
    c.translate(179 + open * 42 + zoom * 162, 515 - open * 75 - waiting * 21);
    c.rotate(.84 - open * .95 - zoom * .86);
    box(-51, 39, 102, 53, 26, shade);
    box(-53, 36, 106, 46, 23, white);
    path("M-42 28C-74 3-74-24-56-21L-41-11C-51-91 37-96 43-33Q57 65-18 46Z", wash(-65, 45, "#24856b", "#0f453c"));
    path("M-37 27Q-1 48 42 24", "transparent", gold, 4);
    if (open < .5) {
      for (const angle of [0, 1.047, 2.094]) {
        c.save();
        c.translate(0, -13);
        c.rotate(angle);
        path("M0-22V22M-6-16L0-10L6-16M-6 16L0 10L6 16", "transparent", white, 2.5);
        c.restore();
      }
    } else oval(-2, -6, 28, 34, "#3e9072");
    c.restore();
  }

  function desk() {
    box(-342, 585, 684, 79, 20, wash(585, 664, "#cf8044", "#713624"));
    box(-356, 565, 712, 45, 18, wash(564, 614, "#fdb66e", "#bc6b38"));
    box(-332, 619, 664, 6, 3, "#9f522d");
    mirror(() => {
      box(260, 635, 43, 48, 9, brown);
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(287, 583);
        c.rotate(i * .68 - .84);
        path("M0 0Q15-18 18-34Q38-21 70-28Q51-12 55 6Q23 2 0 0", i === 1 ? "#144039" : pine);
        path("M0 0L48-18", "transparent", "#689656");
        c.restore();
      }
      for (let i = 0; i < 3; i++) oval(282 + 21 * Math.cos(i * 2.1), 580 + 14 * Math.sin(i * 2.1), 13, 13, red);
    });
  }

  function sleigh() {
    path("M-271 683H242Q331 683 325 615C319 565 270 607 302 622M-178 675V618M176 675V618", "transparent", "#b87620", 18);
    path("M-271 679H242Q331 679 325 611C319 561 270 603 302 618M-178 675V618M176 675V618", "transparent", gold, 11);
    path("M-316 497Q-81 595 286 510Q315 636 156 641H-151Q-255 642-316 497", wash(508, 640, "#ee3629", wine), gold, 10);
    mirror(() => glint(182, 586, 26, gold));
  }

  function parcel(size: number, x: number, y: number) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    box(-95, -67, 190, 143, 8, wash(-69, 76, "#0c443b", pine, "#267358"));
    box(-104, -89, 208, 43, 5, "#31926d");
    box(-21, -89, 42, 165, 2, gold);
    mirror(() => {
      glint(60, 11, 18, "#fff0c4");
      path("M0-88C109-87 61-172 0-88Z", "transparent", gold, 15);
      path("M6-90L57-63", "transparent", "#ffe097", 13);
    });
    oval(0, -93, 18, 16, "#ffe097");
    c.restore();
  }

  function label(text: string, y: number, font: string, color: string, limit: number) {
    c.fillStyle = color;
    c.font = font;
    c.textAlign = "center";
    c.fillText(text, 0, y, limit);
  }

  function scroll(sheet: Sheet | null, zoom: number, row: number, stamp: number, nice: boolean) {
    c.save();
    c.translate(0, 468 - zoom * 283);
    c.scale(1 + 1.2 * zoom, 1 + 1.2 * zoom);
    c.rotate((1 - zoom) * -.045);
    box(-148, 6, 305, 239, 6, "#60280846");
    box(-152, 0, 304, 237, 6, wash(0, 236, "#d09d5b", "#fff2c8", "#fff7dc", "#ffefc7", "#e6b26f"));
    for (const y of [-4, 220]) {
      box(-162, y, 324, 25, 12, wash(y, y + 25, "#eed19e", "#fff5db", "#dea25d"));
      oval(155, y + 13, 6, 10, "#ae723f");
    }
    if (sheet) {
      label(sheet.demo ? "DEMO   /   NORTH POLE" : "NORTH POLE", 47, "bold 12px monospace", red, 220);
      label(sheet.target, 76, "bold 24px Georgia, serif", ink, 257);
      box(-126, 86, 252, 1, 0, "#bb8851");
      const item = sheet.rows[row];
      if (item) {
        const kind = item.kind === "pr" ? "PR " + (item.ref ?? "") : "COMMIT";
        label(kind + "   " + item.repo, 105, "bold 13px monospace", pine, 262);
        c.font = "bold 22px Georgia, serif";
        let remaining = Array.from(item.label.trim()).slice(0, 128);
        const lines: string[] = [];
        for (let line = 0; line < 2 && remaining.length; line++) {
          let end = 1;
          const limit = line === 0 ? 248 : 242;
          while (end < remaining.length && c.measureText(remaining.slice(0, end + 1).join("")).width <= limit) end++;
          if (!line && end < remaining.length) {
            const space = remaining.slice(0, end + 1).lastIndexOf(" ");
            if (space > 0) end = space;
          }
          lines.push(remaining.slice(0, end).join("") + (line && end < remaining.length ? "…" : ""));
          remaining = remaining.slice(end + (remaining[end] === " " ? 1 : 0));
        }
        box(-128, 116, 256, 54, 2, "#ffda7e");
        lines.forEach((part, i) => label(part, 150 + (i - (lines.length - 1) / 2) * 24, "bold 22px Georgia, serif", ink, 252));
        label(item.utc.slice(0, 16).replace("T", " ") + " UTC", 191, "bold 13px monospace", brown, 262);
        label((row + 1) + " / " + sheet.rows.length, 211, "bold 11px monospace", brown, 262);
      } else label("No public rows found", 141, "italic 22px Georgia, serif", ink, 254);
    } else {
      label("The List", 79, "italic bold 43px Georgia, serif", brown, 194);
      mirror(() => glint(106, 66, 15, "#bd8134"));
      for (let i = 0; i < 4; i++) box(-106, 106 + i * 26, 212, 2, 1, "#deb985");
    }
    if (stamp > 0) {
      const color = nice ? pine : red;
      c.translate(0, 141);
      c.rotate(-.19);
      c.scale(stamp, stamp);
      box(-134, -39, 268, 78, 8, color);
      box(-130, -35, 260, 70, 6, "#fff3d5");
      label(nice ? "NICE" : "NAUGHTY", 16, "bold 46px Georgia, serif", color, 239);
    }
    c.restore();
  }

  return (frame: Frame, sheet: Sheet | null, width: number, height: number) => {
    const { beat, t, reducedMotion } = frame;
    const time = reducedMotion ? 0 : frame.seconds;
    const film = beat === "read" || beat === "laugh" || beat === "nice" || beat === "naughty";
    const ending = beat === "nice" || beat === "naughty" || beat === "result";
    const nice = sheet?.tier === "CERTIFIED_NICE" || sheet?.tier === "MOSTLY_NICE";
    const progress = beat === "result" ? 1 : ending ? reducedMotion ? (t < .3 ? .15 : 1) : t : 0;
    const reveal = ease((progress - .24) * 4);
    const waiting = beat === "waiting" ? reducedMotion ? 1 : Math.sin(Math.PI * t) ** 2 : 0;
    const gaze = beat === "read" ? 1 : beat === "idle" ? .5 + .5 * Math.cos(time * 1.05) : 0;
    const laugh = beat !== "laugh" ? 0 : reducedMotion ? .55 : Math.sin(3 * Math.PI * t) ** 6;
    const zoom = beat !== "read" ? 0 : reducedMotion ? 1 : ease(t * 6) * ease((1 - t) * 8);
    const row = Math.max(0, Math.floor(ease((t - .18) / .45) * (sheet?.rows.length ?? 0) - .001));
    const scale = Math.min(width / 765, height / (film ? 930 : 758));
    c.save();
    const paper = c.createRadialGradient(width / 2, height * .34, 0, width / 2, height * .34, Math.max(width, height) * .81);
    paper.addColorStop(0, "#fff7e4");
    paper.addColorStop(1, "#e3ccb0");
    c.fillStyle = paper;
    c.fillRect(0, 0, width, height);
    c.translate(width / 2, height * (film ? .445 : .51));
    c.scale(scale, scale);
    c.translate(0, -380);
    c.lineCap = c.lineJoin = "round";
    oval(0, 688, 298, 17, "#69331318");
    village(time, nice ? reveal * progress : 0);
    c.save();
    if (nice && reveal) {
      c.translate(0, -28 * reveal + 11 * Math.sin(time * 2) * reveal);
      c.rotate(-.07 * reveal);
    }
    c.save();
    c.translate(0, -laugh * 10);
    path("M-259 614C-338 339 338 339 259 614Z", wash(394, 655, "#fa3924", red, wine));
    c.restore();
    face(time, gaze, laugh, reducedMotion ? 0 : frame.talking, waiting, .043 * Math.sin(time * 1.3) - gaze * .058);
    if (nice && reveal > .5) sleigh();
    else desk();
    const stamp = ending ? 1 + .9 * (1 - ease(progress * 13)) : 0;
    if (reveal < 1) {
      c.save();
      c.globalAlpha = 1 - reveal;
      scroll(sheet, zoom, beat === "read" ? row : Math.max(0, (sheet?.rows.length ?? 0) - 1), stamp, nice);
      c.restore();
    }
    mirror(() => mitten(nice ? 0 : reveal, waiting, zoom));
    if (nice && reveal > .5) {
      const delivery = ease((progress - .63) * 3.5);
      parcel(.5 + .98 * delivery, 194 * (1 - delivery), 455 + delivery * 146);
    } else if (reveal > .4 && progress < .76) {
      const retreat = ease((progress - .55) * 5);
      parcel((1 - retreat) * 1.15, -198 * retreat, 581 - 81 * retreat);
    }
    c.restore();
    c.restore();
  };
}

export function mountSanta(host: HTMLElement): Stage {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const paint = illustration(ctx);
  canvas.style.cssText = "display:block;width:100%;height:100%";
  host.append(canvas);
  let sheet: Sheet | null = null;
  let width = 0;
  let height = 0;
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = host.clientWidth;
    height = host.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  return {
    setSheet(value) { sheet = value; },
    render(frame) {
      if (width && height) paint(frame, sheet, width, height);
    },
    dispose() {
      observer.disconnect();
      canvas.remove();
    },
  };
}
