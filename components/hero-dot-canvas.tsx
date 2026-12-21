"use client";

import { useEffect, useRef } from "react";

type ClickWave = {
  x: number;
  y: number;
  start: number;
};

function createDotSprite(rgb: string, solidCore: number): HTMLCanvasElement {
  const size = 24;
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const octx = off.getContext("2d");
  if (!octx) return off;

  const half = size / 2;
  const grad = octx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(${rgb}, 1)`);
  grad.addColorStop(solidCore, `rgba(${rgb}, 1)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  octx.fillStyle = grad;
  octx.beginPath();
  octx.arc(half, half, half, 0, Math.PI * 2);
  octx.fill();
  return off;
}

export function HeroDotCanvas() {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let isDark = document.documentElement.classList.contains("dark");
    let visible = true;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;

    const pointer = {
      x: 0.68,
      y: 0.48,
      active: false,
      sx: 0.68,
      sy: 0.48,
    };

    const waves: ClickWave[] = [];
    const buildSprite = (darkMode: boolean) =>
      createDotSprite(darkMode ? "244, 244, 248" : "9, 9, 11", darkMode ? 0.68 : 0.78);
    let dotSprite = buildSprite(isDark);

    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains("dark");
      dotSprite = buildSprite(isDark);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const visObserver = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 }
    );
    visObserver.observe(wrap);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(wrap);

    const onPointerMove = (event: PointerEvent) => {
      const rect = wrap.getBoundingClientRect();
      const lx = event.clientX - rect.left;
      const ly = event.clientY - rect.top;
      if (lx >= -60 && lx <= rect.width + 60 && ly >= -60 && ly <= rect.height + 60) {
        pointer.x = Math.min(1, Math.max(0, lx / Math.max(1, rect.width)));
        pointer.y = Math.min(1, Math.max(0, ly / Math.max(1, rect.height)));
        pointer.active = true;
      } else {
        pointer.active = false;
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (reduceMotion) return;
      const rect = wrap.getBoundingClientRect();
      const lx = event.clientX - rect.left;
      const ly = event.clientY - rect.top;
      if (lx >= 0 && lx <= rect.width && ly >= 0 && ly <= rect.height) {
        waves.push({ x: lx, y: ly, start: performance.now() });
        if (waves.length > 4) waves.shift();
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });

    const start = performance.now();

    const frame = (now: number) => {
      if (visible && document.visibilityState !== "hidden") {
        pointer.sx += (pointer.x - pointer.sx) * 0.055;
        pointer.sy += (pointer.y - pointer.sy) * 0.055;
        const t = reduceMotion ? 2.4 : (now - start) * 0.001 + 2.4;

        ctx.clearRect(0, 0, width, height);

        const isMobile = width < 640;
        const cols = isMobile ? 58 : 112;
        const rows = isMobile ? 40 : 68;
        const fov = isMobile ? 380 : 560;
        const spanX = isMobile ? Math.max(760, width * 1.6) : Math.max(1560, width * 1.25);
        const zNear = -360;
        const spanZ = 1020;

        while (waves.length > 0 && now - waves[0].start > 2800) waves.shift();

        const camTiltX = 0.46 + (pointer.sy - 0.5) * 0.06;
        const camYaw = (pointer.sx - 0.5) * 0.09;
        const cosX = Math.cos(camTiltX);
        const sinX = Math.sin(camTiltX);
        const cosY = Math.cos(camYaw);
        const sinY = Math.sin(camYaw);

        const centerX = width < 760 ? width * 0.52 : width * 0.58;
        const centerY = height * 0.72;

        const pNormX = (pointer.sx - 0.5) * spanX * 0.78;
        const pNormZ = zNear + (1 - pointer.sy) * spanZ * 0.78;
        const pointerRadius = 215;
        const pointerRadiusSq = pointerRadius * pointerRadius;

        for (let r = rows - 1; r >= 0; r--) {
          const rz = r / (rows - 1);
          const zWorld = zNear + rz * spanZ;
          const horizonFade = Math.pow(1 - rz, 1.18);

          for (let c = 0; c < cols; c++) {
            const rx = c / (cols - 1) - 0.5;
            const xWorld = rx * spanX;

            // Fine Mist — balanced serene-yet-alive monochrome 3D swells
            const w1 =
              Math.sin(xWorld * 0.0102 + t * 0.78) * Math.cos(zWorld * 0.0106 - t * 0.52);
            const w2 = Math.cos((xWorld - zWorld * 0.82) * 0.0082 + t * 0.48);
            const surge = Math.sin(xWorld * 0.0058 - zWorld * 0.0088 - t * 0.62);
            let yWave = w1 * 22 + w2 * 11 + surge * 7;
            const crest = Math.max(0, w1 * 0.54 + w2 * 0.28 + surge * 0.18 + 0.4);
            let energy = Math.pow(crest, 1.15) * 0.76;

            if (pointer.active) {
              const dx = xWorld - pNormX;
              const dz = zWorld - pNormZ;
              const distSq = dx * dx + dz * dz;
              if (distSq < pointerRadiusSq) {
                const lift = Math.cos((Math.sqrt(distSq) / pointerRadius) * (Math.PI / 2));
                const smoothLift = lift * lift;
                yWave -= smoothLift * 26;
                energy += smoothLift * 0.85;
              }
            }

            for (let wi = 0; wi < waves.length; wi++) {
              const w = waves[wi];
              const age = (now - w.start) * 0.001;
              const wx = (w.x / width - 0.5) * spanX * 0.78;
              const wz = zNear + (1 - w.y / height) * spanZ * 0.78;
              const d = Math.hypot(xWorld - wx, zWorld - wz);
              const ring = age * 255;
              const band = Math.abs(d - ring);
              if (band < 96) {
                const decay = Math.max(0, 1 - age / 2.7);
                const crestWave = Math.cos((band / 96) * (Math.PI / 2)) * decay;
                yWave -= crestWave * 28;
                energy += crestWave * 0.92;
              }
            }

            const x1 = xWorld * cosY - zWorld * sinY;
            const z1 = xWorld * sinY + zWorld * cosY;
            const y2 = yWave * cosX - z1 * sinX;
            const z2 = yWave * sinX + z1 * cosX + 490;

            if (z2 <= 50) continue;
            const scale = fov / z2;
            const sx = centerX + x1 * scale;
            const sy = centerY + y2 * scale;

            if (sx < -6 || sx > width + 6 || sy < -6 || sy > height + 6) continue;

            const leftFade =
              width < 760
                ? isDark
                  ? 0.55
                  : 0.48
                : Math.min(1, Math.max(isDark ? 0.24 : 0.16, (sx / width - 0.02) / 0.46));
            const bottomFade = Math.min(1, Math.max(0, (height - sy) / 36));
            const rawAlpha = isDark
              ? (0.11 + energy * 0.7) * horizonFade * leftFade * bottomFade
              : (0.24 + energy * 0.88) * Math.pow(1 - rz, 0.96) * leftFade * bottomFade;
            const alpha = Math.min(isDark ? 0.92 : 0.88, rawAlpha);
            if (alpha < 0.025) continue;

            const dotR = isDark
              ? Math.min(1.4, Math.max(0.65, (0.72 + energy * 0.52) * scale))
              : Math.min(1.62, Math.max(0.84, (0.88 + energy * 0.58) * scale));
            ctx.globalAlpha = alpha;
            ctx.drawImage(dotSprite, sx - dotR, sy - dotR, dotR * 2, dotR * 2);
          }
        }

        ctx.globalAlpha = 1;
      }

      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      themeObserver.disconnect();
      visObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return (
    <div ref={wrapRef} className="hero-dot-backdrop" aria-hidden="true">
      <canvas ref={canvasRef} className="hero-dot-canvas" />
    </div>
  );
}
