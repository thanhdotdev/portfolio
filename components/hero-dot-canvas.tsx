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
    const readThemeMode = (): "dark" | "light" | "paper" => {
      const cls = document.documentElement.classList;
      if (cls.contains("dark")) return "dark";
      if (cls.contains("paper")) return "paper";
      return "light";
    };
    let themeMode = readThemeMode();
    let isDark = themeMode === "dark";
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
    const buildSprite = (mode: "dark" | "light" | "paper") => {
      if (mode === "dark") return createDotSprite("250, 250, 255", 0.76);
      if (mode === "paper") return createDotSprite("56, 46, 36", 0.78);
      return createDotSprite("9, 9, 11", 0.78);
    };
    let dotSprite = buildSprite(themeMode);

    const themeObserver = new MutationObserver(() => {
      themeMode = readThemeMode();
      isDark = themeMode === "dark";
      dotSprite = buildSprite(themeMode);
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
        const cols = isMobile ? 76 : 152;
        const rows = isMobile ? 38 : 64;
        const fov = isMobile ? 390 : 570;
        const spanX = isMobile ? Math.max(780, width * 1.65) : Math.max(1620, width * 1.3);
        const zNear = -360;
        const spanZ = 1080;

        while (waves.length > 0 && now - waves[0].start > 2800) waves.shift();

        const camTiltX = 0.5 + (pointer.sy - 0.5) * 0.055;
        const camYaw = (pointer.sx - 0.5) * 0.085;
        const cosX = Math.cos(camTiltX);
        const sinX = Math.sin(camTiltX);
        const cosY = Math.cos(camYaw);
        const sinY = Math.sin(camYaw);

        const centerX = width < 760 ? width * 0.52 : width * 0.58;
        const centerY = isMobile ? height * 0.7 : height * 0.65;

        const pNormX = (pointer.sx - 0.5) * spanX * 0.78;
        const pNormZ = zNear + (1 - pointer.sy) * spanZ * 0.78;
        const pointerRadius = 220;
        const pointerRadiusSq = pointerRadius * pointerRadius;

        for (let r = rows - 1; r >= 0; r--) {
          const rz = r / (rows - 1);
          const zWorld = zNear + rz * spanZ;
          const horizonFade = isDark
            ? Math.pow(1 - rz, 0.76)
            : Math.pow(1 - rz, 0.82);

          for (let c = 0; c < cols; c++) {
            const rx = c / (cols - 1) - 0.5;
            const xWorld = rx * spanX;

            // Sculpted Topographic Mist — serene domain-warped ridge ribbons
            const warpX =
              Math.sin(zWorld * 0.0052 - t * 0.36) * 145 +
              Math.cos(xWorld * 0.0042 + t * 0.28) * 88;
            const warpZ = Math.sin(xWorld * 0.0046 + t * 0.31) * 82;
            const wx = xWorld + warpX * 0.54;
            const wz = zWorld + warpZ;

            const swell =
              Math.sin(wx * 0.0066 + wz * 0.005 - t * 0.5) * 0.56 +
              Math.cos(wx * 0.0044 - wz * 0.0072 + t * 0.38) * 0.44;

            const rRaw1 = Math.sin(wx * 0.009 - wz * 0.0084 - t * 0.44);
            const rRaw2 = Math.cos(wx * 0.0062 + wz * 0.0108 + t * 0.32);
            const ridge1 = 1 - Math.sqrt(rRaw1 * rRaw1 + 0.032);
            const ridge2 = 1 - Math.sqrt(rRaw2 * rRaw2 + 0.05);
            const ridge = Math.max(0, ridge1 * 0.64 + ridge2 * 0.36);

            const elev = Math.min(
              1,
              Math.max(0, ridge * 0.72 + (swell * 0.5 + 0.5) * 0.38 - 0.06)
            );
            let yWave = 24 - elev * 64;
            let energy = Math.pow(elev, isDark ? 1.72 : 1.85);

            if (pointer.active) {
              const dx = xWorld - pNormX;
              const dz = zWorld - pNormZ;
              const distSq = dx * dx + dz * dz;
              if (distSq < pointerRadiusSq) {
                const lift = Math.cos((Math.sqrt(distSq) / pointerRadius) * (Math.PI / 2));
                const smoothLift = lift * lift;
                yWave -= smoothLift * 24;
                energy = Math.min(1.25, energy + smoothLift * 0.72);
              }
            }

            for (let wi = 0; wi < waves.length; wi++) {
              const w = waves[wi];
              const age = (now - w.start) * 0.001;
              const clickX = (w.x / width - 0.5) * spanX * 0.78;
              const clickZ = zNear + (1 - w.y / height) * spanZ * 0.78;
              const d = Math.hypot(xWorld - clickX, zWorld - clickZ);
              const ring = age * 255;
              const band = Math.abs(d - ring);
              if (band < 96) {
                const decay = Math.max(0, 1 - age / 2.7);
                const crestWave = Math.cos((band / 96) * (Math.PI / 2)) * decay;
                yWave -= crestWave * 28;
                energy = Math.min(1.3, energy + crestWave * 0.85);
              }
            }

            const x1 = xWorld * cosY - zWorld * sinY;
            const z1 = xWorld * sinY + zWorld * cosY;
            const y2 = yWave * cosX - z1 * sinX;
            const z2 = yWave * sinX + z1 * cosX + 485;

            if (z2 <= 50) continue;
            const scale = fov / z2;
            const sx = centerX + x1 * scale;
            const sy = centerY + y2 * scale;

            if (sx < -6 || sx > width + 6 || sy < -6 || sy > height + 6) continue;

            const leftFade =
              width < 760
                ? isDark
                  ? 0.62
                  : 0.48
                : isDark
                  ? Math.min(1, Math.max(0.2, (sx / width - 0.06) / 0.42))
                  : Math.min(1, Math.max(0.12, (sx / width - 0.1) / 0.44));
            const bottomFade = Math.min(1, Math.max(0, (height - sy) / 34));
            const rawAlpha = isDark
              ? (0.11 + energy * 1.05) * horizonFade * leftFade * bottomFade
              : (0.12 + energy * 0.94) * horizonFade * leftFade * bottomFade;
            const alpha = Math.min(isDark ? 0.98 : 0.92, rawAlpha);
            if (alpha < 0.02) continue;

            const dotR = isDark
              ? Math.min(1.56, Math.max(0.72, (0.76 + energy * 0.72) * scale))
              : Math.min(1.62, Math.max(0.76, (0.78 + energy * 0.72) * scale));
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
