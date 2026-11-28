import { useEffect, useId, useRef } from "react";

/**
 * Custom geometric ShivamPay mark: an interlocking twin-prism "S" monogram
 * representing peer-to-peer money flow inside a luminous royal-blue squircle.
 */
export function ShivamPayLogo({ size = 40, showWordmark = false, wordmarkSize = 21 }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `sp-bg-${uid}`;
  const facetId = `sp-facet-${uid}`;
  const sheenId = `sp-sheen-${uid}`;

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          flexShrink: 0,
          filter: "drop-shadow(0 6px 14px rgba(37, 99, 235, 0.28))",
        }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgId} x1="4" y1="2" x2="40" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="52%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </linearGradient>
          <linearGradient id={facetId} x1="12" y1="20" x2="34" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e0f2fe" />
            <stop offset="100%" stopColor="#67e8f9" />
          </linearGradient>
          <linearGradient id={sheenId} x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.16" />
          </linearGradient>
        </defs>

        {/* Squircle Base */}
        <rect x="2" y="2" width="40" height="40" rx="11" fill={`url(#${bgId})`} />
        {/* Diagonal prism sheen */}
        <path d="M16 2H31L18 42H3C2.4 42 2 41.6 2 41V29L16 2Z" fill={`url(#${sheenId})`} />
        <rect x="2.75" y="2.75" width="38.5" height="38.5" rx="10.25" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />

        {/* Upper forward P2P prism chevron (forms top of S) */}
        <path
          d="M14.5 18.5L23.5 10.5H32.5L23.5 18.5H30.5L26.5 22.5H15.5L14.5 18.5Z"
          fill="#ffffff"
        />
        {/* Lower counter-flow prism chevron (forms bottom of S) */}
        <path
          d="M29.5 25.5L20.5 33.5H11.5L20.5 25.5H13.5L17.5 21.5H28.5L29.5 25.5Z"
          fill={`url(#${facetId})`}
        />
      </svg>

      {showWordmark && (
        <span
          style={{
            fontSize: wordmarkSize,
            fontWeight: 800,
            fontStyle: "italic",
            letterSpacing: "-0.03em",
            lineHeight: 1,
            color: "#0c2d6b",
          }}
        >
          Shivam<span style={{ color: "#2563eb" }}>Pay</span>
        </span>
      )}
    </span>
  );
}

/**
 * Fluted/reeded diagonal glass background inspired by Razorpay's auth hero:
 * 24 fixed ~21° diagonal glass ribs refracting a continuously gliding
 * luminous blue/cyan/mint/lavender light wave.
 */
export function PrismaticFlutedBg() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);
    window.addEventListener("resize", resize);

    const RIB_COUNT = 24;
    const ANGLE = (21 * Math.PI) / 180; // ~21 deg clockwise diagonal ribs
    const startTime = performance.now();

    const drawFrame = (now) => {
      const t = prefersReduced ? 1.4 : ((now - startTime) / 1000) * 0.55;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.rotate(ANGLE);

      const spanW = Math.hypot(width, height) * 1.15;
      const spanH = Math.hypot(width, height) * 1.25;
      const startX = -spanW / 2;
      const startY = -spanH / 2;
      const ribW = spanW / RIB_COUNT;

      for (let i = 0; i < RIB_COUNT; i++) {
        const x = startX + i * ribW;
        const frac = i / (RIB_COUNT - 1);

        // Stepped phase-shifted wave so adjacent diagonal ribs refract smoothly
        const waveA = Math.sin(t * 0.9 - i * 0.34);
        const waveB = Math.cos(t * 0.62 + i * 0.21);
        const crest = 0.36 + waveA * 0.17 + waveB * 0.08;

        // Keep lower-left slightly cleaner white for crisp headline contrast
        const intensity = 0.58 + 0.42 * Math.sin(frac * Math.PI * 0.88 + 0.25);

        const grad = ctx.createLinearGradient(x, startY, x, startY + spanH);
        const cTop = Math.max(0.05, crest - 0.32);
        const cMid = Math.max(cTop + 0.06, Math.min(0.82, crest));
        const cLow = Math.min(0.94, cMid + 0.26);

        grad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
        grad.addColorStop(
          cTop,
          `rgba(165, 243, 252, ${(0.52 * intensity).toFixed(3)})` // cyan/ice
        );
        grad.addColorStop(
          cMid - 0.04,
          `rgba(110, 231, 183, ${(0.34 * intensity).toFixed(3)})` // seafoam mint
        );
        grad.addColorStop(
          cMid,
          `rgba(56, 189, 248, ${(0.62 * intensity).toFixed(3)})` // luminous sky-blue crest
        );
        grad.addColorStop(
          Math.min(0.91, cMid + 0.09),
          `rgba(59, 130, 246, ${(0.44 * intensity).toFixed(3)})` // royal blue band
        );
        grad.addColorStop(
          cLow,
          frac > 0.68
            ? `rgba(196, 181, 253, ${(0.40 * intensity).toFixed(3)})` // periwinkle edge
            : `rgba(224, 242, 254, ${(0.46 * intensity).toFixed(3)})`
        );
        grad.addColorStop(1, "rgba(255, 255, 255, 0.96)");

        ctx.fillStyle = grad;
        ctx.fillRect(x, startY, ribW + 0.6, spanH);

        // Crisp fluted-glass horizontal refraction sheen across each diagonal rib
        const glass = ctx.createLinearGradient(x, 0, x + ribW, 0);
        glass.addColorStop(0, "rgba(255, 255, 255, 0.88)");
        glass.addColorStop(0.08, "rgba(255, 255, 255, 0.26)");
        glass.addColorStop(0.28, "rgba(255, 255, 255, 0.0)");
        glass.addColorStop(0.74, "rgba(219, 234, 254, 0.14)");
        glass.addColorStop(0.93, "rgba(255, 255, 255, 0.44)");
        glass.addColorStop(1, "rgba(255, 255, 255, 0.92)");

        ctx.fillStyle = glass;
        ctx.fillRect(x, startY, ribW + 0.6, spanH);
      }

      ctx.restore();

      // Soft white readability feather behind bottom-left headline & top-left logo
      const bottomFeather = ctx.createRadialGradient(
        width * 0.18,
        height * 0.86,
        10,
        width * 0.18,
        height * 0.86,
        Math.max(width, height) * 0.56
      );
      bottomFeather.addColorStop(0, "rgba(255, 255, 255, 0.82)");
      bottomFeather.addColorStop(0.55, "rgba(255, 255, 255, 0.34)");
      bottomFeather.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = bottomFeather;
      ctx.fillRect(0, 0, width, height);

      if (!prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      if (ro) ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 0,
        pointerEvents: "none",
        display: "block",
      }}
    />
  );
}
