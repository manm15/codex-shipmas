"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { mountSanta as mountPaper, type Frame, type Sheet, type Stage } from "@/lib/santaFallback";

type Props = {
  sheet: Sheet | null;
  frame: RefObject<Frame>;
  advanceFrame?: (now: number) => void;
};

export default function SantaStage({ sheet, frame, advanceFrame }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef({ sheet, frame, advanceFrame });

  useLayoutEffect(() => {
    latest.current = { sheet, frame, advanceFrame };
  });

  useEffect(() => {
    const host = container.current!;
    let stage: Stage | undefined;
    let applied: Sheet | null | undefined;
    let stopped = false;
    let contextLost = false;
    let request: number;

    function dispose() {
      try {
        stage?.dispose();
      } finally {
        stage = undefined;
        host.replaceChildren();
      }
    }

    function usePaper() {
      if (stopped || host.dataset.stage === "paper") return;
      host.dataset.stage = "paper";
      dispose();
      applied = undefined;
      stage = mountPaper(host);
    }

    // Context loss may occur outside render. Swap stages on the following frame.
    function lost() {
      contextLost = true;
    }
    host.addEventListener("webglcontextlost", lost, true);
    import("@santa/scene")
      .then(({ mountSanta }) => {
        if (stopped || stage) return;
        stage = mountSanta(host);
        host.dataset.stage = mountSanta === mountPaper ? "paper" : "three";
      })
      .catch(error => { console.warn("3D initialization failed", error); usePaper(); });

    function tick(now: number) {
      if (stopped) return;
      request = requestAnimationFrame(tick);
      const current = latest.current;
      current.advanceFrame?.(now);
      if (contextLost) usePaper();
      if (!stage) return;
      try {
        if (applied !== current.sheet) {
          stage.setSheet(current.sheet);
          applied = current.sheet;
        }
        stage.render(current.frame.current);
      } catch (error) {
        if (host.dataset.stage === "paper") throw error;
        console.warn("Stage render failed", error);
        usePaper();
      }
    }

    request = requestAnimationFrame(tick);
    return () => {
      stopped = true;
      cancelAnimationFrame(request);
      host.removeEventListener("webglcontextlost", lost, true);
      delete host.dataset.stage;
      dispose();
    };
  }, []);

  return <div ref={container} className="santa-stage" aria-hidden="true" />;
}
