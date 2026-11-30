import { useEffect, useRef } from "react";

/**
 * Focus trap hook for accessibility.
 * Keeps keyboard focus within the provided element while `isActive` is true.
 * On deactivation, returns focus to the previously focused element.
 */
export function useFocusTrap(isActive: boolean, containerRef: HTMLElement | null): void {
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isActive || !containerRef) return;

    // Record the element that had focus before the trap opened
    const el = document.activeElement as HTMLElement | null;
    previousFocus.current = el;

    // Focus the container's first focusable child
    const focusable = containerRef.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    focusable?.focus();

    const handleKeydown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const focusables = Array.from(
        containerRef.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    containerRef.addEventListener("keydown", handleKeydown);

    return () => {
      containerRef.removeEventListener("keydown", handleKeydown);
      // Return focus to the previously focused element
      if (previousFocus.current) {
        previousFocus.current.focus();
      }
    };
  }, [isActive, containerRef]);
}
