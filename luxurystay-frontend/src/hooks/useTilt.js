import { useCallback, useRef } from "react";

export default function useTilt({ max = 8, scale = 1.02, disabled = false } = {}) {
  const ref = useRef(null);
  const frame = useRef(0);

  const onMouseMove = useCallback(
    (e) => {
      const el = ref.current;
      if (!el || disabled) return;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--rx", `${((0.5 - py) * max * 2).toFixed(2)}deg`);
        el.style.setProperty("--ry", `${((px - 0.5) * max * 2).toFixed(2)}deg`);
        el.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
        el.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
        el.style.setProperty("--ts", scale);
      });
    },
    [max, scale, disabled]
  );

  const onMouseLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--gx", "50%");
    el.style.setProperty("--gy", "50%");
    el.style.setProperty("--ts", 1);
  }, []);

  return { ref, onMouseMove, onMouseLeave };
}