import { useEffect, useRef, useState } from "react";

const MAX_LOOK = 5;

/* Returns [ref, {x, y}]: how far the eyes should move to follow the mouse pointer. */
export function useEyeTracking(enabled) {
  const ref = useRef(null);
  const [look, setLook] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!enabled) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;

    let frame = 0;

    const onMove = (event) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const node = ref.current;
        if (!node) return;

        const box = node.getBoundingClientRect();
        const dx = event.clientX - (box.left + box.width / 2);
        const dy = event.clientY - (box.top + box.height / 2);
        const distance = Math.hypot(dx, dy) || 1;
        const strength = Math.min(1, distance / 260);

        setLook({
          x: (dx / distance) * MAX_LOOK * strength,
          y: (dy / distance) * MAX_LOOK * strength,
        });
      });
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, [enabled]);

  return [ref, look];
}

export default useEyeTracking;
