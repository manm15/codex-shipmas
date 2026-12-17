import QRCode from "qrcode";

import type { AuditResponse, VerdictTier } from "./types";

const tierTitle: Record<VerdictTier, string> = {
  CERTIFIED_NICE: "CERTIFIED NICE",
  MOSTLY_NICE: "MOSTLY NICE",
  ON_THIN_ICE: "ON THIN ICE",
  PURE_COAL: "PURE COAL",
};

const quietZone = 4;

export function buildShareUrl(origin: string, target: string) {
  const [owner, repo] = target.replace(/^@/, "").split("/");
  const url = new URL(`/u/${encodeURIComponent(owner)}`, origin);

  if (repo) url.searchParams.set("repo", repo);
  return url.href;
}

export function makeShareQr(url: string) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const segments: string[] = [];

  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.get(y, x)) {
        segments.push(`M${x + quietZone} ${y + quietZone}h1v1h-1z`);
      }
    }
  }

  return { size: modules.size + quietZone * 2, path: segments.join("") };
}

const paper = "#f6f2eb";
const ink = "#292018";
const mutedInk = "#604f40";

export function drawCertificate(
  audit: AuditResponse,
  target: string,
  qr: ReturnType<typeof makeShareQr>,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 900;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not open the certificate canvas.");

  const accent = audit.tier === "CERTIFIED_NICE" || audit.tier === "MOSTLY_NICE"
    ? "#165b33"
    : "#aa172d";

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#6f5137";
  ctx.globalAlpha = 0.13;
  for (let grain = 0; grain < 9800; grain++) {
    const x = ((grain * 75913) % 18859) / 18859 * canvas.width;
    const y = ((grain * 36743) % 17027) / 17027 * canvas.height;
    ctx.fillRect(x, y, grain % 5 === 0 ? 2 : 1, 1);
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 1152, 852);
  ctx.lineWidth = 1;
  ctx.strokeRect(34, 34, 1132, 832);

  ctx.textAlign = "center";
  ctx.fillStyle = accent;
  ctx.font = "bold 22px monospace";
  ctx.fillText("N O R T H   P O L E   G I T   A U D I T", 600, 102);
  ctx.fillRect(96, 132, 1008, 1);

  ctx.fillStyle = ink;
  ctx.font = "bold 84px Georgia, serif";
  ctx.fillText("Naughty or Nice?", 600, 240, 1020);
  ctx.fillStyle = mutedInk;
  ctx.font = "20px monospace";
  ctx.fillText("CERTIFICATE ISSUED TO", 600, 293);

  const recipient = target.includes("/") || target.startsWith("@") ? target : `@${target}`;
  ctx.fillStyle = ink;
  ctx.font = "bold 50px Georgia, serif";
  ctx.fillText(recipient, 600, 351, 1000);

  ctx.save();
  ctx.translate(600, 434);
  ctx.rotate(-Math.PI / 90);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(-322, -48, 644, 96);
  ctx.lineWidth = 1;
  ctx.strokeRect(-310, -37, 620, 74);
  ctx.textBaseline = "middle";
  ctx.font = "bold 47px monospace";
  ctx.fillStyle = accent;
  ctx.fillText(tierTitle[audit.tier], 0, 2, 570);
  ctx.restore();

  ctx.fillStyle = accent;
  ctx.font = "bold 23px monospace";
  ctx.fillText(`${audit.score} / 100  ·  NICENESS SCORE`, 600, 548);
  ctx.fillStyle = ink;
  ctx.font = "italic 34px Georgia, serif";
  ctx.fillText(audit.headline, 600, 607, 1000);
  ctx.fillStyle = accent;
  ctx.fillRect(96, 641, 1008, 1);

  ctx.textAlign = "left";
  ctx.fillStyle = mutedInk;
  ctx.font = "bold 20px monospace";
  ctx.fillText("SIGNED BY SANTA CLAUS", 96, 751);
  ctx.font = "23px Georgia, serif";
  let sourceNote = "Based on public GitHub activity";
  if (audit.stats.commitsAnalysed === 0) {
    sourceNote = "No GitHub commits sampled";
  } else if (audit.stats.dataSource === "preset_fallback") {
    sourceNote = "Demo or cached audit";
  }
  ctx.fillText(sourceNote, 96, 788);

  ctx.textAlign = "right";
  ctx.font = "20px Georgia, serif";
  ctx.fillText("Scan to open", 892, 748);
  ctx.fillText("the GitHub audit", 892, 774);

  const qrScale = Math.floor(188 / qr.size);
  const qrWidth = qr.size * qrScale;
  ctx.save();
  ctx.translate(1104 - qrWidth, 753 - Math.floor(qrWidth / 2));
  ctx.scale(qrScale, qrScale);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, qr.size, qr.size);
  ctx.fillStyle = "#111111";
  ctx.fill(new Path2D(qr.path));
  ctx.restore();

  return canvas;
}

export function downloadCertificate(audit: AuditResponse, target: string, qr: ReturnType<typeof makeShareQr>) {
  const canvas = drawCertificate(audit, target, qr);
  const anchor = document.createElement("a");
  anchor.href = canvas.toDataURL("image/png");
  anchor.download = `north-pole-certificate-${target.replace(/^@/, "").replace(/[^a-z0-9_.-]/gi, "-")}.png`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}
