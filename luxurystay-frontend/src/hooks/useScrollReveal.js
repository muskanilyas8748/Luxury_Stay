import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function useScrollReveal({
  selector = "[data-reveal]",
  y = 48,
  duration = 1,
  stagger = 0.12,
  start = "top 85%",
} = {}) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return undefined;

    const context = gsap.context(() => {
      const targets = gsap.utils.toArray(selector);
      targets.forEach((target, index) => {
        gsap.fromTo(
          target,
          { opacity: 0, y },
          {
            opacity: 1,
            y: 0,
            duration,
            ease: "power3.out",
            delay: (index % 4) * (stagger / 2),
            scrollTrigger: { trigger: target, start, once: true },
          }
        );
      });
    }, container);

    return () => context.revert();
  }, [selector, y, duration, stagger, start]);

  return containerRef;
}