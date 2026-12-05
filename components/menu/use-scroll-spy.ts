import * as React from "react";

export interface UseScrollSpyOptions {
  sectionIds: string[];
  rootMargin?: string;
  threshold?: number | number[];
}

export function useScrollSpy({
  sectionIds,
  rootMargin = "-130px 0px -60% 0px",
  threshold = [0, 0.25],
}: UseScrollSpyOptions) {
  const [activeId, setActiveId] = React.useState<string>(sectionIds[0] ?? "");
  const sectionRefs = React.useRef<Record<string, HTMLElement | null>>({});

  React.useEffect(() => {
    if (sectionIds.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visibleEntries[0]) {
          const id = visibleEntries[0].target.getAttribute("data-section-id");
          if (id) setActiveId(id);
        }
      },
      { rootMargin, threshold }
    );

    for (const id of sectionIds) {
      const el = sectionRefs.current[id];
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [sectionIds, rootMargin, threshold]);

  const registerSection = React.useCallback((id: string, el: HTMLElement | null) => {
    sectionRefs.current[id] = el;
  }, []);

  return {
    activeId,
    setActiveId,
    registerSection,
    sectionRefs,
  };
}
