import * as React from "react";

export interface UseScrollSpyOptions {
  sectionIds: string[];
}

export function getStickyOffsetPx() {
  const root = document.documentElement;
  const stickyOffset = getComputedStyle(root).getPropertyValue("--sticky-offset").trim();
  const rootFontSize = Number.parseFloat(getComputedStyle(root).fontSize) || 16;
  const terms = stickyOffset.match(/-?\d*\.?\d+(?:rem|px)/g);

  if (!terms) return 0;
  return terms.reduce((total, term) => {
    const value = Number.parseFloat(term);
    return total + (term.endsWith("rem") ? value * rootFontSize : value);
  }, 0);
}

export function useScrollSpy({ sectionIds }: UseScrollSpyOptions) {
  const [activeId, setActiveState] = React.useState<string>(sectionIds[0] ?? "");
  const activeIdRef = React.useRef(activeId);
  const sectionIdsRef = React.useRef(sectionIds);
  const sectionRefs = React.useRef(new Map<string, HTMLElement>());
  const lockUntilRef = React.useRef(0);
  const lockTimerRef = React.useRef<number | null>(null);
  const frameRef = React.useRef<number | null>(null);

  activeIdRef.current = activeId;
  sectionIdsRef.current = sectionIds;

  const setActiveId = React.useCallback((nextId: string) => {
    if (activeIdRef.current === nextId) return;
    activeIdRef.current = nextId;
    setActiveState(nextId);
  }, []);

  const registerSection = React.useCallback(
    (id: string, element: HTMLElement | null) => {
      if (element) sectionRefs.current.set(id, element);
      else sectionRefs.current.delete(id);
    },
    []
  );

  const computeActiveId = React.useCallback(() => {
    const ids = sectionIdsRef.current;
    if (ids.length === 0) return;

    const root = document.documentElement;
    const offsetPx = getStickyOffsetPx();
    const threshold = offsetPx + 24;
    const atBottom = window.scrollY + window.innerHeight >= root.scrollHeight - 1;

    let nextId = ids[0];
    if (atBottom) {
      nextId = ids[ids.length - 1];
    } else {
      for (const id of ids) {
        const section = sectionRefs.current.get(id);
        if (section && section.getBoundingClientRect().top <= threshold) nextId = id;
      }
    }

    if (activeIdRef.current !== nextId) setActiveId(nextId);
  }, [setActiveId]);

  const scheduleCompute = React.useCallback(() => {
    if (frameRef.current !== null) return;
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null;
      if (performance.now() < lockUntilRef.current) return;
      computeActiveId();
    });
  }, [computeActiveId]);

  const lockSpy = React.useCallback(
    (ms: number) => {
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = null;

      if (ms <= 0) {
        lockUntilRef.current = 0;
        scheduleCompute();
        return;
      }

      lockUntilRef.current = performance.now() + ms;
      lockTimerRef.current = window.setTimeout(() => {
        lockTimerRef.current = null;
        lockUntilRef.current = 0;
        scheduleCompute();
      }, ms);
    },
    [scheduleCompute]
  );

  React.useEffect(() => {
    const onScrollEnd = () => lockSpy(0);
    window.addEventListener("scroll", scheduleCompute, { passive: true });
    window.addEventListener("resize", scheduleCompute, { passive: true });
    window.addEventListener("scrollend", onScrollEnd);
    scheduleCompute();

    return () => {
      window.removeEventListener("scroll", scheduleCompute);
      window.removeEventListener("resize", scheduleCompute);
      window.removeEventListener("scrollend", onScrollEnd);
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
    };
  }, [lockSpy, scheduleCompute]);

  React.useEffect(() => {
    if (!sectionIds.includes(activeIdRef.current)) {
      setActiveId(sectionIds[0] ?? "");
    }
    scheduleCompute();
  }, [scheduleCompute, sectionIds, setActiveId]);

  return { activeId, setActiveId, lockSpy, registerSection };
}
