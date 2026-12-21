import type { MouseEvent as ReactMouseEvent } from "react";
import { flushSync } from "react-dom";

export function runCircularViewTransition(
  update: () => void,
  event?: ReactMouseEvent<HTMLElement>
) {
  if (typeof document === "undefined") {
    update();
    return;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const startViewTransition = (
    document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    }
  ).startViewTransition;

  if (reduceMotion || typeof startViewTransition !== "function") {
    update();
    return;
  }

  const x = event ? event.clientX : window.innerWidth / 2;
  const y = event ? event.clientY : 36;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const transition = startViewTransition.call(document, () => {
    flushSync(() => {
      update();
    });
  });

  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 500,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        }
      );
    })
    .catch(() => {
      // Ignore interrupted transitions
    });
}
