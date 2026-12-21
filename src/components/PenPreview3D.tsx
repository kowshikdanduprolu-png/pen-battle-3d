import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RARITY_STYLE } from '../data/pens';
import type { PenId, PenSpec } from '../types/game';

interface PenPreview3DProps {
  pen: PenSpec;
}

type RenderPreviewFn = (
  penId: PenId,
  rarityHex: number,
  targetCanvas: HTMLCanvasElement,
  spinOffset: number,
  elapsedSec: number
) => void;

/**
 * Single-renderer 3D showcase turntable for the Pen Shop.
 * Renders via the game engine's sole WebGLRenderer into a lightweight 2D canvas,
 * preventing Android Chrome "Aw, Snap!" crashes caused by duplicate WebGL contexts.
 */
export function PenPreview3D({ pen }: PenPreview3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spinOffsetRef = useRef(0.35);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const penRef = useRef(pen);

  useEffect(() => {
    penRef.current = pen;
  }, [pen]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const syncSize = () => {
      const parent = canvas.parentElement;
      const w = Math.max(200, Math.min(440, Math.round(parent?.clientWidth || 320)));
      const h = Math.max(140, Math.min(260, Math.round(parent?.clientHeight || 190)));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    syncSize();

    const resizeObs = new ResizeObserver(syncSize);
    if (canvas.parentElement) resizeObs.observe(canvas.parentElement);

    let disposed = false;
    let frameId = 0;
    let lastDraw = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      if (disposed) return;
      // Throttle preview blits cleanly to ~30fps so mobile CPUs stay cool
      if (now - lastDraw >= 32) {
        lastDraw = now;
        const elapsed = (now - startTime) / 1000;
        const spin = draggingRef.current ? spinOffsetRef.current : spinOffsetRef.current + elapsed * 0.65;
        const fn = (window as unknown as Record<string, unknown>).__penBattleRenderPreview as
          | RenderPreviewFn
          | undefined;
        if (fn) {
          const curPen = penRef.current;
          const rarityHex = new THREE.Color(RARITY_STYLE[curPen.rarity].color).getHex();
          fn(curPen.id, rarityHex, canvas, spin, elapsed);
        }
      }
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObs.disconnect();
    };
  }, []);

  const rarityStyle = RARITY_STYLE[pen.rarity];

  return (
    <div
      className="relative h-44 w-full sm:h-52 overflow-hidden rounded-2xl border select-none cursor-grab active:cursor-grabbing"
      style={{
        borderColor: rarityStyle.border,
        background: `radial-gradient(circle at 50% 62%, ${rarityStyle.glow} 0%, rgba(15,23,42,0.92) 60%, #070b14 100%)`,
        touchAction: 'none',
      }}
      onPointerDown={(e) => {
        draggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        spinOffsetRef.current += dx * 0.015;
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerLeave={() => {
        draggingRef.current = false;
      }}
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-label={`3D rotating preview of ${pen.name}`}
      />
      <div className="pointer-events-none absolute bottom-2 right-2.5 text-[10px] font-semibold text-white/60">
        Drag to rotate 3D
      </div>
    </div>
  );
}
