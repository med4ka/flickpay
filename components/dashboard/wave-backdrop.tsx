"use client";

import { useEffect, useRef } from "react";

/**
 * Renders the subtle glowing amber/orange dotted wave terrain at the bottom of
 * the Dashboard, matching the reference screenshots without touching Landing Page assets.
 */
export function WaveBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId: number | null = null;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (time: number) => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      const rows = width < 640 ? 34 : 52;
      const cols = width < 640 ? 96 : 165;
      const t = time * 0.00022;

      for (let r = 0; r < rows; r++) {
        const z = r / (rows - 1);
        const depthEase = Math.pow(z, 1.28);
        const baseY = height * (0.24 + depthEase * 0.72);
        const perspectiveSpread = 0.92 + depthEase * 0.28;
        const rowAmp = height * (0.1 + (1 - Math.abs(z - 0.48)) * 0.11);

        const topFade = Math.min(1, z * 3.6);
        const bottomFade = Math.min(1, (1 - z) * 4.2 + 0.18);
        const rowAlphaBase = topFade * bottomFade;

        for (let c = 0; c < cols; c++) {
          const u = c / (cols - 1);
          const centeredX = (u - 0.5) * perspectiveSpread;
          const x = (0.5 + centeredX) * width;
          if (x < -10 || x > width + 10) continue;

          const phase1 = u * Math.PI * 3.2 - z * 3.6 + t;
          const phase2 = u * Math.PI * 5.4 + z * 4.8 - t * 0.7;
          const phase3 = u * Math.PI * 1.7 + z * 2.2 + 0.9;

          const wave =
            Math.sin(phase1) * 0.54 +
            Math.cos(phase2) * 0.27 +
            Math.sin(phase3) * 0.24;

          const y = baseY - wave * rowAmp;
          const crestFactor = Math.max(0, Math.min(1, (wave + 1.05) / 2.1));
          const crestHighlight = Math.pow(crestFactor, 1.85);

          const alpha = Math.min(
            0.9,
            rowAlphaBase * (0.12 + crestHighlight * 0.72)
          );
          if (alpha < 0.03) continue;

          const red = Math.round(196 + crestHighlight * 59);
          const green = Math.round(115 + crestHighlight * 98);
          const blue = Math.round(28 + crestHighlight * 84);
          const radius =
            (0.55 + depthEase * 0.65 + crestHighlight * 0.5) *
            (width < 640 ? 0.85 : 1);

          ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    resize();
    drawFrame(0);

    const onResize = () => {
      resize();
      if (prefersReducedMotion) drawFrame(0);
    };

    window.addEventListener("resize", onResize, { passive: true });

    if (!prefersReducedMotion) {
      let lastFrame = 0;
      const tick = (now: number) => {
        if (now - lastFrame >= 36) {
          drawFrame(now);
          lastFrame = now;
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener("resize", onResize);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[220px] sm:h-[260px] lg:h-[290px] overflow-hidden select-none"
    >
      {/* Warm golden-orange atmospheric glow */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 65% at 52% 90%, rgba(245, 162, 54, 0.22) 0%, rgba(212, 118, 28, 0.11) 45%, rgba(11, 13, 18, 0) 78%)",
        }}
      />
      <canvas ref={canvasRef} className="relative h-full w-full opacity-90" />
      <div
        className="absolute inset-x-0 top-0 h-24"
        style={{
          background:
            "linear-gradient(to bottom, #0B0D12 0%, rgba(11, 13, 18, 0) 100%)",
        }}
      />
    </div>
  );
}
