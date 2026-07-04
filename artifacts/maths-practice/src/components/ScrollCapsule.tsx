import { useRef, useState, useEffect, useCallback, type ReactNode } from "react";

// A bounded scroll COMPARTMENT for capsule contents. A capsule may expand only up to
// `maxHeight`; beyond that its content scrolls INSIDE it (native scrollbars are hidden
// app-wide) and a small pill scrollbar on the right edge indicates position + amount.
// This keeps every capsule a uniform, self-contained size so an expanded capsule never
// overlaps a neighbouring floating capsule — everything stays in its own compartment.
export function ScrollCapsule({
  children, maxHeight = 220, className = "", contentClassName = "",
}: {
  children: ReactNode;
  maxHeight?: number;
  className?: string;         // applied to the scroll viewport
  contentClassName?: string;  // applied to the inner content wrapper
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [m, setM] = useState({ overflow: false, ratio: 0, visible: 1 });
  const dragging = useRef(false);

  const measure = useCallback(() => {
    const el = ref.current; if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    setM({
      overflow: max > 2,
      ratio: max > 2 ? clamp(el.scrollTop / max) : 0,
      visible: el.scrollHeight > 0 ? clamp(el.clientHeight / el.scrollHeight) : 1,
    });
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [measure, children]);

  const seek = (clientY: number) => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (clientY - r.top) / r.height));
    el.scrollTop = t * (el.scrollHeight - el.clientHeight);
  };

  const thumbH = Math.max(0.16, m.visible);        // pill length as a fraction of the track
  const thumbTop = m.ratio * (1 - thumbH);         // pill position as a fraction

  return (
    <div className="relative">
      <div
        ref={ref}
        onScroll={measure}
        className={`overflow-y-auto overscroll-contain ${className}`}
        style={{ maxHeight }}
      >
        <div className={contentClassName}>{children}</div>
      </div>
      {m.overflow && (
        <div className="pointer-events-none absolute top-1 bottom-1 right-[3px] w-1">
          <div className="absolute inset-0 rounded-full bg-white/[0.06]" />
          <div
            className="pointer-events-auto absolute left-0 w-full rounded-full bg-primary/45 hover:bg-primary/70 active:bg-primary/80 cursor-grab active:cursor-grabbing transition-colors"
            style={{ top: `${thumbTop * 100}%`, height: `${thumbH * 100}%` }}
            onPointerDown={e => { if (e.button !== 0) return; dragging.current = true; try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* gone */ } }}
            onPointerMove={e => { if (dragging.current && (e.buttons & 1)) seek(e.clientY); }}
            onPointerUp={() => { dragging.current = false; }}
            onPointerCancel={() => { dragging.current = false; }}
          />
        </div>
      )}
    </div>
  );
}
