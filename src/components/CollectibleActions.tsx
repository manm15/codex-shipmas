"use client";

import { useState } from "react";

export type CollectedGift = { id: string; name: string; description: string };

export default function CollectibleActions({ gift }: { gift: CollectedGift }) {
  const [status, setStatus] = useState("");
  async function download() {
    if (status === "Preparing model…") return;
    setStatus("Preparing model…");
    try {
      const [{ GLTFExporter }, { createCollectible }] = await Promise.all([
        import("three/addons/exporters/GLTFExporter.js"),
        import("@/northPole/collectible"),
      ]);
      const item = createCollectible();
      try {
        item.update(gift.id, 1, 0, true);
        const model = await new GLTFExporter().parseAsync(item.group, { binary: true, onlyVisible: true });
        if (!(model instanceof ArrayBuffer)) throw Error("Model unavailable");
        const url = URL.createObjectURL(new Blob([model], { type: "model/gltf-binary" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `shipmas-${gift.id}.glb`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        setStatus("3D model downloaded");
      } finally {
        const textures = new Set<{ dispose(): void }>();
        const materials = new Set<{ dispose(): void }>();
        const geometries = new Set<{ dispose(): void }>();
        item.group.traverse(node => {
          if ("geometry" in node) geometries.add(node.geometry as { dispose(): void });
          if (!("material" in node)) return;
          for (const material of [node.material].flat()) {
            if (!material) continue;
            materials.add(material as { dispose(): void });
            for (const value of Object.values(material)) {
              if (value?.isTexture) textures.add(value);
            }
          }
        });
        textures.forEach(texture => texture.dispose());
        materials.forEach(material => material.dispose());
        geometries.forEach(geometry => geometry.dispose());
      }
    } catch {
      setStatus("Couldn't download the model. Try again.");
    }
  }
  return (
    <>
      <button type="button" className="quiet-button" disabled={status === "Preparing model…"} onClick={() => void download()}>Download 3D model</button>
      <span className="sr-only" role="status">{status}</span>
    </>
  );
}
