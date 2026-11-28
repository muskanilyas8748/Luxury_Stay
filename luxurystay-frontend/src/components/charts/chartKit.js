import { useEffect, useRef, useState } from "react";

export const CHART_COLORS = ["#c9a27a", "#d9bf9c", "#e3d0c4", "#7fa88b", "#c0615f", "#8e6440", "#a98b73", "#bea595"];

export const STATUS_COLOR = {
  available: "#7fa88b",
  occupied: "#c9a27a",
  reserved: "#d9bf9c",
  cleaning: "#e3d0c4",
  maintenance: "#c0615f",
  completed: "#7fa88b",
  confirmed: "#7fa88b",
  checked_in: "#c9a27a",
  checked_out: "#a98b73",
  pending: "#bea595",
  in_progress: "#d9bf9c",
  assigned: "#a98b73",
  cancelled: "#c0615f",
  approved: "#7fa88b",
  rejected: "#c0615f",
  no_show: "#8e6440",
  inactive: "#6e5d55",
};

export const colorFor = (key, index = 0) => STATUS_COLOR[String(key ?? "").toLowerCase().replace(/[\s-]+/g, "_")] ?? CHART_COLORS[index % CHART_COLORS.length];

export const prefersReducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function useInView(threshold = 0.25) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === "undefined" || prefersReducedMotion());

  useEffect(() => {
    if (seen) return undefined;
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, threshold]);

  return [ref, seen];
}

export function useCountUp(value, active = true, duration = 1200) {
  const target = Number(value) || 0;
  const [n, setN] = useState(() => (prefersReducedMotion() ? target : 0));

  useEffect(() => {
    if (!active) return undefined;
    if (prefersReducedMotion()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setN(target);
      return undefined;
    }
    let raf;
    let start;
    const tick = (now) => {
      if (start === undefined) start = now;
      const p = Math.min((now - start) / duration, 1);
      setN(target * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, duration]);

  return n;
}

export const num = (v) => {
  const n = Number.parseFloat(String(v ?? "0").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

export function smoothPath(pts, tension = 0.18) {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M${pts[0][0]},${pts[0][1]}`;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) * tension;
    const c1y = p1[1] + (p2[1] - p0[1]) * tension;
    const c2x = p2[0] - (p3[0] - p1[0]) * tension;
    const c2y = p2[1] - (p3[1] - p1[1]) * tension;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
