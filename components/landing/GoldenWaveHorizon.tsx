"use client";

import { useEffect, useRef } from "react";

export function GoldenWaveHorizon() {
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

      // Adaptive point density for crisp ridges on desktop and fast rendering on mobile
      const rows = width < 640 ? 48 : 66;
      const cols = width < 640 ? 110 : 175;
      const t = time * 0.00028;

      for (let r = 0; r < rows; r++) {
        // Depth factor from far horizon (0) to near foreground (1)
        const z = r / (rows - 1);
        const depthEase = Math.pow(z, 1.32);

        // Vertical baseline spans from upper wave crest down toward bottom fade
        const baseY = height * (0.14 + depthEase * 0.8);

        // Perspective horizontal stretch for closer rows
        const perspectiveSpread = 0.88 + depthEase * 0.34;
        const rowAmp = height * (0.08 + (1 - Math.abs(z - 0.45)) * 0.095);

        // Soft vertical edge fade at top & bottom of the wave field
        const topFade = Math.min(1, z * 4.2);
        const bottomFade = Math.min(1, (1 - z) * 3.4);
        const rowAlphaBase = topFade * bottomFade;

        for (let c = 0; c < cols; c++) {
          const u = c / (cols - 1); // 0..1 across width
          const centeredX = (u - 0.5) * perspectiveSpread;
          const x = (0.5 + centeredX) * width;

          if (x < -12 || x > width + 12) continue;

          // Multi-harmonic rolling dune terrain matching sweeping golden wave crests
          const phase1 = u * Math.PI * 3.1 - z * 3.8 + t;
          const phase2 = u * Math.PI * 5.6 + z * 5.2 - t * 0.75;
          const phase3 = u * Math.PI * 1.9 + z * 2.1 + 1.1;

          const wave =
            Math.sin(phase1) * 0.54 +
            Math.cos(phase2) * 0.27 +
            Math.sin(phase3) * 0.26;

          const y = baseY - wave * rowAmp;

          // Ridge crest luminescence: upper crests glow brighter warm gold
          const crestFactor = Math.max(0, Math.min(1, (wave + 1.05) / 2.1));
          const crestHighlight = Math.pow(crestFactor, 1.85);

          // Gentle horizontal vignette so edges blend into obsidian
          const edgeDist = Math.abs(u - 0.5) * 2;
          const edgeFade = Math.max(0.18, 1 - Math.pow(edgeDist, 2.4) * 0.78);

          // Center golden spotlight boost behind the 3 virtual cards
          const centerFocus = Math.exp(
            -(Math.pow((u - 0.5) * 2.1, 2) + Math.pow((z - 0.44) * 2.4, 2))
          );

          const alpha = Math.min(
            0.96,
            rowAlphaBase *
              edgeFade *
              (0.14 + crestHighlight * 0.68 + centerFocus * 0.26)
          );

          if (alpha < 0.03) continue;

          // Warm gold -> bright champagne gold on crests, deep amber in troughs
          const red = Math.round(188 + crestHighlight * 67);
          const green = Math.round(122 + crestHighlight * 102 + centerFocus * 18);
          const blue = Math.round(32 + crestHighlight * 86);

          const radius =
            (0.55 + depthEase * 0.75 + crestHighlight * 0.55) *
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
      if (prefersReducedMotion) {
        drawFrame(0);
      }
    };

    window.addEventListener("resize", onResize, { passive: true });

    if (!prefersReducedMotion) {
      let lastFrame = 0;
      const tick = (now: number) => {
        // Gentle ~30fps subtle ambient wave breathing to keep CPU/GPU light
        if (now - lastFrame >= 33) {
          drawFrame(now);
          lastFrame = now;
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener("resize", onResize);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[320px] sm:h-[420px] md:h-[490px] w-full overflow-hidden select-none"
    >
      {/* Warm golden horizon atmospheric backlighting (SSR-visible immediately) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 50% at 50% 48%, rgba(246, 201, 88, 0.24) 0%, rgba(212, 134, 34, 0.14) 36%, rgba(15, 22, 38, 0) 74%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 46% 32% at 24% 44%, rgba(245, 162, 54, 0.15) 0%, transparent 70%), radial-gradient(ellipse 46% 32% at 78% 46%, rgba(246, 201, 88, 0.14) 0%, transparent 70%)",
        }}
      />

      {/* High-DPI 3D golden particle wave mesh */}
      <canvas
        ref={canvasRef}
        className="relative h-full w-full opacity-95"
      />

      {/* Seamless top & bottom obsidian blending masks */}
      <div
        className="absolute inset-x-0 top-0 h-24 sm:h-28"
        style={{
          background:
            "linear-gradient(to bottom, rgba(13, 18, 30, 0.92) 0%, rgba(13, 18, 30, 0) 100%)",
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-24 sm:h-28"
        style={{
          background:
            "linear-gradient(to top, #0B0D12 0%, rgba(11, 13, 18, 0) 100%)",
        }}
      />
    </div>
  );
}
