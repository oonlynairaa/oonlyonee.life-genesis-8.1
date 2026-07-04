// ─── Compact Capsule ──────────────────────────────────────────────────────────
// Wraps any multi-option capsule so it can render two ways (see lib/devMode.ts):
//   OPEN    — the capsule's own full markup (passed as children), every option visible.
//   COMPACT — a single pill showing the SELECTED option + a subtle dot (more available);
//             click expands a popover of all options, and it collapses back after a
//             selection or a short timer (a rim fill shows the countdown).
// DEFAULT is OPEN. In the developer "capsule collapse selection" mode, the capsule
// becomes a green (compact) / neutral (open) toggle instead — tap to switch it.
//
// Usage: give a STABLE id, an ariaLabel (its category name), the option list, the
// selected value and onSelect, and the existing open markup as children.

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ScrollCapsule } from "@/components/ScrollCapsule";
import {
  CAPSULE_COLLAPSE_MS,
  isCapsuleCompact, toggleCapsuleCompact, onCapsuleCompactChange,
  getCapsuleSelectMode, onCapsuleSelectModeChange,
} from "@/lib/devMode";

const CHROME = "bg-background/85 backdrop-blur-2xl border border-white/[0.07] shadow-[0_4px_24px_rgba(0,0,0,0.4)]";
const SELECT = "hsl(160 100% 45%)";   // distinct green for the collapse-selection mode

export type CapsuleOption = {
  value: string;
  label: string;
  Icon?: React.ComponentType<{ className?: string }>;
};

export function CompactCapsule({
  id, ariaLabel, options, value, onSelect, children, align = "start", bare = false,
}: {
  id: string;
  ariaLabel: string;
  options: CapsuleOption[];
  value: string;
  onSelect: (v: string) => void;
  children: React.ReactNode;              // the OPEN (full) rendering, preserved as-is
  align?: "start" | "end";                // popover edge alignment
  bare?: boolean;                         // omit the floating chrome (for nesting inside another capsule)
}) {
  const pillChrome = bare ? "bg-secondary/50 hover:bg-secondary/70" : `${CHROME} text-foreground`;
  const [compact, setCompact] = useState(() => isCapsuleCompact(id));
  const [selectMode, setSelectMode] = useState(getCapsuleSelectMode);
  useEffect(() => onCapsuleCompactChange(() => setCompact(isCapsuleCompact(id))), [id]);
  useEffect(() => onCapsuleSelectModeChange(setSelectMode), []);

  const multi = options.length > 1;
  const selecting = selectMode && multi;                    // this capsule is a selection TARGET
  const cur = options.find(o => o.value === value) ?? options[0];

  // expand + auto-collapse timer (compact mode); hovering pauses it, the rim shows the countdown
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  const [rimCycle, setRimCycle] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (open && compact && !hover && !selecting) {
      setRimCycle(c => c + 1);
      timer.current = setTimeout(() => setOpen(false), CAPSULE_COLLAPSE_MS);
    }
    return () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  }, [open, compact, hover, selecting]);

  // ── SELECT MODE — tap to toggle whether this capsule is compact (green) or open ──
  if (selecting) {
    return (
      <button
        type="button"
        onClick={() => toggleCapsuleCompact(id)}
        title={`${ariaLabel} — ${compact ? "compact (tap to make it open)" : "open (tap to make it compact)"}`}
        aria-label={`${ariaLabel} — compact toggle`}
        aria-pressed={compact}
        className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
          compact
            ? "bg-[hsl(160_100%_45%)]/15 ring-1 ring-[hsl(160_100%_45%)]/70 text-foreground"
            : `${bare ? "bg-secondary/50" : CHROME} ring-1 ring-white/10 text-muted-foreground`}`}
      >
        {cur?.Icon && <cur.Icon className="w-3.5 h-3.5" />}
        <span>{ariaLabel}</span>
        <span
          className="inline-block w-1.5 h-1.5 rounded-full"
          style={{ background: compact ? SELECT : "hsl(var(--muted-foreground) / 0.4)" }}
        />
      </button>
    );
  }

  // ── OPEN (default) — the capsule's existing full markup, untouched ──
  if (!compact || !multi) return <>{children}</>;

  // ── COMPACT — one pill (selected + subtle dot) that expands to the options ──
  return (
    <div
      className="relative inline-flex"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        title={`${ariaLabel}: ${cur?.label ?? value}`}
        aria-label={ariaLabel}
        aria-expanded={open}
        className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors ${pillChrome}`}
      >
        {/* rim-fill countdown while expanded */}
        {open && !hover && (
          <svg key={rimCycle} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            <motion.rect
              x="1%" y="6%" width="98%" height="88%" rx="999" pathLength={1} fill="none"
              stroke="hsl(260 100% 72% / 0.7)" strokeWidth={1.5} strokeLinecap="round"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
              transition={{ duration: CAPSULE_COLLAPSE_MS / 1000, ease: "linear" }}
            />
          </svg>
        )}
        {cur?.Icon && <cur.Icon className="relative w-3.5 h-3.5 text-primary" />}
        <span className="relative">{cur?.label ?? value}</span>
        {/* subtle dot — more options are available inside */}
        <span className="relative inline-block w-1 h-1 rounded-full bg-primary/70" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute top-full mt-1.5 z-50 rounded-2xl p-1 ${CHROME} ${align === "end" ? "right-0" : "left-0"}`}
          >
            {/* bounded compartment — a long option list scrolls INSIDE the capsule (mini pill
                scrollbar) rather than growing tall enough to overlap a neighbouring capsule */}
            <ScrollCapsule maxHeight={216} contentClassName="flex flex-col gap-0.5 pr-2">
              {options.map(o => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => { onSelect(o.value); setOpen(false); }}
                  title={o.label}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                    o.value === value
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                      : "text-muted-foreground/70 hover:text-foreground hover:bg-white/[0.06]"}`}
                >
                  {o.Icon && <o.Icon className="w-3.5 h-3.5 flex-shrink-0" />}
                  <span>{o.label}</span>
                </button>
              ))}
            </ScrollCapsule>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
