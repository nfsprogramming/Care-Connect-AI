import { useLayoutEffect, useState, type RefObject } from 'react';

/** Tracks the active element's position so a liquid pill thumb glides smoothly to it (Construct AI pattern). */
export function useLiquidPill(
  wrapRef: RefObject<HTMLElement | null>,
  itemRefs: RefObject<Record<string, HTMLElement | null>>,
  activeKey: string | null,
  deps: unknown[] = []
) {
  const [pill, setPill] = useState({ x: 0, w: 0, h: 0, ready: false });

  useLayoutEffect(() => {
    const update = () => {
      const wrap = wrapRef.current;
      const el = activeKey ? itemRefs.current[activeKey] : null;
      if (!wrap || !el) {
        setPill((p) => (p.ready ? { ...p, ready: false } : p));
        return;
      }
      const wr = wrap.getBoundingClientRect();
      const br = el.getBoundingClientRect();
      setPill({
        x: br.left - wr.left + wrap.scrollLeft,
        w: br.width,
        h: br.height,
        ready: true,
      });
    };

    update();
    const raf = requestAnimationFrame(update);
    const ro = typeof ResizeObserver !== 'undefined' && wrapRef.current ? new ResizeObserver(update) : null;
    if (ro && wrapRef.current) ro.observe(wrapRef.current);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, ...deps]);

  return pill;
}
