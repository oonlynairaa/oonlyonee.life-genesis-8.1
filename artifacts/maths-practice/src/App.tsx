import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { motion, AnimatePresence, useAnimation, Reorder, LayoutGroup, useMotionValue, animate as animateMV } from "framer-motion";
import { createPortal } from "react-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  Hash, BrainCircuit, Lightbulb, ScrollText, Compass,
  Landmark, Mic, Dumbbell, BarChart2, Wallet, Clock,
  Globe, Layers, Settings, X, Pin, PinOff, Music2, LayoutGrid,
  Folder, FolderOpen, Trash2, Sparkles, ListChecks, PersonStanding,
} from "lucide-react";
import { CenterScroll } from "@/components/CenterScroll";
import { CardSlotsRoot, CardEngagedProvider, CardCenteredProvider } from "@/components/CardSlots";
import { RSVPProvider, useRSVP } from "@/contexts/RSVPContext";
import { HintContext } from "@/contexts/HintContext";
import { logActivity } from "@/lib/activityLog";
import { onRequestOpenSettings } from "@/lib/settingsEvents";
import { getDevMode, setDevMode, onDevModeChange, getNormalVisuals, setNormalVisuals, onNormalVisualsChange, getNavSteep, setNavSteep, onNavSteepChange, NAV_STEEP_MIN, NAV_STEEP_MAX, CAPSULE_COLLAPSE_MS, getCapsuleSelectMode, setCapsuleSelectMode, onCapsuleSelectModeChange, isCapsuleCompact, toggleCapsuleCompact, onCapsuleCompactChange } from "@/lib/devMode";
import { DevMarkup } from "@/components/DevMarkup";
import { ProjectNotes } from "@/components/ProjectNotes";
import { ScrollCapsule } from "@/components/ScrollCapsule";
import { TimeCapsule } from "@/components/TimeCapsule";
import { CursorDot } from "@/components/CursorDot";
import { getClockSettings, setClockSettings, type ClockSettings } from "@/lib/clockSettings";
import { getExplainMode, setExplainMode, onExplainModeChange } from "@/lib/explainMode";
import { getScrollFeel, setScrollFeel, onScrollFeelChange, SCROLL_FEELS, type ScrollFeel } from "@/lib/scrollFeel";
import { RSVP } from "@/components/RSVP";

// ─── Module Registry ──────────────────────────────────────────────────────────
import { MathsPractice }             from "@/modules/Maths";
import { ModuleB }                   from "@/modules/ModuleB";
import { ModuleC }                   from "@/modules/ModuleC";
import { ModuleNews }                from "@/modules/ModuleNews";
import { ModuleGeo }                 from "@/modules/ModuleGeo";
import { ModulePolitics }            from "@/modules/ModulePolitics";
import { ModuleTranscription }       from "@/modules/ModuleTranscription";
import { ModuleSkills }              from "@/modules/ModuleSkills";
import { ModuleSpider, SpiderIcon }  from "@/modules/ModuleSpider";
import { ModuleExercise }            from "@/modules/ModuleExercise";
import { BlenderBody }               from "@/modules/BlenderBody";
import { ModuleFinance }             from "@/modules/ModuleFinance";
import { ModuleHistory }             from "@/modules/ModuleHistory";
import { ModuleWorldHistory }        from "@/modules/ModuleWorldHistory";
import { ModuleWorld }               from "@/modules/ModuleWorld";
import { ModuleSheet }               from "@/modules/ModuleSheet";
import { ModuleMusic }               from "@/modules/ModuleMusic";
import { ModuleIntro }               from "@/modules/ModuleIntro";
import { ModuleTasks }               from "@/modules/ModuleTasks";

// ─── Types & constants ────────────────────────────────────────────────────────

const SKILLS_STORAGE_KEY = "petra-module-last-practiced";
const SETTINGS_W = 288;

type ModuleId =
  | "intro" | "spider" | "maths" | "music" | "memory" | "logic" | "news"
  | "geography" | "politics" | "transcription" | "exercise" | "body"
  | "finance" | "history" | "worldhistory" | "sheet" | "skills" | "tasks" | "world";

type FolderDef = { id: string; name: string; moduleIds: ModuleId[] };

export type NavPosition = "bottom" | "top" | "left" | "right";

const MODULES: {
  id: ModuleId;
  label: string;
  description: string;
  Icon: React.ComponentType<{ className?: string }>;
  Component: React.ComponentType;
  fill?: boolean; // module manages its own full-bleed card layout (skip CenterScroll)
  bare?: boolean; // module renders its OWN stage (no shared ModuleCard frame at all)
}[] = [
  { id: "intro",         label: "Z",            description: "A cinematic welcome — what will you do with oonlyonee.life?",                                                                    Icon: Sparkles,     Component: ModuleIntro,  fill: true },
  { id: "spider",        label: "Brain Map",    description: "Visual map of all your practiced skills and how they connect across modules.",                                                Icon: SpiderIcon,   Component: ModuleSpider, fill: true },
  { id: "maths",         label: "Maths",        description: "Arithmetic practice — addition, subtraction, multiplication and division across configurable difficulty levels.",           Icon: Hash,         Component: MathsPractice },
  { id: "music",         label: "Music",        description: "Ambient sound generator. Choose a mood and let it run in the background while you work.",                                   Icon: Music2,       Component: ModuleMusic },
  { id: "memory",        label: "Memory",       description: "Train your working memory with sequences, patterns and recall exercises designed to sharpen short-term retention.",         Icon: BrainCircuit, Component: ModuleB },
  { id: "logic",         label: "Logic",        description: "Sharpen your reasoning with deductive puzzles, pattern recognition and logical inference problems.",                        Icon: Lightbulb,    Component: ModuleC },
  { id: "news",          label: "Patch",        description: "Latest updates, improvements and fixes. Track what has changed and what is coming next across all modules.",               Icon: ScrollText,   Component: ModuleNews },
  { id: "geography",     label: "Navigate",     description: "Explore the world. Flags, capitals, rivers and borders — built for anyone who wants to know the map by heart.",            Icon: Compass,      Component: ModuleGeo },
  { id: "politics",      label: "Politics",     description: "Understand systems of government, parties, elections and policy. Critical thinking about how decisions are made.",         Icon: Landmark,     Component: ModulePolitics },
  { id: "transcription", label: "Voice",        description: "Ambient voice transcription that maps your most-spoken words privately — so you can see your real vocabulary and fill gaps.", Icon: Mic,        Component: ModuleTranscription },
  { id: "exercise",      label: "Exercise",     description: "Structured movement practice. Log gym sessions and calisthenics with progressive tracking.",                               Icon: Dumbbell,     Component: ModuleExercise },
  { id: "body",          label: "Body",         description: "Interactive 3D body — explore the muscular system group by group, with more systems to come.",                             Icon: PersonStanding, Component: BlenderBody, fill: true },
  { id: "finance",       label: "Finance",      description: "Receipt tracker. Log expenses, view category breakdowns and review your monthly spending at a glance.",                    Icon: Wallet,       Component: ModuleFinance },
  { id: "history",       label: "Activity Log", description: "A chronological log of everything you have done across all modules — your full practice history.",                         Icon: Clock,        Component: ModuleHistory },
  { id: "worldhistory",  label: "History",      description: "World and country history — timelines, events and context spanning from ancient civilisations to the present.",            Icon: Globe,        Component: ModuleWorldHistory },
  { id: "sheet",         label: "Stack",        description: "A clean writing surface. Notes, tables and sketches — persistent and always at hand.",                                     Icon: Layers,       Component: ModuleSheet, fill: true },
  { id: "tasks",         label: "Tasks",        description: "A reminders-style checklist. Check off steps to fill the progress bar — one-time or resetting daily.",                    Icon: ListChecks,   Component: ModuleTasks, fill: true },
  { id: "skills",        label: "Skills",       description: "Retention tracker across all modules. See which skills are sharp and which need revisiting.",                              Icon: BarChart2,    Component: ModuleSkills },
  { id: "world",         label: "World",        description: "A rotating globe — navigate places, news, politics, language and history, the whole world in one card.",                       Icon: Globe,        Component: ModuleWorld, fill: true },
];

const WPM_OPTIONS      = [80, 120, 160, 200, 250, 300, 350, 400];
const CHUNK_OPTIONS    = [1, 2, 3];
const DURATION_OPTIONS = [10, 20, 30, 45, 60, 90];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function loadLS<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; }
  catch { return fallback; }
}

function computeDefaultSettingsPos(navPos: NavPosition): { x: number; y: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const navSize = 72;
  const gap     = 14;
  const panelH  = 460;
  switch (navPos) {
    case "bottom": return { x: Math.round((vw - SETTINGS_W) / 2), y: Math.max(8, vh - navSize - gap - panelH) };
    case "top":    return { x: Math.round((vw - SETTINGS_W) / 2), y: navSize + 64 + gap };
    case "left":   return { x: navSize + gap,                      y: Math.round((vh - panelH) / 2) };
    case "right":  return { x: Math.max(8, vw - navSize - gap - SETTINGS_W), y: Math.round((vh - panelH) / 2) };
  }
}

function settingsAnim(navPos: NavPosition) {
  const d = 14;
  const dir: Record<NavPosition, object> = {
    bottom: { y: d },
    top:    { y: -d },
    left:   { x: -d },
    right:  { x: d },
  };
  return { initial: { opacity: 0, scale: 0.97, ...dir[navPos] }, exit: { opacity: 0, scale: 0.97, ...dir[navPos] } };
}

// ─── Shared UI ────────────────────────────────────────────────────────────────

function PillToggle({ value, onChange, disabled = false }: {
  value: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) {
  return (
    <button
      onClick={() => !disabled && onChange(!value)}
      className={`relative w-10 h-5 rounded-full transition-all duration-300 flex-shrink-0 ${
        value && !disabled ? "bg-primary shadow-[0_0_8px_2px] shadow-primary/30" : "bg-secondary border border-border"
      } ${disabled ? "opacity-30 cursor-not-allowed" : ""}`}
    >
      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all duration-300 ${value ? "left-[calc(100%-18px)]" : "left-0.5"}`} />
    </button>
  );
}

function SegOpt({ value, current, onSet, label }: {
  value: string; current: string; onSet: (v: string) => void; label: string;
}) {
  return (
    <button
      onClick={() => onSet(value)}
      className={`flex-1 py-1 text-[10px] font-mono rounded-md transition-all duration-150 ${
        current === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
      }`}
    >
      {label}
    </button>
  );
}

// A collapsible SETTING capsule — every multi-option setting uses this (dev + normal),
// for a consistent language. Collapsed: name + current value. Click → expands vertically
// to reveal the options as nested capsules; selecting one updates + collapses.
//   COMPACT (opt-in): by default a capsule just stays open when expanded. Marking it
//   compact (developer "capsule collapse selection" mode) makes it AUTO-COLLAPSE after
//   CAPSULE_COLLAPSE_MS — a rim fill creeps around it as the timer runs, hovering pauses
//   it — and shows a subtle dot instead of the chevron. Default is OPEN (no timer).
function CapsuleSetting({ id, label, hint, options, value, onSelect, disabled }: {
  id?: string;
  label: string;
  hint?: string;
  options: { value: string; label: string }[];
  value: string;
  onSelect: (v: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  const current = options.find(o => o.value === value);
  const multi = options.length > 1;

  // Developer "capsule collapse selection" mode + whether THIS capsule is compact (live).
  // Default is OPEN (not compact) → no auto-collapse; being marked compact makes it auto-tidy.
  const [selectMode, setSelectMode] = useState(getCapsuleSelectMode);
  const [compact, setCompact] = useState(() => (id ? isCapsuleCompact(id) : false));
  useEffect(() => onCapsuleSelectModeChange(setSelectMode), []);
  useEffect(() => onCapsuleCompactChange(() => setCompact(id ? isCapsuleCompact(id) : false)), [id]);
  const selecting = selectMode && multi && !!id;                 // this capsule is a selection TARGET right now
  const timerable = multi && compact && !selecting;              // compact → auto-collapses after a timer

  // Auto-collapse timer — runs while expanded and un-hovered; the rim fill (below) is
  // keyed off `rimCycle` so it restarts from empty each time the countdown (re)starts.
  const [rimCycle, setRimCycle] = useState(0);
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (collapseTimer.current) { clearTimeout(collapseTimer.current); collapseTimer.current = null; }
    if (open && timerable && !hover) {
      setRimCycle(c => c + 1);
      collapseTimer.current = setTimeout(() => setOpen(false), CAPSULE_COLLAPSE_MS);
    }
    return () => { if (collapseTimer.current) { clearTimeout(collapseTimer.current); collapseTimer.current = null; } };
  }, [open, timerable, hover]);

  const headClick = () => {
    if (selecting) { toggleCapsuleCompact(id!); return; }         // toggle compact membership, do NOT expand
    setOpen(o => !o);
  };

  return (
    <div className={`px-1 py-1 ${disabled ? "opacity-40 pointer-events-none" : ""}`}
      onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      <button type="button" onClick={headClick}
        aria-pressed={selecting ? compact : undefined}
        className={`relative w-full flex items-center justify-between gap-3 py-2 px-3 rounded-xl transition-colors ${
          selecting
            ? (compact
                ? "bg-[hsl(160_100%_45%)]/12 ring-1 ring-[hsl(160_100%_45%)]/70"
                : "bg-secondary/40 ring-1 ring-white/10")
            : "bg-secondary/40 hover:bg-secondary/60"}`}>
        {/* rim fill — a purple outline that closes around the capsule as the auto-collapse timer runs */}
        {open && timerable && !hover && (
          <svg key={rimCycle} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            <motion.rect
              x="1%" y="6%" width="98%" height="88%" rx="12" pathLength={1}
              fill="none" stroke="hsl(260 100% 72% / 0.7)" strokeWidth={1.5} strokeLinecap="round"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
              transition={{ duration: CAPSULE_COLLAPSE_MS / 1000, ease: "linear" }} />
          </svg>
        )}
        <span className="relative text-xs font-semibold font-mono text-muted-foreground">{label}</span>
        <span className="relative flex items-center gap-1.5 text-[11px] font-mono text-foreground/90 whitespace-nowrap">
          {selecting ? (compact ? "compact" : "open") : (current?.label ?? value)}
          {selecting
            ? <span className={`inline-block w-2 h-2 rounded-full ${compact ? "bg-[hsl(160_100%_45%)]" : "bg-muted-foreground/40"}`} />
            : compact
              ? <span className="inline-block w-1 h-1 rounded-full bg-primary/70" title="more options available" />
              : <span className={`inline-block text-[9px] text-muted-foreground/60 transition-transform duration-200 ${open ? "rotate-180" : ""}`}>▾</span>}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && !selecting && (
          <motion.div key="opts" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            {/* bounded compartment — a long option list (e.g. RSVP speed) scrolls inside the capsule */}
            <ScrollCapsule maxHeight={168} contentClassName="flex flex-col gap-1 pt-1 pl-3 pr-2">
              {options.map(o => (
                <button key={o.value} type="button" onClick={() => { onSelect(o.value); setOpen(false); }}
                  className={`w-full flex items-center justify-between py-1.5 px-3 rounded-lg text-[11px] font-mono transition-colors ${
                    o.value === value ? "bg-primary text-primary-foreground" : "bg-secondary/30 text-muted-foreground hover:text-foreground hover:bg-secondary/60"}`}>
                  {o.label}
                  {o.value === value && <span className="text-[8px] opacity-80">●</span>}
                </button>
              ))}
            </ScrollCapsule>
          </motion.div>
        )}
      </AnimatePresence>
      {hint && <span className="block px-3 pt-1 text-[10px] text-muted-foreground/50">{hint}</span>}
    </div>
  );
}

// ─── Jiggle icon wrapper ──────────────────────────────────────────────────────

function JiggleIcon({ Icon }: { Icon: React.ComponentType<{ className?: string }> }) {
  const ctrl = useAnimation();
  return (
    <motion.div
      animate={ctrl}
      onHoverStart={() =>
        ctrl.start({ rotate: [0, -1.5, 1.5, -0.8, 0.4, 0], transition: { duration: 0.38, ease: "easeInOut" } })
      }
      onHoverEnd={() => ctrl.start({ rotate: 0, transition: { duration: 0.1 } })}
    >
      <Icon className="w-4 h-4" />
    </motion.div>
  );
}

// ─── RSVP section ────────────────────────────────────────────────────────────

function SettingsRSVPSection({ rowClass, selectClass }: { rowClass: string; selectClass: string }) {
  const {
    enabled, wpm, chunkSize, introEnabled, flashEnabled, introDuration, pivotAlign,
    setEnabled, setWpm, setChunkSize, setIntroEnabled, setFlashEnabled, setIntroDuration, setPivotAlign,
  } = useRSVP();
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <div className={rowClass} onDoubleClick={() => setExpanded(!expanded)} title="Double-click to expand RSVP settings">
        <div className="flex flex-col gap-0.5">
          <span className={`text-xs font-semibold font-mono ${enabled ? "text-foreground" : "text-muted-foreground"}`}>RSVP</span>
          <span className="text-[10px] text-muted-foreground/60">{enabled ? "Rapid text display on" : "Display hints hidden"}</span>
        </div>
        <PillToggle value={enabled} onChange={setEnabled} />
      </div>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-1 pt-1 pb-0.5">
              <CapsuleSetting id="rsvp-speed" label="Speed" hint="Words per minute" value={String(wpm)} disabled={!enabled}
                onSelect={v => setWpm(Number(v))} options={WPM_OPTIONS.map(v => ({ value: String(v), label: `${v} wpm` }))} />
              <CapsuleSetting id="rsvp-display" label="Display" hint="Words shown at once" value={String(chunkSize)} disabled={!enabled}
                onSelect={v => setChunkSize(Number(v))} options={CHUNK_OPTIONS.map(v => ({ value: String(v), label: `${v} ${v === 1 ? "word" : "words"}` }))} />
              <CapsuleSetting id="rsvp-pivot" label="Pivot" hint="Anchor on the first letter, or pinned in the middle" value={pivotAlign} disabled={!enabled}
                onSelect={v => setPivotAlign(v as "left" | "center")} options={[{ value: "left", label: "Left" }, { value: "center", label: "Middle" }]} />
              <div className={`flex items-center justify-between gap-4 py-2.5 px-3 rounded-lg transition-all duration-300 opacity-40 hover:opacity-80 ${enabled && introEnabled ? "shadow-[0_0_10px_2px] shadow-primary/20 ring-1 ring-primary/25" : ""}`}>
                <div className="flex flex-col gap-0.5">
                  <span className={`text-xs font-semibold font-mono ${enabled && introEnabled ? "text-foreground" : "text-muted-foreground"}`}>Full text</span>
                  <span className="text-[10px] text-muted-foreground/60">{introEnabled ? "Show the whole passage" : "Passage hidden"}</span>
                </div>
                <PillToggle value={introEnabled} onChange={setIntroEnabled} disabled={!enabled} />
              </div>
              <div className={`flex items-center justify-between gap-4 py-2.5 px-3 rounded-lg transition-all duration-300 opacity-40 hover:opacity-80 ${enabled && flashEnabled ? "shadow-[0_0_10px_2px] shadow-primary/20 ring-1 ring-primary/25" : ""}`}>
                <div className="flex flex-col gap-0.5">
                  <span className={`text-xs font-semibold font-mono ${enabled && flashEnabled ? "text-foreground" : "text-muted-foreground"}`}>Flash</span>
                  <span className="text-[10px] text-muted-foreground/60">{flashEnabled ? "Rapid word-by-word" : "Flash hidden"}</span>
                </div>
                <PillToggle value={flashEnabled} onChange={setFlashEnabled} disabled={!enabled} />
              </div>
              <CapsuleSetting id="rsvp-duration" label="Duration" hint="Reading time before flash" value={String(introDuration)}
                disabled={!enabled || !introEnabled || !flashEnabled}
                onSelect={v => setIntroDuration(Number(v))} options={DURATION_OPTIONS.map(v => ({ value: String(v), label: `${v}s` }))} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ─── Module carousel ─────────────────────────────────────────────────────────
// The modules are a PHYSICAL row of cards. The active one is centred; its
// neighbours are real cards parked mostly offscreen with a sliver (PEEK_PX)
// visible at each screen edge. Switching slides the WHOLE row one slot — the
// outgoing card physically travels to the edge (dropping under the incoming
// one), the neighbour glides into the centre, and the far card slides in/out
// beyond the edge. Nothing crossfades; badges ride their own card.
// Visible sliver of each parked neighbour — scales with the stage so it stays
// noticeable on large screens (40px reads as nothing at 2000px wide).
const peekFor = (stageW: number) => Math.max(44, Math.round(stageW * 0.05));

// A cheap stand-in for a slot that is only sliding PAST (an intermediate on a
// large jump, or a far window card): the module's glyph + name on a plain card
// shell, no live module content. Keeps the strip continuous without mounting
// every module between source and destination. Solid bg (no backdrop-blur) so a
// row of them sliding by stays cheap on the GPU.
function CardShell({ Icon, label }: { Icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <div className="absolute inset-0 rounded-3xl bg-background/90 border border-white/[0.07] shadow-[0_24px_80px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center gap-3 pointer-events-none">
      <Icon className="h-10 w-10 text-white/[0.12]" />
      <span className="text-[11px] font-mono uppercase tracking-[0.25em] text-white/20">{label}</span>
    </div>
  );
}
const ROW_SPRING = { type: "spring" as const, stiffness: 300, damping: 34 };
// Track slide: a DURATION-based spring so every switch takes ~the same time
// regardless of jump distance. A stiffness/damping spring makes velocity scale
// with displacement — huge jumps blur past like a teleport; this keeps a large
// jump a deliberate, visible fluid slide while staying velocity-preserving (so
// reversing mid-slide redirects instantly).
const TRACK_SPRING = { type: "spring" as const, duration: 0.5, bounce: 0.008 };
// Minimum gap (px) the track ALWAYS keeps between neighbouring cards. The card
// width is capped so the slot pitch never drops below cardW + this — cards can
// never overlap, at any window width. On wide screens the max-w cap binds first
// and this is a no-op.
const CARD_GAP = 24;

// ─── Settings Panel ──────────────────────────────────────────────────────────

// A labelled row with the standard toggle switch — the one switch style used in Settings.
function ToggleRow({ label, hint, checked, onToggle }: { label: string; hint: string; checked: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center justify-between py-2.5 px-3 rounded-lg opacity-70 hover:opacity-100 transition-opacity">
      <div className="flex flex-col">
        <span className="text-xs font-semibold font-mono text-muted-foreground">{label}</span>
        <span className="text-[10px] text-muted-foreground/50">{hint}</span>
      </div>
      <button
        onClick={onToggle}
        role="switch" aria-checked={checked} aria-label={label}
        className={`relative w-10 h-5 rounded-full flex-shrink-0 transition-colors duration-200 ${checked ? "bg-primary" : "bg-secondary"}`}
      >
        <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${checked ? "translate-x-5" : ""}`} />
      </button>
    </div>
  );
}

function SettingsPanel({
  onClose,
  navPosition, setNavPosition,
  cardExpanded, setCardExpanded,
  activeModuleId,
  navAnimOrigin,
}: {
  onClose:             () => void;
  navPosition:         NavPosition;
  setNavPosition:      (p: NavPosition) => void;
  cardExpanded:        boolean;
  setCardExpanded:     (v: boolean) => void;
  activeModuleId:      ModuleId;
  navAnimOrigin:       NavPosition;
}) {
  const { enabled } = useRSVP();

  // Moving / pinning are intentionally disabled for now — the panel stays put.
  // Interacting with the grab handle or the pin flashes a reminder.
  const [moveHint, setMoveHint] = useState(false);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashHint = () => {
    setMoveHint(true);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setMoveHint(false), 2600);
  };
  useEffect(() => () => { if (hintTimer.current) clearTimeout(hintTimer.current); }, []);

  const glowClass  = enabled ? "shadow-[0_0_10px_2px] shadow-primary/20 ring-1 ring-primary/25" : "";
  const rowClass   = `flex items-center justify-between gap-4 py-2.5 px-3 rounded-lg transition-all duration-300 opacity-40 hover:opacity-80 ${enabled ? glowClass : ""}`;
  const selectClass = `bg-secondary border border-border rounded-md text-xs font-mono text-foreground px-2 py-1 outline-none cursor-pointer hover:border-primary/40 transition-colors duration-200 ${enabled ? "opacity-100" : "opacity-40 pointer-events-none"}`;

  const [mathsCustomDigits, setMathsCustomDigits] = useState(() =>
    Math.max(1, Math.min(6, parseInt(localStorage.getItem("petra-maths-custom-digits") ?? "3", 10)))
  );
  const updateMathsDigits = (d: number) => {
    const c = Math.max(1, Math.min(6, d));
    setMathsCustomDigits(c);
    localStorage.setItem("petra-maths-custom-digits", String(c));
  };

  const [devMode, setDevModeState] = useState(getDevMode);
  // Capsule collapse selection (dev) — choose which multi-option capsules auto-collapse
  const [capsuleSelect, setCapsuleSelectState] = useState(getCapsuleSelectMode);
  const toggleCapsuleSelect = () => { const v = !capsuleSelect; setCapsuleSelectState(v); setCapsuleSelectMode(v); };
  const toggleDevMode = () => {
    const v = !devMode; setDevModeState(v); setDevMode(v);
    if (!v && capsuleSelect) { setCapsuleSelectState(false); setCapsuleSelectMode(false); }   // leaving dev exits selection mode
  };
  // dev sub-setting — normal-mode presentation with the dev tools still open
  const [normalVisuals, setNormalVisualsState] = useState(getNormalVisuals);
  const toggleNormalVisuals = () => { const v = !normalVisuals; setNormalVisualsState(v); setNormalVisuals(v); };
  // Navigation Response Steepness (dev) — live tunes the nav momentum input-response curve
  const [navSteep, setNavSteepState] = useState(getNavSteep);
  const changeNavSteep = (v: number) => { setNavSteepState(v); setNavSteep(v); };   // lib setter persists + notifies the nav live

  // Time capsule — display style + units (the capsule listens live)
  const [clock, setClock] = useState(getClockSettings);
  const patchClock = (p: Partial<ClockSettings>) => setClock(setClockSettings(p));

  // Title explainer — RSVP reader or full text
  const [explain, setExplain] = useState(getExplainMode);
  const pickExplain = (v: "rsvp" | "text") => { setExplain(v); setExplainMode(v); };

  // Navigation → Scrolling → Feel — the named momentum profile (Version One = coin flick)
  const [scrollFeel, setScrollFeelState] = useState(getScrollFeel);
  const pickScrollFeel = (v: string) => { setScrollFeelState(v as ScrollFeel); setScrollFeel(v as ScrollFeel); };

  // Task List — the time of day a "daily" list clears its checks (module reads this).
  const [tasksResetTime, setTasksResetTime] = useState(() => localStorage.getItem("petra-tasks-reset-time") || "00:00");
  const updateTasksResetTime = (v: string) => {
    if (!v) return;
    setTasksResetTime(v);
    localStorage.setItem("petra-tasks-reset-time", v);
  };

  const anim = settingsAnim(navAnimOrigin);

  return (
    <motion.div
      initial={anim.initial}
      animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
      exit={anim.exit}
      transition={{ duration: 0.15, ease: "easeOut" }}
      className="w-72 bg-background/95 backdrop-blur-xl border border-border/60 rounded-2xl shadow-2xl shadow-black/50 p-3 select-none"
    >
      {/* Header — grab handle (disabled) + title + pin (disabled) + close */}
      <div className="relative mb-3">
        {/* Small horizontal line: this is the move handle, off for now */}
        <div className="flex justify-center pb-2">
          <button
            onMouseDown={flashHint}
            onClick={flashHint}
            aria-label="Move panel"
            className="w-8 h-1 rounded-full bg-muted-foreground/25 hover:bg-muted-foreground/45 transition-colors cursor-default"
          />
        </div>
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Settings</span>
          <div className="flex items-center gap-1">
            <button
              onMouseEnter={flashHint}
              onClick={flashHint}
              aria-label="Pin panel"
              className="text-muted-foreground/35 hover:text-muted-foreground/60 transition-colors p-1 cursor-default"
            >
              <Pin className="w-3 h-3" />
            </button>
            <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground transition-colors p-1">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <AnimatePresence>
          {moveHint && (
            <motion.div
              initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="absolute left-1/2 -translate-x-1/2 -top-8 whitespace-nowrap px-2.5 py-1 rounded-full bg-background/95 backdrop-blur-xl border border-white/[0.08] text-[10px] font-mono text-muted-foreground shadow-lg shadow-black/40 z-10"
            >
              Moving &amp; pinning are coming soon — staying put for now
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex flex-col gap-1 select-auto" onPointerDown={e => e.stopPropagation()}>
        {/* ── Module-specific settings come FIRST — the active module's controls are
            always the foremost thing in the panel ── */}

        {/* Tasks — when a daily list clears its checks */}
        {activeModuleId === "tasks" && (
          <>
            <div className="flex items-center justify-between py-2.5 px-3 rounded-lg opacity-70 hover:opacity-100 transition-opacity">
              <div className="flex flex-col">
                <span className="text-xs font-semibold font-mono text-muted-foreground">Tasks — Daily reset</span>
                <span className="text-[10px] text-muted-foreground/50">When a daily list unchecks itself</span>
              </div>
              <input
                type="time"
                value={tasksResetTime}
                onChange={e => updateTasksResetTime(e.target.value)}
                aria-label="Daily reset time"
                className="bg-secondary border border-border rounded-md text-xs font-mono text-foreground px-2 py-1 outline-none cursor-pointer hover:border-primary/40 transition-colors [color-scheme:dark]"
              />
            </div>
            <div className="border-t border-border/40 my-1" />
          </>
        )}

        {/* Maths-specific */}
        {activeModuleId === "maths" && (
          <div className="flex flex-col gap-2 py-2.5 px-3 rounded-lg opacity-60 hover:opacity-90 transition-opacity">
            <span className="text-xs font-semibold font-mono text-muted-foreground">Maths — Custom digits</span>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground/60">Max digits per operand</span>
              <div className="flex items-center gap-1 bg-secondary/50 rounded-lg px-1.5 py-1">
                <button onClick={() => updateMathsDigits(mathsCustomDigits - 1)} className="w-6 h-6 rounded text-xs font-mono text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors">−</button>
                <span className="text-xs font-mono text-foreground min-w-[1.2rem] text-center">{mathsCustomDigits}</span>
                <button onClick={() => updateMathsDigits(mathsCustomDigits + 1)} className="w-6 h-6 rounded text-xs font-mono text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors">+</button>
              </div>
            </div>
          </div>
        )}
        {activeModuleId === "maths" && <div className="border-t border-border/40 my-1" />}

        {/* Expand — widen ONLY the main floating card (see more without scrolling);
            the nav, chrome capsules and edge peeks keep their size. */}
        <ToggleRow label="Expand" hint="Widen the main card horizontally" checked={cardExpanded} onToggle={() => setCardExpanded(!cardExpanded)} />
        <div className="border-t border-border/40 my-1" />

        {/* Navigation — position + scrolling feel */}
        <CapsuleSetting id="nav-position" label="Nav position" value={navPosition} onSelect={v => setNavPosition(v as NavPosition)}
          options={[{ value: "bottom", label: "Bottom" }, { value: "top", label: "Top" }, { value: "left", label: "Left" }, { value: "right", label: "Right" }]} />

        {/* Scrolling — Feel: the named momentum profile (Version One = coin flick) */}
        <CapsuleSetting id="scroll-feel" label="Scroll feel"
          hint={SCROLL_FEELS.find(f => f.value === scrollFeel)?.hint}
          value={scrollFeel} onSelect={pickScrollFeel}
          options={SCROLL_FEELS.map(f => ({ value: f.value, label: f.label }))} />

        <div className="border-t border-border/40 my-1" />

        {/* Developer mode — reveals dev-only affordances (e.g. the intro scrub bar) */}
        <ToggleRow label="Developer mode" hint="Show dev tools like the intro scrub bar" checked={devMode} onToggle={toggleDevMode} />
        {devMode && (
          <>
            <ToggleRow label="Normal visuals" hint="Run the normal-mode presentation while the dev tools stay open"
              checked={normalVisuals} onToggle={toggleNormalVisuals} />
            {/* Navigation Response Steepness — FROZEN for now; the Version One scroll feel is
                deterministic and does not read this. Shown greyed so it stays discoverable. */}
            <div className="flex flex-col gap-1.5 py-2.5 px-3 rounded-lg opacity-40 pointer-events-none select-none">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold font-mono text-muted-foreground">Navigation Response Steepness</span>
                <span className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground/70 border border-white/10 rounded px-1.5 py-0.5">Frozen</span>
              </div>
              <span className="text-[10px] text-muted-foreground/50">Frozen — the Version One scroll feel is deterministic and does not use this.</span>
              <input type="range" min={NAV_STEEP_MIN} max={NAV_STEEP_MAX} step={0.05} value={navSteep}
                onChange={e => changeNavSteep(parseFloat(e.target.value))} disabled readOnly aria-disabled="true" tabIndex={-1}
                className="w-full accent-muted-foreground cursor-not-allowed" />
            </div>
            {/* Capsule collapse selection — pick which multi-option capsules auto-collapse */}
            <ToggleRow label="Capsule collapse selection"
              hint="Click a multi-option capsule to toggle whether it auto-collapses"
              checked={capsuleSelect} onToggle={toggleCapsuleSelect} />
            {capsuleSelect && (
              <span className="block px-3 -mt-1 pb-1 text-[10px] text-muted-foreground/50">
                Tap any multi-option capsule anywhere in the app to make it <span className="text-[hsl(160_100%_45%)] font-semibold">compact</span> (green). Untapped capsules stay open.
              </span>
            )}
          </>
        )}

        <div className="border-t border-border/40 my-1" />

        {/* Title explains — how the expanding title presents module descriptions */}
        <CapsuleSetting id="title-explain" label="Title explains as" value={explain} onSelect={v => pickExplain(v as "rsvp" | "text")}
          options={[{ value: "rsvp", label: "RSVP" }, { value: "text", label: "Full text" }]} />

        <div className="border-t border-border/40 my-1" />

        {/* Time — the top-left time capsule */}
        <ToggleRow label="Time" hint="Show the time capsule (top-left)" checked={clock.show} onToggle={() => patchClock({ show: !clock.show })} />
        {clock.show && (
          <div className="flex flex-col gap-1 py-2 px-1 rounded-lg opacity-70 hover:opacity-100 transition-opacity">
            <CapsuleSetting id="time-style" label="Time style" value={clock.mode} onSelect={v => patchClock({ mode: v as ClockSettings["mode"] })}
              options={[{ value: "digital", label: "Digital" }, { value: "bars", label: "Bars" }]} />
            {clock.mode === "digital" && (
              <CapsuleSetting id="time-progress" label="Progress" value={clock.progress} onSelect={v => patchClock({ progress: v as ClockSettings["progress"] })}
                options={[{ value: "fill", label: "Fill" }, { value: "rim", label: "Rim ⚗" }]} />
            )}
            <div className="grid grid-cols-3 gap-1 bg-secondary/50 rounded-lg p-1 mx-1">
              {(["h", "m", "s"] as const).map(u => (
                <button key={u} onClick={() => patchClock({ [u]: !clock[u] })}
                  className={`flex-1 py-1 text-[10px] font-mono rounded-md transition-all duration-150 ${
                    clock[u] ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"}`}>
                  {u}{u}
                </button>
              ))}
            </div>
          </div>
        )}
        {clock.show && (
          <ToggleRow label="Pin calendar" hint="Keep the date & midnight capsules out — otherwise click the time"
            checked={clock.pinned} onToggle={() => patchClock({ pinned: !clock.pinned })} />
        )}

        <div className="border-t border-border/40 my-1" />
        <SettingsRSVPSection rowClass={rowClass} selectClass={selectClass} />
      </div>
    </motion.div>
  );
}

// ─── Top Toolbar ──────────────────────────────────────────────────────────────
// The title capsule IS the explainer: clicking it expands the capsule
// horizontally and downwards to reveal the module's description — as an RSVP
// reader or full text (Settings → Title explains). No "?" capsule.

function TopToolbar({
  moduleLabel, description, open, onToggle,
}: {
  moduleLabel: string;
  description: string;
  open:        boolean;
  onToggle:    () => void;
}) {
  const [mode, setMode] = useState(getExplainMode);
  useEffect(() => onExplainModeChange(setMode), []);
  // if the RSVP master toggle is off, the reader renders nothing — fall back
  // to full text so the description is never an empty flap
  const { enabled: rsvpEnabled } = useRSVP();
  return (
    <div className="fixed top-4 left-0 right-0 z-40 flex items-start justify-center px-4 pointer-events-none">
      {/* LayoutGroup: the explainer's exit-completion re-render must include
          the layout-enabled capsule, or the width SNAPS back instead of
          springing when the flap closes */}
      <LayoutGroup>
      <motion.div
        layout
        // width leads: OPENING expands horizontally with NO overshoot (clean,
        // no bubble) — the flap then extends downwards. CLOSING reverses it and
        // the horizontal shortening is much softer and slower, with a little
        // easing bounce as it settles back to the pill.
        transition={{ layout: open
          ? { type: "spring", stiffness: 340, damping: 38, mass: 1 }
          : { type: "spring", stiffness: 140, damping: 20, mass: 1.1 } }}
        style={{ borderRadius: 26 }}
        className="pointer-events-auto overflow-hidden flex flex-col items-center bg-background/85 backdrop-blur-2xl border border-white/[0.06] shadow-[0_4px_24px_rgba(0,0,0,0.4),0_0_0_1px_rgba(255,255,255,0.03)]"
      >
        <button
          onClick={onToggle}
          className="h-[52px] flex items-center px-8 hover:bg-white/[0.03] active:scale-[0.98] transition-all duration-150 w-full justify-center"
        >
          <span className="text-xs font-semibold text-foreground select-none whitespace-nowrap">{moduleLabel}</span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="explain"
              initial={{ height: 0, opacity: 0 }}
              // once the width has led, the flap extends DOWNWARDS on a
              // near-critical spring (no bounce) — a clean drop, not a bubble
              animate={{ height: "auto", opacity: 1,
                transition: {
                  height:  { type: "spring", stiffness: 300, damping: 34, delay: 0.1 },
                  opacity: { duration: 0.25, delay: 0.16 },
                } }}
              // closing reverses it: the flap eases shut FIRST (gentle, no
              // bounce), the text fading with it — then the width shortens back
              // on the slow, softly-bouncing spring above
              exit={{ height: 0, opacity: 0,
                transition: {
                  height:  { type: "spring", stiffness: 320, damping: 32 },
                  opacity: { duration: 0.22 },
                } }}
              className="w-[min(78vw,440px)]"
            >
              <div className="px-7 pb-5 pt-0.5">
                {mode === "rsvp" && rsvpEnabled
                  ? <RSVP text={description} />
                  : <p className="text-xs leading-relaxed text-muted-foreground/85 text-center">{description}</p>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      </LayoutGroup>
    </div>
  );
}

// ─── Portal Tooltips ──────────────────────────────────────────────────────────

// Simple hover tooltip — used for utility buttons (⊞, ⚙)
function NavTooltip({ text, rect, navPosition }: {
  text:        string;
  rect:        DOMRect;
  navPosition: NavPosition;
}) {
  const style: React.CSSProperties = (() => {
    switch (navPosition) {
      case "bottom": return { position: "fixed", left: rect.left + rect.width / 2, top:    rect.top - 8,              transform: "translateX(-50%) translateY(-100%)", zIndex: 9999, pointerEvents: "none" };
      case "top":    return { position: "fixed", left: rect.left + rect.width / 2, top:    rect.bottom + 8,           transform: "translateX(-50%)",                  zIndex: 9999, pointerEvents: "none" };
      case "left":   return { position: "fixed", left: rect.right + 8,             top:    rect.top + rect.height / 2, transform: "translateY(-50%)",                 zIndex: 9999, pointerEvents: "none" };
      case "right":  return { position: "fixed", right: window.innerWidth - rect.left + 8, top: rect.top + rect.height / 2, transform: "translateY(-50%)",            zIndex: 9999, pointerEvents: "none" };
    }
  })();

  return createPortal(
    <motion.div
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85 }}
      transition={{ duration: 0.11 }}
      style={style}
      className="px-2.5 py-1 rounded-full bg-background/92 backdrop-blur-xl border border-white/[0.08] shadow-lg shadow-black/50 text-[10px] font-medium text-foreground whitespace-nowrap"
    >
      {text}
    </motion.div>,
    document.body,
  );
}

// Hold tooltip — shown on long-press of a module icon
// phase "holding" = counting to 0.3s; phase "ready" = can release to pick
function NavHoldTooltip({ label, phase, rect, navPosition }: {
  label:       string;
  phase:       "holding" | "ready";
  rect:        DOMRect;
  navPosition: NavPosition;
}) {
  const GAP = 14;
  const arrowPos: React.CSSProperties = (() => {
    switch (navPosition) {
      case "bottom": return { bottom: -5, left: "50%", transform: "translateX(-50%) rotate(45deg)" };
      case "top":    return { top:    -5, left: "50%", transform: "translateX(-50%) rotate(45deg)" };
      case "left":   return { left:   -5, top:  "50%", transform: "translateY(-50%) rotate(45deg)" };
      case "right":  return { right:  -5, top:  "50%", transform: "translateY(-50%) rotate(45deg)" };
    }
  })();
  const motionDir = (() => {
    switch (navPosition) {
      case "bottom": return { y: 6 };
      case "top":    return { y: -6 };
      case "left":   return { x: -6 };
      case "right":  return { x: 6 };
    }
  })();
  const style: React.CSSProperties = (() => {
    switch (navPosition) {
      case "bottom": return { position: "fixed", left: rect.left + rect.width / 2, top:    rect.top  - GAP, transform: "translateX(-50%) translateY(-100%)", zIndex: 9999, pointerEvents: "none" };
      case "top":    return { position: "fixed", left: rect.left + rect.width / 2, top:    rect.bottom + GAP, transform: "translateX(-50%)",                 zIndex: 9999, pointerEvents: "none" };
      case "left":   return { position: "fixed", left: rect.right + GAP,           top:    rect.top + rect.height / 2, transform: "translateY(-50%)",        zIndex: 9999, pointerEvents: "none" };
      case "right":  return { position: "fixed", right: window.innerWidth - rect.left + GAP, top: rect.top + rect.height / 2, transform: "translateY(-50%)", zIndex: 9999, pointerEvents: "none" };
    }
  })();

  return createPortal(
    <motion.div
      initial={{ opacity: 0, scale: 0.88, ...motionDir }}
      animate={{ opacity: 1, scale: 1,    x: 0, y: 0 }}
      exit={{    opacity: 0, scale: 0.88, ...motionDir }}
      transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
      style={style}
    >
      <div className="relative bg-background/96 backdrop-blur-2xl border border-white/[0.1] rounded-xl shadow-2xl shadow-black/60 overflow-hidden">
        {/* Progress bar — fills over 300ms during "holding" phase */}
        <AnimatePresence>
          {phase === "holding" && (
            <motion.div
              key="bar"
              className="absolute top-0 left-0 h-0.5 bg-primary/50"
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 0.3, ease: "linear" }}
            />
          )}
          {phase === "ready" && (
            <motion.div
              key="bar-done"
              className="absolute top-0 left-0 h-0.5 bg-primary/80 w-full"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            />
          )}
        </AnimatePresence>

        <div className="px-3 pt-3 pb-2.5 flex flex-col gap-0.5 min-w-[148px]">
          {/* Module label */}
          <span className={`text-[11px] font-semibold font-mono whitespace-nowrap transition-colors duration-200 ${phase === "ready" ? "text-foreground" : "text-foreground/60"}`}>
            {label}
          </span>
          {/* Line 1 */}
          <span className={`text-[9px] font-mono whitespace-nowrap transition-colors duration-200 ${phase === "ready" ? "text-muted-foreground/40 line-through" : "text-muted-foreground/70"}`}>
            Hold for 0.3 seconds to select
          </span>
          {/* Line 2 */}
          <span className={`text-[9px] font-mono whitespace-nowrap transition-colors duration-200 ${phase === "ready" ? "text-primary/80" : "text-muted-foreground/30"}`}>
            Release to pick this module
          </span>
        </div>

        {/* Pointer arrow */}
        <div
          className="absolute w-2.5 h-2.5 bg-background/96 border-r border-b border-white/[0.1]"
          style={arrowPos}
        />
      </div>
    </motion.div>,
    document.body,
  );
}

// ─── Module Manager Panel ─────────────────────────────────────────────────────

function ModuleManagerPanel({
  orderedIds, hiddenIds, onToggleHidden, navPosition, folders,
}: {
  orderedIds:     string[];
  hiddenIds:      ModuleId[];
  onToggleHidden: (id: ModuleId) => void;
  navPosition:    NavPosition;
  folders:        FolderDef[];
}) {
  const panelPos: Record<NavPosition, string> = {
    bottom: "absolute bottom-full right-0 mb-3",
    top:    "absolute top-full right-0 mt-3",
    left:   "absolute left-full bottom-0 ml-3",
    right:  "absolute right-full bottom-0 mr-3",
  };
  const animY = navPosition === "bottom" ? 8 : navPosition === "top" ? -8 : 0;
  const folderModIds = useMemo(() => new Set(folders.flatMap(f => f.moduleIds)), [folders]);
  const navStandaloneIds = useMemo(
    () => new Set(orderedIds.filter(id => !id.startsWith("folder-"))),
    [orderedIds],
  );
  const shownCount = navStandaloneIds.size;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.93, y: animY }}
      animate={{ opacity: 1, scale: 1,    y: 0 }}
      exit={{    opacity: 0, scale: 0.93, y: animY }}
      transition={{ duration: 0.17, ease: [0.16, 1, 0.3, 1] }}
      className={`${panelPos[navPosition]} bg-background/95 backdrop-blur-2xl border border-white/[0.07] rounded-2xl shadow-2xl shadow-black/60 p-2 z-20`}
      style={{ minWidth: 196 }}
    >
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between px-2 pt-1 pb-1.5">
          <span className="text-[9px] font-mono text-muted-foreground/40 uppercase tracking-wider">All modules</span>
          <span className="text-[9px] font-mono text-muted-foreground/30">{shownCount} in nav</span>
        </div>
        {MODULES.map(mod => {
          const isHidden   = hiddenIds.includes(mod.id);
          const isInFolder = folderModIds.has(mod.id);
          return (
            <button
              key={mod.id}
              onClick={() => !isInFolder && onToggleHidden(mod.id)}
              className={`flex items-center gap-2.5 px-2 py-1.5 rounded-lg transition-all duration-150 text-left group ${
                isInFolder
                  ? "opacity-35 cursor-default"
                  : isHidden
                    ? "opacity-30 hover:opacity-60"
                    : "opacity-75 hover:opacity-100 hover:bg-white/[0.04]"
              }`}
            >
              <mod.Icon className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="text-[10px] font-mono flex-1">{mod.label}</span>
              {isInFolder
                ? <FolderOpen className="w-3 h-3 text-blue-400/50 flex-shrink-0" />
                : <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 transition-colors ${isHidden ? "bg-white/10" : "bg-primary/60"}`} />
              }
            </button>
          );
        })}
      </div>
    </motion.div>
  );
}

// ─── Folder Popup ─────────────────────────────────────────────────────────────

function FolderPopup({
  folder, anchorRect, navPosition, activeId,
  onSelectModule, onRename, onRemoveModule,
}: {
  folder:         FolderDef;
  anchorRect:     DOMRect;
  navPosition:    NavPosition;
  activeId:       ModuleId;
  onSelectModule: (id: ModuleId) => void;
  onRename:       (name: string) => void;
  onRemoveModule: (id: ModuleId) => void;
}) {
  const [nameVal, setNameVal] = useState(folder.name);

  // Keep nameVal in sync if folder is renamed externally
  useEffect(() => { setNameVal(folder.name); }, [folder.name]);

  // Centred over the folder icon and clamped to the viewport, but positioned with
  // bottom/left/right offsets (NOT transform — framer overrides transform). The
  // card is anchored by the edge facing the nav so it can only grow AWAY from the
  // bar and never overlaps it or spills off the page.
  const style: React.CSSProperties = (() => {
    // Sit just above the nav like the Manage modules / Settings menus: their
    // bottom is ~12px above the capsule top, and the folder icon sits ~8px below
    // that top, so anchoring 20px above the icon lines the card up with them.
    const GAP = 20, M = 8;
    const W = Math.min(440, Math.max(140, folder.moduleIds.length * 42 + 56));
    const H = 150;
    const clampX = (v: number) => Math.max(M, Math.min(window.innerWidth  - W - M, v));
    const clampY = (v: number) => Math.max(M, Math.min(window.innerHeight - H - M, v));
    const left   = clampX(anchorRect.left + anchorRect.width  / 2 - W / 2);
    const top    = clampY(anchorRect.top  + anchorRect.height / 2 - H / 2);
    const base: React.CSSProperties = { position: "fixed", zIndex: 9999, pointerEvents: "auto" };
    switch (navPosition) {
      case "bottom": return { ...base, left, bottom: window.innerHeight - anchorRect.top    + GAP };
      case "top":    return { ...base, left, top:    anchorRect.bottom + GAP };
      case "left":   return { ...base, top,  left:   anchorRect.right  + GAP };
      case "right":  return { ...base, top,  right:  window.innerWidth - anchorRect.left + GAP };
    }
  })();

  // Same reveal logic as the bin/folder drop targets when dragging a module.
  const motionDir = (() => {
    switch (navPosition) {
      case "bottom": return { y:  10 };
      case "top":    return { y: -10 };
      case "left":   return { x: -10 };
      case "right":  return { x:  10 };
    }
  })();

  return (
    <motion.div
      data-folder-popup=""
      style={style}
      initial={{ opacity: 0, scale: 0.86, ...motionDir }}
      animate={{ opacity: 1, scale: 1,    x: 0, y: 0 }}
      exit={{    opacity: 0, scale: 0.86, ...motionDir }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="bg-background/96 backdrop-blur-2xl border border-white/[0.08] rounded-2xl shadow-2xl shadow-black/60 p-3 flex flex-col items-center gap-2.5"
    >
      {/* The folder's own nav bar — module icons inside it, on top of the card */}
      <div className="flex items-center gap-1 px-2.5 py-2 bg-background/80 border border-white/[0.06] rounded-full shadow-[0_6px_24px_rgba(0,0,0,0.45)] max-w-[min(78vw,420px)] overflow-x-auto" style={{ scrollbarWidth: "none" }}>
        {folder.moduleIds.length === 0 ? (
          <span className="text-[10px] font-mono text-muted-foreground/40 px-3 py-1.5 whitespace-nowrap">Empty folder</span>
        ) : (
          folder.moduleIds.map(modId => {
            const mod = MODULES.find(m => m.id === modId);
            if (!mod) return null;
            const isActive = activeId === modId;
            return (
              <div key={modId} className="relative group flex-shrink-0">
                <button
                  onClick={() => onSelectModule(modId)}
                  title={mod.label}
                  aria-label={mod.label}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-150 ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-md shadow-primary/40"
                      : "text-muted-foreground/60 hover:bg-white/[0.08] hover:text-foreground"
                  }`}
                >
                  <mod.Icon className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onRemoveModule(modId)}
                  title="Remove from folder — sends it back to the nav bar"
                  aria-label={`Remove ${mod.label} from folder`}
                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-background border border-white/15 text-muted-foreground hover:text-red-300 hover:border-red-400/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all duration-150"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Folder name */}
      <input
        value={nameVal}
        onChange={e => setNameVal(e.target.value)}
        onBlur={() => onRename(nameVal.trim())}
        onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        placeholder="Folder name…"
        className="w-full text-center bg-transparent text-[11px] font-mono text-foreground/70 placeholder-muted-foreground/30 outline-none focus:text-foreground transition-colors"
      />
    </motion.div>
  );
}

// ─── NavCapsule ───────────────────────────────────────────────────────────────

function NavCapsule({
  activeId, setActiveId, onLand, navSteep,
  orderedIds, onReorder,
  hiddenIds, onToggleHidden,
  onOpenSettings, settingsOpen, onCloseSettings,
  navPosition, setNavPosition,
  cardExpanded, setCardExpanded,
  folders, onDropBin, onDropFolder, onRenameFolder, onRemoveFromFolder,
  devMode, introPlaying,
  trackXCtl, SRef, momActiveRef, navCtlRef,
}: {
  activeId:           ModuleId;
  setActiveId:        (id: ModuleId) => void;
  onLand:             (id: ModuleId) => void;
  navSteep:           number;
  orderedIds:         string[];
  onReorder:          (ids: string[]) => void;
  hiddenIds:          ModuleId[];
  onToggleHidden:     (id: ModuleId) => void;
  onOpenSettings:     () => void;
  settingsOpen:       boolean;
  onCloseSettings:    () => void;
  navPosition:        NavPosition;
  setNavPosition:     (p: NavPosition) => void;
  cardExpanded:       boolean;
  setCardExpanded:    (v: boolean) => void;
  folders:            FolderDef[];
  onDropBin:          (id: ModuleId) => void;
  onDropFolder:       (id: ModuleId) => void;
  onRenameFolder:     (folderId: string, name: string) => void;
  onRemoveFromFolder: (folderId: string, modId: ModuleId) => void;
  devMode:            boolean;
  introPlaying:       boolean;
  trackXCtl:          React.MutableRefObject<{ set: (px: number) => void; springTo: (i: number) => void }>;
  SRef:               React.MutableRefObject<number>;
  momActiveRef:       React.MutableRefObject<boolean>;
  navCtlRef:          React.MutableRefObject<{ glideTo: (id: ModuleId) => void; stop: () => void }>;
}) {
  const [hoveredId,      setHoveredId]      = useState<string | null>(null);
  const [hoveredRect,    setHoveredRect]    = useState<DOMRect | null>(null);
  const [managerOpen,    setManagerOpen]    = useState(false);
  const [draggingId,     setDraggingId]     = useState<string | null>(null);
  const [isDragging,     setIsDragging]     = useState(false);
  const [overTarget,     setOverTarget]     = useState<"bin" | "folder" | null>(null);
  const [openFolderId,   setOpenFolderId]   = useState<string | null>(null);
  const [folderAnchor,   setFolderAnchor]   = useState<DOMRect | null>(null);
  const capsuleRef    = useRef<HTMLDivElement>(null);
  const reorderRef    = useRef<HTMLDivElement>(null);
  const binRef        = useRef<HTMLDivElement>(null);
  const folderDropRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  // Wheel-momentum state (read inside the rAF without re-subscribing the listener)
  const activeIdRef = useRef(activeId);
  useEffect(() => { activeIdRef.current = activeId; }, [activeId]);
  const scrollPos = useRef(0);   // fractional module index — THE single source of truth for the visual track
  const scrollVel = useRef(0);   // modules / second
  const momRaf    = useRef(0);
  const momLastT  = useRef(0);
  const wheelAccum = useRef(0);  // sub-notch wheel-delta accumulator (tiny deltas never dropped)
  const targetIdx  = useRef(0);  // the integer module the glide is settling ON (accumulated notches)
  const lastWheelT = useRef(0);  // ms of the previous wheel event (gap → a fresh deliberate hair-scroll)
  const modsRef       = useRef<ModuleId[]>([]);        // live scrollable module list — read by the mount-only rAF
  const setActiveIdRef = useRef(setActiveId);          // live RAW setter (pass-through) — so the glide never re-subscribes
  const onLandRef     = useRef(onLand);                // live "landed" callback — logs only when the glide settles
  const navSteepRef   = useRef(navSteep);              // live Navigation Response Steepness (dev slider)
  const scrollFeelRef = useRef(getScrollFeel());       // live scroll feel — "v1" (coin flick) | "v2" (continuous)
  useEffect(() => onScrollFeelChange(v => { scrollFeelRef.current = v; }), []);
  // No hold delay: items are always draggable. A stationary press is a click;
  // movement transitions straight into a drag (framer's built-in drag threshold).

  const isVertical = navPosition === "left" || navPosition === "right";

  // Build ordered nav items: module items + folder icons
  type NavItem =
    | { type: "module"; id: ModuleId; Icon: React.ComponentType<{ className?: string }>; label: string }
    | { type: "folder"; id: string; folder: FolderDef }
    | { type: "pair"; id: ModuleId };   // dev-mode intro+body, shown in ONE capsule

  const navItems = useMemo<NavItem[]>(() => {
    let items = orderedIds.map(id => {
      const mod = MODULES.find(m => m.id === id);
      if (mod && !hiddenIds.includes(mod.id)) return { type: "module" as const, id: mod.id, Icon: mod.Icon, label: mod.label };
      const folder = folders.find(f => f.id === id);
      if (folder) return { type: "folder" as const, id: folder.id, folder };
      return null;
    }).filter(Boolean) as NavItem[];
    // The intro and the Body module read as ONE module: normally the intro has
    // no nav presence (it plays, then fades into Body). In DEVELOPER MODE they
    // separate — but share a single grouped capsule in the nav.
    if (!devMode) {
      items = items.filter(i => !(i.type === "module" && i.id === "intro"));
    } else {
      items = items
        .filter(i => !(i.type === "module" && i.id === "body"))
        .map(i => (i.type === "module" && i.id === "intro" ? { type: "pair" as const, id: "intro" as ModuleId } : i));
    }
    return items;
  }, [orderedIds, hiddenIds, folders, devMode]);

  // Track pointer during active drag — highlight the bin/folder the pointer is over.
  useEffect(() => {
    if (!isDragging) { setOverTarget(null); return; }
    const onMove = (e: PointerEvent) => {
      const { clientX: x, clientY: y } = e;
      // Generous hit padding so that once the pointer leaves the nav bar it can
      // comfortably land on the bin or folder without pixel-perfect aiming.
      const PAD = 26;
      const inR = (r: DOMRect) =>
        x >= r.left - PAD && x <= r.right + PAD && y >= r.top - PAD && y <= r.bottom + PAD;
      const bR = binRef.current?.getBoundingClientRect();
      const fR = folderDropRef.current?.getBoundingClientRect();
      if (bR && inR(bR)) setOverTarget("bin");
      else if (fR && inR(fR)) setOverTarget("folder");
      else setOverTarget(null);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => document.removeEventListener("pointermove", onMove);
  }, [isDragging]);

  // Wheel → MOMENTUM scroll through modules. A single notch nudges one module; a
  // fast flick builds velocity and COASTS through several, decelerating like a
  // spin-wheel (the harder the flick, the further); scrolling the other way
  // instantly cancels and reverses. The floating strip (spring-following activeId)
  // glides along with the same momentum.
  // live values the mount-only momentum loop reads through refs (so a re-render from
  // stepTo NEVER re-subscribes the wheel listener / cancels the rAF mid-glide)
  const scrollMods = useMemo(() => navItems.flatMap(n =>
    n.type === "module" ? [n.id as ModuleId] :
    n.type === "pair"   ? (["intro", "body"] as ModuleId[]) : []), [navItems]);
  modsRef.current = scrollMods;
  setActiveIdRef.current = setActiveId;
  onLandRef.current = onLand;
  navSteepRef.current = navSteep;
  useEffect(() => {
    const el = capsuleRef.current;
    if (!el) return;
    const clampP = (p: number) => Math.max(0, Math.min(modsRef.current.length - 1, p));
    const stepTo = (idx: number) => { const id = modsRef.current[idx]; if (id && id !== activeIdRef.current) setActiveIdRef.current(id); };
    // ── Navigation scrolling — "Version One" (coin flick) ─────────────────────────────────────
    // targetIdx = the COMMITTED module the glide is settling ON; scrollPos = the visual float position;
    // activeId = round(scrollPos) so the nav highlight and the card share ONE truth.
    // FEEL — a coin flicked flat across a smooth table. A single notch commits exactly one module.
    // Scrolling MORE than one module (a quick flick of several notches) engages momentum that carries
    // the target FURTHER the faster you scroll; the glide then DECELERATES — gently, gradually and
    // deterministically — to rest on a module. The motion only ever slows down (it never speeds up
    // mid-glide), it begins settling the INSTANT scrolling stops, and it always lands exactly on a
    // module: no rollback, no stopping between modules, no overshoot.
    //   Deceleration model: speed ∝ √(distance-to-target) → CONSTANT deceleration, the physics of a
    //   coin coming to rest under friction. Speed is greatest the moment the flick lands (set by how
    //   far the flick projected the target) and eases down to zero in finite time. Fully deterministic:
    //   no ease-out spring, no timing spring. Navigation Response Steepness is FROZEN — it does not
    //   affect this profile. (This is Version One; Settings → Navigation → Scroll feel.)
    const WINDOW = 120;        // ms — beyond this gap a wheel event counts as a fresh, decisive notch
    const NOTCH = 100;         // px of accumulated high-res delta = one notch
    const MIN_PX = 26;         // a wheel event >= this is a decisive notch → registers immediately
    const DECEL = 8;           // deceleration strength — higher = shorter, firmer slide (≈2·√dist/DECEL s to settle)
    const MOM_MAX = 3;         // most extra modules a fast flick projects the target ahead (momentum)
    const MOM_TAU = 80;        // momentum onset — higher = must flick faster before it carries further
    // Modules committed in the CURRENT continuous gesture. The first module of a gesture is always an
    // exact +1 (no momentum); momentum only engages once the gesture has moved MORE than one module — so a
    // single notch from rest is exactly one module no matter how soon it follows a previous gesture. Resets
    // the instant the glide settles, so a scroll from rest always begins a fresh, single-step gesture.
    let gestureSteps = 0;

    // ── Version Two — continuous momentum interruption (velocity physics) ──────────────────────
    // The selector is ONE continuous physical body: a live position (scrollPos) and velocity
    // (scrollVel). A notch adds velocity in its direction; a notch OPPOSITE the active drive
    // INSTANTLY freezes it (velocity → 0) at its exact position and it settles onto the nearest
    // module; a further opposite notch resumes motion from that exact point in the new direction —
    // never restarting from a module or target. No overshoot, no rollback, no discontinuity.
    const V2_IMPULSE = 6.0;    // modules/s added to velocity per notch
    const V2_VMAX = 34;        // velocity cap (modules/s)
    const V2_FRICTION = 6.0;   // 1/s exponential friction while driving (a flick coasts ≈ vel/FRICTION modules)
    const V2_SPRING = 90;      // critically-damped settle stiffness → target module (no overshoot)
    const V2_SETTLE_VEL = 0.6; // driving velocity below this (with input paused) hands off to settling
    let v2intent = 0;                    // active drive direction: -1 | 0 (settling/idle) | +1
    let v2seek: number | null = null;    // a clicked target the settle spring seeks exactly (else nearest)
    const v2Frame = (now: number, dt: number) => {
      const maxI = modsRef.current.length - 1;
      if (v2intent !== 0) {
        // DRIVING — integrate velocity under exponential friction (a coasting flick)
        scrollPos.current += scrollVel.current * dt;
        scrollVel.current *= Math.exp(-V2_FRICTION * dt);
        if (Math.abs(scrollVel.current) < V2_SETTLE_VEL && (now - lastWheelT.current) > 90) v2intent = 0;  // spent → settle
      } else {
        // SETTLING — critically-damped pull to the target module (nearest, or a clicked seek); lands exactly
        const tgt = v2seek !== null ? clampP(v2seek) : clampP(Math.round(scrollPos.current));
        const disp = tgt - scrollPos.current;
        const acc = V2_SPRING * disp - 2 * Math.sqrt(V2_SPRING) * scrollVel.current;
        scrollVel.current += acc * dt;
        scrollPos.current += scrollVel.current * dt;
        const crossed = disp !== 0 && Math.sign(tgt - scrollPos.current) !== Math.sign(disp);   // guard: never overshoot
        if (crossed || (Math.abs(tgt - scrollPos.current) < 0.006 && Math.abs(scrollVel.current) < 0.03)) {
          scrollPos.current = tgt; scrollVel.current = 0; v2seek = null;
          trackXCtl.current.set(-tgt * SRef.current);
          stepTo(tgt);
          const landed = modsRef.current[tgt]; if (landed) onLandRef.current(landed);
          momRaf.current = 0; momActiveRef.current = false;
          return;
        }
      }
      if (scrollPos.current < 0) { scrollPos.current = 0; if (scrollVel.current < 0) scrollVel.current = 0; }         // walls: kill velocity into an end
      else if (scrollPos.current > maxI) { scrollPos.current = maxI; if (scrollVel.current > 0) scrollVel.current = 0; }
      trackXCtl.current.set(-scrollPos.current * SRef.current);
      stepTo(clampP(Math.round(scrollPos.current)));   // nav highlight + card share ONE truth every frame
      momRaf.current = requestAnimationFrame(loop);
    };

    const loop = (now: number) => {
      const dt = Math.min(0.03, (now - momLastT.current) / 1000); momLastT.current = now;
      if (scrollFeelRef.current === "v2") { v2Frame(now, dt); return; }   // continuous-physics profile
      const tgt = targetIdx.current;
      const dist = tgt - scrollPos.current;
      const adist = Math.abs(dist);
      if (adist < 0.006) {               // arrived → snap exactly onto the module
        scrollPos.current = tgt;
        trackXCtl.current.set(-tgt * SRef.current);
        stepTo(tgt);
        const landed = modsRef.current[tgt]; if (landed) onLandRef.current(landed);   // log the visit ONLY on landing
        momRaf.current = 0; momActiveRef.current = false;
        gestureSteps = 0;                // settled → the next scroll starts a fresh single-step gesture
        return;
      }
      // speed ∝ √distance → constant deceleration (a coin coming to rest). Never accelerates: speed is
      // largest when the flick is fresh (distance largest) and only decreases as the glide settles.
      const speed = DECEL * Math.sqrt(adist);                           // modules/sec
      let step = Math.sign(dist) * speed * dt;
      if (Math.abs(step) >= adist) step = dist;                         // NEVER overshoot past the module
      scrollPos.current += step;
      trackXCtl.current.set(-scrollPos.current * SRef.current);
      stepTo(clampP(Math.round(scrollPos.current)));                    // activeId = nearest module, live
      momRaf.current = requestAnimationFrame(loop);
    };
    const start = () => {
      if (momRaf.current === 0) { momActiveRef.current = true; momLastT.current = performance.now(); momRaf.current = requestAnimationFrame(loop); }
    };
    // ONE notch → move / reduce / cancel / reverse — a notch can never disappear
    const commitStep = (dir: number, gap: number) => {
      const near = clampP(Math.round(scrollPos.current));
      const heading = Math.sign(targetIdx.current - scrollPos.current);
      if (heading !== 0 && dir !== heading) {
        // opposite while gliding → a reversal is a fresh intent: CANCEL the fling (land the nearest
        // module) or, if already there, step one the new way — and momentum restarts from one.
        if (targetIdx.current !== near) { targetIdx.current = near; gestureSteps = 0; }
        else { targetIdx.current = clampP(near + dir); gestureSteps = 1; }
      } else if (gestureSteps === 0) {
        targetIdx.current = clampP(near + dir);                         // FIRST module of the gesture — exactly one
        gestureSteps = 1;
      } else {
        // momentum — the gesture has already moved ≥1 module, so a further notch projects the target
        // FURTHER the faster you scroll (deterministically); the √-decel glide carries it there, slowing
        // the whole way. Slow/normal scrolls add ~0 extra; only a genuinely fast flick reaches +MOM_MAX.
        const rate = 1000 / Math.max(8, gap);                          // notches/sec
        const extra = Math.round(MOM_MAX * (1 - Math.exp(-rate / MOM_TAU)));
        targetIdx.current = clampP(targetIdx.current + dir * (1 + extra));
        gestureSteps += 1;
      }
      start();
    };
    // v2 — one notch: DRIVE in dir, or (if dir is opposite the active drive) INSTANTLY freeze at the
    // exact current position (velocity → 0) so it settles onto the nearest module. A subsequent opposite
    // notch then DRIVEs from that frozen point in the new direction — one continuous interaction.
    const v2Notch = (dir: number) => {
      if (v2intent !== 0 && dir !== v2intent) {
        scrollVel.current = 0;            // OPPOSITE-DIRECTION INTERRUPTION — freeze this frame, cancel momentum
        v2intent = 0;
      } else {
        v2intent = dir; v2seek = null;    // DRIVE — accelerate in dir (from rest / same dir / resuming a reversal)
        scrollVel.current += dir * V2_IMPULSE;
        if (Math.abs(scrollVel.current) > V2_VMAX) scrollVel.current = dir * V2_VMAX;
      }
      start();
    };
    // clicks glide through the SAME controller as the wheel → nav + card move together, one driver.
    const glideTo = (id: ModuleId) => {
      const i = modsRef.current.indexOf(id);
      if (i < 0) { setActiveIdRef.current(id); return; }
      if (momRaf.current === 0) { const c = modsRef.current.indexOf(activeIdRef.current); if (c >= 0) scrollPos.current = c; }
      if (scrollFeelRef.current === "v2") { v2seek = clampP(i); v2intent = 0; }   // v2 — settle-seek to the clicked module
      else targetIdx.current = clampP(i);
      start();
    };
    navCtlRef.current = {
      glideTo,
      stop: () => { cancelAnimationFrame(momRaf.current); momRaf.current = 0; momActiveRef.current = false; wheelAccum.current = 0; },
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const raw = e.deltaY || e.deltaX;
      if (!raw) return;
      const px = e.deltaMode === 1 ? raw * 16 : e.deltaMode === 2 ? raw * (el.clientHeight || 480) : raw;  // normalise to px
      const dir = Math.sign(px);
      const now = performance.now();
      const gap = now - lastWheelT.current; lastWheelT.current = now;
      if (momRaf.current === 0) {                                       // idle → re-lock the float truth to the committed module
        const i = modsRef.current.indexOf(activeIdRef.current);
        if (i >= 0) { scrollPos.current = i; targetIdx.current = i; }
        gestureSteps = 0;                                              // v1: a scroll from rest begins a fresh gesture
        scrollVel.current = 0; v2intent = 0; v2seek = null;           // v2: start from zero velocity, no stale seek
      }
      if (wheelAccum.current !== 0 && Math.sign(px) !== Math.sign(wheelAccum.current)) wheelAccum.current = 0;  // reverse → drop stale opposite remainder
      // ALWAYS accumulate first so sub-notch progress is never discarded. A decisive/isolated event
      // registers ≥1 notch immediately (no dead-zone); tiny high-res deltas accumulate to a notch.
      let count: number;
      wheelAccum.current += px;
      if (Math.abs(px) >= MIN_PX || gap > WINDOW) {
        count = Math.max(1, Math.round(Math.abs(px) / 220));            // one, unless a genuinely huge single flick
      } else {
        count = Math.trunc(Math.abs(wheelAccum.current) / NOTCH);
      }
      if (count === 0) return;
      wheelAccum.current -= Math.sign(wheelAccum.current) * Math.min(count * NOTCH, Math.abs(wheelAccum.current));  // consume, KEEP the remainder
      // Route each notch to the active scroll feel. v1: commitStep (target + √-decel). v2: v2Notch
      // (velocity impulse, or an instant opposite-direction freeze). Both share scrollPos as the truth.
      const v2 = scrollFeelRef.current === "v2";
      for (let k = 0; k < count; k++) { if (v2) v2Notch(dir); else commitStep(dir, gap); }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => { el.removeEventListener("wheel", onWheel); cancelAnimationFrame(momRaf.current); momRaf.current = 0; momActiveRef.current = false; wheelAccum.current = 0; };
    // MOUNT-ONLY: reads live mods/setActiveId via refs → a re-render can't kill the glide
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close manager on outside click
  useEffect(() => {
    if (!managerOpen) return;
    const h = (e: MouseEvent) => {
      if (!capsuleRef.current?.contains(e.target as HTMLElement)) setManagerOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [managerOpen]);

  // Close settings on outside click (the panel lives inside the capsule, so
  // clicks within it are ignored — only clicks outside the nav close it).
  useEffect(() => {
    if (!settingsOpen) return;
    const h = (e: MouseEvent) => {
      if (!capsuleRef.current?.contains(e.target as HTMLElement)) onCloseSettings();
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [settingsOpen, onCloseSettings]);

  // Close folder popup on outside click
  useEffect(() => {
    if (!openFolderId) return;
    const h = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest("[data-folder-popup]") && !t.closest("[data-folder-btn]")) setOpenFolderId(null);
    };
    document.addEventListener("mousedown", h, { capture: true });
    return () => document.removeEventListener("mousedown", h, { capture: true });
  }, [openFolderId]);

  // Browser zoom / display-scale changes fire `resize` and invalidate framer's
  // cached Reorder layout measurements, which can leave the icon row scattered or
  // stretched. Remount the row (key bump) once the resize settles so it lays out
  // fresh from CSS. Skipped mid-drag so an active reorder is never interrupted.
  const [navEpoch, setNavEpoch] = useState(0);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(t);
      t = setTimeout(() => { if (!isDraggingRef.current) setNavEpoch(e => e + 1); }, 180);
    };
    window.addEventListener("resize", onResize);
    return () => { clearTimeout(t); window.removeEventListener("resize", onResize); };
  }, []);

  const posClass: Record<NavPosition, string> = {
    bottom: "bottom-4 left-1/2 -translate-x-1/2",
    top:    "top-20 left-1/2 -translate-x-1/2",
    left:   "left-4 top-1/2 -translate-y-1/2",
    right:  "right-4 top-1/2 -translate-y-1/2",
  };

  // Settings panel anchors to the nav capsule (top-right above the gear), mirroring
  // the module manager — and expands away from the nav as it grows.
  const settingsPanelPos: Record<NavPosition, string> = {
    bottom: "absolute bottom-full right-0 mb-3",
    top:    "absolute top-full right-0 mt-3",
    left:   "absolute left-full bottom-0 ml-3",
    right:  "absolute right-full bottom-0 mr-3",
  };

  const capsuleClass = isVertical
    ? "relative flex flex-col items-center gap-2 px-2 py-3 max-h-[calc(100vh-3rem)] bg-background/85 backdrop-blur-2xl border border-white/[0.06] rounded-2xl shadow-[0_8px_40px_rgba(0,0,0,0.55),0_0_0_1px_rgba(255,255,255,0.03)]"
    : "relative flex flex-row items-center gap-2 px-3 py-2 bg-background/85 backdrop-blur-2xl border border-white/[0.06] rounded-full shadow-[0_8px_40px_rgba(0,0,0,0.55),0_0_0_1px_rgba(255,255,255,0.03)]";

  const btnBase = "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-200";
  const utilBtn = "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-200";

  const onHover = (id: string, e: React.MouseEvent) => {
    if (isDraggingRef.current) return;
    setHoveredId(id);
    setHoveredRect((e.currentTarget as HTMLElement).getBoundingClientRect());
  };
  const onLeave = () => setHoveredId(null);

  const tooltipLabel =
    hoveredId === "__manager"  ? "Manage modules" :
    hoveredId === "__settings" ? "Settings" :
    hoveredId?.startsWith("folder-") ? (folders.find(f => f.id === hoveredId)?.name || "Folder") :
    MODULES.find(m => m.id === hoveredId)?.label ?? "";

  // Where drag-reveal capsules appear (relative to nav capsule div).
  // Centred with negative margin (not transform) so framer's drag transform doesn't fight it.
  // Group is two 52px capsules + 10px gap = 114px → half = 57px.
  const dragTargetStyle: Record<NavPosition, React.CSSProperties> = {
    bottom: { position: "absolute", bottom: "calc(100% + 14px)", left: "50%", marginLeft: -57, display: "flex", flexDirection: "row",    gap: 10 },
    top:    { position: "absolute", top:    "calc(100% + 14px)", left: "50%", marginLeft: -57, display: "flex", flexDirection: "row",    gap: 10 },
    left:   { position: "absolute", left:   "calc(100% + 14px)", top:  "50%", marginTop:  -57, display: "flex", flexDirection: "column", gap: 10 },
    right:  { position: "absolute", right:  "calc(100% + 14px)", top:  "50%", marginTop:  -57, display: "flex", flexDirection: "column", gap: 10 },
  };

  const dragInitDir: Record<NavPosition, { x?: number; y?: number }> = {
    bottom: { y: 10 }, top: { y: -10 }, left: { x: -10 }, right: { x: 10 },
  };

  // Matches the live-hover padding so the drop on release is just as forgiving.
  const inRect = (x: number, y: number, r: DOMRect, pad = 26) =>
    x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;

  return (
    <div className={`fixed z-50 ${posClass[navPosition]}`}>

      {/* ── Nav capsule (shifts slightly when dragging) ── */}
      <motion.div
        ref={capsuleRef}
        animate={{ x: 0, y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        className={capsuleClass}
      >
        {/* Drag-reveal targets — STATIONARY above/beside the nav (they no longer
            follow the dragged module, so you can aim at them, click them, or move
            the pointer past them without selecting). */}
        <AnimatePresence>
          {isDragging && (
            <motion.div
              style={dragTargetStyle[navPosition]}
              initial={{ opacity: 0, scale: 0.86, ...dragInitDir[navPosition] }}
              animate={{ opacity: 1, scale: 1,    x: 0, y: 0 }}
              exit={{    opacity: 0, scale: 0.86, ...dragInitDir[navPosition] }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {/* Bin — removes from nav */}
              <motion.div
                ref={binRef}
                animate={{ scale: overTarget === "bin" ? 1.18 : 1 }}
                transition={{ type: "spring", stiffness: 400, damping: 22 }}
                aria-label="Remove from navigation"
                className={`w-[52px] h-[52px] flex items-center justify-center rounded-2xl select-none border backdrop-blur-2xl transition-colors duration-150 ${
                  overTarget === "bin"
                    ? "bg-red-500/25 border-red-400/80 shadow-[0_0_26px_8px_rgba(239,68,68,0.40)]"
                    : "bg-red-500/10 border-red-400/30 shadow-[0_8px_30px_rgba(0,0,0,0.45)]"
                }`}
              >
                <Trash2 className={`w-5 h-5 flex-shrink-0 transition-colors duration-150 ${overTarget === "bin" ? "text-red-200" : "text-red-400/70"}`} />
              </motion.div>

              {/* Folder — groups into folder */}
              <motion.div
                ref={folderDropRef}
                animate={{ scale: overTarget === "folder" ? 1.18 : 1 }}
                transition={{ type: "spring", stiffness: 400, damping: 22 }}
                aria-label="Add to folder"
                className={`w-[52px] h-[52px] flex items-center justify-center rounded-2xl select-none border backdrop-blur-2xl transition-colors duration-150 ${
                  overTarget === "folder"
                    ? "bg-blue-500/25 border-blue-400/80 shadow-[0_0_26px_8px_rgba(59,130,246,0.40)]"
                    : "bg-blue-500/10 border-blue-400/30 shadow-[0_8px_30px_rgba(0,0,0,0.45)]"
                }`}
              >
                <Folder className={`w-5 h-5 flex-shrink-0 transition-colors duration-150 ${overTarget === "folder" ? "text-blue-200" : "text-blue-400/70"}`} />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Module manager floating panel */}
        <AnimatePresence>
          {managerOpen && (
            <ModuleManagerPanel
              orderedIds={orderedIds}
              hiddenIds={hiddenIds}
              onToggleHidden={onToggleHidden}
              navPosition={navPosition}
              folders={folders}
            />
          )}
        </AnimatePresence>

        {/* Settings floating panel — anchored to the nav (top-right above the gear) */}
        <AnimatePresence>
          {settingsOpen && (
            <div className={`${settingsPanelPos[navPosition]} z-40`}>
              <SettingsPanel
                onClose={onCloseSettings}
                navPosition={navPosition}
                setNavPosition={setNavPosition}
                cardExpanded={cardExpanded}
                setCardExpanded={setCardExpanded}
                activeModuleId={activeId}
                navAnimOrigin={navPosition}
              />
            </div>
          )}
        </AnimatePresence>

        {/* Scrollable module + folder icons — hold 200ms, then drag to reorder.
            Keyed by navEpoch: remounts with fresh layout after zoom/resize. */}
        <Reorder.Group
          key={`nav-row-${navEpoch}`}
          ref={reorderRef}
          axis={isVertical ? "y" : "x"}
          values={orderedIds}
          onReorder={(newOrder) => onReorder(newOrder as string[])}
          as="div"
          style={{
            display: "flex",
            flexDirection: isVertical ? "column" : "row",
            alignItems: "center",
            // Spacing references an icon's FULL footprint (selected glow + quantity
            // badge), not just the glyph, so badged icons never crowd their neighbours.
            gap: 9,
            listStyle: "none",
            // The capsule is a base, not a clipper. The scroll box needs overflow for
            // many items, but that clips resting glows/badges. So bleed the scroll box
            // outward with padding and negate it with margin: the clip region grows to
            // include the decoration band, while layout position stays put.
            paddingTop: 18, paddingBottom: 18, paddingLeft: 4, paddingRight: 4,
            marginTop: -18, marginBottom: -18, marginLeft: -4, marginRight: -4,
            overflowX: isVertical ? undefined : (isDragging ? "visible" : "auto"),
            overflowY: isVertical ? (isDragging ? "visible" : "auto") : undefined,
            maxWidth:  isVertical ? undefined : "calc(100vw - 7rem)",
            maxHeight: isVertical ? "calc(100vh - 6rem)" : undefined,
            scrollbarWidth: "none",
          }}
        >
          {navItems.map(item => {
            const isItemDragging = draggingId === item.id;
            const dragAxis       = isVertical ? "y" as const : "x" as const;

            // ── Folder item ──────────────────────────────────────────────────
            if (item.type === "folder") {
              const { folder } = item;
              return (
                <Reorder.Item
                  key={item.id}
                  value={item.id}
                  as="div"
                  drag={dragAxis}
                  dragMomentum={false}
                  dragConstraints={reorderRef}
                  dragElastic={0.05}
                  style={{ flexShrink: 0, position: "relative", touchAction: "none", zIndex: isItemDragging ? 999 : 1 }}
                  whileDrag={{ scale: 1.4, zIndex: 999 }}
                  transition={{ type: "spring", stiffness: 280, damping: 32, mass: 0.9 }}
                  onDragStart={() => { isDraggingRef.current = true; setIsDragging(true); setDraggingId(item.id); }}
                  onDragEnd={() => {
                    setIsDragging(false);
                    setTimeout(() => { isDraggingRef.current = false; }, 60);
                    setDraggingId(null);
                    setOverTarget(null);
                  }}
                  onMouseEnter={e => { if (!isDraggingRef.current) { setHoveredId(item.id); setHoveredRect((e.currentTarget as HTMLElement).getBoundingClientRect()); } }}
                  onMouseLeave={onLeave}
                >
                  <button
                    data-folder-btn=""
                    onClick={e => {
                      if (isDraggingRef.current) return;
                      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                      const willOpen = openFolderId !== item.id;
                      setOpenFolderId(willOpen ? item.id : null);
                      setFolderAnchor(rect);
                      if (willOpen) { setManagerOpen(false); onCloseSettings(); }
                    }}
                    className={`${btnBase} relative ${
                      isItemDragging
                        ? "bg-white/15 text-blue-200 ring-1 ring-white/25 backdrop-blur-2xl shadow-[0_18px_50px_rgba(0,0,0,0.6)] cursor-grabbing"
                        : openFolderId === item.id
                          ? "bg-blue-500/15 text-blue-300 cursor-grab"
                          : "text-blue-400 opacity-[0.6] hover:opacity-100 hover:bg-blue-500/[0.1] hover:text-blue-300 cursor-grab"
                    }`}
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] rounded-full bg-blue-500/70 text-[8px] font-bold text-white flex items-center justify-center px-0.5 leading-none">
                      {folder.moduleIds.length}
                    </span>
                  </button>
                </Reorder.Item>
              );
            }

            // ── Dev-mode pair: intro (Z) + Body sharing ONE capsule ──────────
            if (item.type === "pair") {
              const seg = (id: ModuleId, Icon: React.ComponentType<{ className?: string }>) => (
                <button
                  onClick={() => { if (!isDraggingRef.current) navCtlRef.current.glideTo(id); }}
                  data-testid={`nav-${id}`}
                  className={`relative w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-all duration-200 ${
                    activeId === id
                      ? "text-primary-foreground"
                      : "text-muted-foreground opacity-50 hover:opacity-100 hover:bg-white/[0.07] hover:text-foreground"}`}
                >
                  {activeId === id && (
                    <motion.div layoutId="navPill" className="absolute inset-0 rounded-lg bg-primary shadow-md shadow-primary/40"
                      transition={{ type: "spring", stiffness: 440, damping: 36 }} />
                  )}
                  <span className="relative z-10 flex items-center justify-center"><JiggleIcon Icon={Icon} /></span>
                </button>
              );
              return (
                <Reorder.Item
                  key="intro-body" value={item.id} as="div"
                  drag={dragAxis} dragMomentum={false} dragConstraints={reorderRef} dragElastic={0.05}
                  style={{ flexShrink: 0, position: "relative", touchAction: "none", zIndex: isItemDragging ? 999 : 1 }}
                  whileDrag={{ scale: 1.2, zIndex: 999 }}
                  transition={{ type: "spring", stiffness: 280, damping: 32, mass: 0.9 }}
                  onDragStart={() => { isDraggingRef.current = true; setIsDragging(true); setDraggingId(item.id); }}
                  onDragEnd={() => { setIsDragging(false); setTimeout(() => { isDraggingRef.current = false; }, 60); setDraggingId(null); setOverTarget(null); }}
                  onMouseEnter={e => { if (!isDraggingRef.current) { setHoveredId(item.id); setHoveredRect((e.currentTarget as HTMLElement).getBoundingClientRect()); } }}
                  onMouseLeave={onLeave}
                >
                  <div className={`flex ${isVertical ? "flex-col" : "flex-row"} items-center gap-0.5 rounded-xl p-0.5 bg-white/[0.04] ring-1 ring-white/[0.08]`}>
                    {seg("intro", Sparkles)}
                    {seg("body", PersonStanding)}
                  </div>
                </Reorder.Item>
              );
            }

            // ── Module item ──────────────────────────────────────────────────
            const { id } = item;
            let { Icon } = item;
            const isActive = activeId === id;
            if (id === "body" && !devMode && introPlaying) {
              // the intro and Body are ONE floating card: while the intro
              // plays inside it, this slot wears the intro's icon, morphing
              // back to the body icon at the handoff. (The star/sparkles icon
              // is RESERVED for the future AI-assistant module.)
              Icon = Sparkles;
            }
            return (
              <Reorder.Item
                key={id}
                value={id}
                as="div"
                drag={dragAxis}
                dragMomentum={false}
                dragConstraints={reorderRef}
                dragElastic={0.05}
                style={{ flexShrink: 0, position: "relative", touchAction: "none", zIndex: isItemDragging ? 999 : 1 }}
                whileDrag={{ scale: 1.4, zIndex: 999 }}
                transition={{ type: "spring", stiffness: 280, damping: 32, mass: 0.9 }}
                onDragStart={() => { isDraggingRef.current = true; setIsDragging(true); setDraggingId(id); }}
                onDragEnd={(_ev, info) => {
                  setIsDragging(false);
                  setTimeout(() => { isDraggingRef.current = false; }, 60);
                  // Hit-test drop targets
                  const { x, y } = info.point;
                  const bR = binRef.current?.getBoundingClientRect();
                  const fR = folderDropRef.current?.getBoundingClientRect();
                  if (bR && inRect(x, y, bR)) {
                    onDropBin(id);
                  } else if (fR && inRect(x, y, fR)) {
                    onDropFolder(id);
                  }
                  setDraggingId(null);
                  setOverTarget(null);
                }}
                onMouseEnter={e => { if (!isDraggingRef.current) { setHoveredId(id); setHoveredRect((e.currentTarget as HTMLElement).getBoundingClientRect()); } }}
                onMouseLeave={onLeave}
              >
                <button
                  onClick={() => { if (!isDraggingRef.current) navCtlRef.current.glideTo(id); }}
                  data-testid={`nav-${id}`}
                  className={`${btnBase} relative ${
                    isActive
                      ? "text-primary-foreground"
                      : isItemDragging
                        ? "bg-white/15 text-foreground ring-1 ring-white/25 backdrop-blur-2xl shadow-[0_18px_50px_rgba(0,0,0,0.6)] cursor-grabbing"
                        : "text-muted-foreground opacity-50 hover:opacity-100 hover:bg-white/[0.07] hover:text-foreground cursor-grab"
                  }`}
                >
                  {/* one shared pill GLIDES between modules (matching the card slide) instead of the bg jumping */}
                  {isActive && !isItemDragging && (
                    <motion.div layoutId="navPill" className="absolute inset-0 rounded-xl bg-primary shadow-md shadow-primary/40"
                      transition={{ type: "spring", stiffness: 440, damping: 36 }} />
                  )}
                  <span className="relative z-10 flex items-center justify-center"><JiggleIcon Icon={Icon} /></span>
                </button>
              </Reorder.Item>
            );
          })}
        </Reorder.Group>

        {/* Divider */}
        <div className={isVertical ? "h-px w-5 bg-white/10 my-0.5 flex-shrink-0" : "w-px h-5 bg-white/10 mx-0.5 flex-shrink-0"} />

        {/* Module manager toggle */}
        <div className="flex-shrink-0" onMouseEnter={e => onHover("__manager", e)} onMouseLeave={onLeave}>
          <button
            onClick={() => { const willOpen = !managerOpen; setManagerOpen(willOpen); if (willOpen) { onCloseSettings(); setOpenFolderId(null); } }}
            aria-label="Manage modules"
            className={`${utilBtn} ${managerOpen ? "bg-white/[0.1] text-foreground" : "text-muted-foreground opacity-50 hover:opacity-100 hover:bg-white/[0.07] hover:text-foreground"}`}
          >
            <JiggleIcon Icon={LayoutGrid} />
          </button>
        </div>

        {/* Settings gear */}
        <div className="flex-shrink-0" onMouseEnter={e => onHover("__settings", e)} onMouseLeave={onLeave}>
          <button
            onClick={() => { onOpenSettings(); setManagerOpen(false); setOpenFolderId(null); }}
            aria-label="Settings"
            className={`${utilBtn} ${settingsOpen ? "bg-white/[0.1] text-foreground" : "text-muted-foreground opacity-50 hover:opacity-100 hover:bg-white/[0.07] hover:text-foreground"}`}
          >
            <JiggleIcon Icon={Settings} />
          </button>
        </div>
      </motion.div>

      {/* Hover tooltip */}
      <AnimatePresence>
        {hoveredId && hoveredRect && tooltipLabel && (
          <NavTooltip key={hoveredId} text={tooltipLabel} rect={hoveredRect} navPosition={navPosition} />
        )}
      </AnimatePresence>

      {/* Folder popup — portalled to body. AnimatePresence must live INSIDE the
          portal: it can't track a portal element as its own child. */}
      {createPortal(
        <AnimatePresence>
          {openFolderId && folderAnchor && (() => {
            const folder = folders.find(f => f.id === openFolderId);
            if (!folder) return null;
            return (
              <FolderPopup
                key={openFolderId}
                folder={folder}
                anchorRect={folderAnchor}
                navPosition={navPosition}
                activeId={activeId}
                onSelectModule={id => { navCtlRef.current.glideTo(id); setOpenFolderId(null); }}
                onRename={name => onRenameFolder(openFolderId, name)}
                onRemoveModule={id => onRemoveFromFolder(openFolderId, id)}
              />
            );
          })()}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}

// ─── App Shell ────────────────────────────────────────────────────────────────

const queryClient = new QueryClient();

// ── Z + Body — ONE persistent floating card (normal mode) ────────────────────
// Outside developer mode the intro and the Body module share a single card:
// the intro plays inside it and, on completion, the content FADES to the Body
// module in place — no card swap, no slide. Developer mode keeps them as two
// separate sliding cards (easier to build further transitions against).
// The phase lives at module level so it survives the card parking/unparking;
// only a full reload replays the intro.
let Z_PHASE: "intro" | "body" = "intro";
const Z_PHASE_EVT = "petra-zbody-phase";
function setZPhase(p: "intro" | "body") {
  Z_PHASE = p;
  window.dispatchEvent(new CustomEvent(Z_PHASE_EVT, { detail: p }));
}
function onZPhaseChange(fn: (p: "intro" | "body") => void) {
  const h = (e: Event) => fn((e as CustomEvent<"intro" | "body">).detail);
  window.addEventListener(Z_PHASE_EVT, h);
  return () => window.removeEventListener(Z_PHASE_EVT, h);
}

function ZBodyCard() {
  const [phase, setPhase] = useState<"intro" | "body">(Z_PHASE);
  useEffect(() => {
    const done = () => { setZPhase("body"); setPhase("body"); };
    window.addEventListener("petra-intro-complete", done);
    return () => window.removeEventListener("petra-intro-complete", done);
  }, []);
  return (
    <div className="relative flex-1 min-h-0">
      <AnimatePresence>
        {phase === "intro" ? (
          <motion.div key="intro" className="absolute inset-0 flex flex-col"
            exit={{ opacity: 0 }} transition={{ duration: 0.7, ease: "easeInOut" }}>
            <ModuleIntro />
          </motion.div>
        ) : (
          <motion.div key="body" className="absolute inset-0 flex flex-col"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ duration: 0.7, ease: "easeInOut", delay: 0.15 }}>
            <BlenderBody />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AppInner() {
  const [activeId,       setActiveId]       = useState<ModuleId>(() => (getDevMode() && !getNormalVisuals() ? "intro" : "body"));
  const activeIdRef = useRef(activeId); activeIdRef.current = activeId;
  // Developer mode — dev TOOLS (markup capsule, intro scrubber)
  const [devMode, setDevModeState] = useState(getDevMode);
  useEffect(() => onDevModeChange(setDevModeState), []);
  // Normal visuals — a dev sub-setting: run the NORMAL-MODE presentation
  // (combined Z+Body card, normal nav) while the dev tools stay open
  const [normalVisuals, setNormalVisualsState] = useState(getNormalVisuals);
  useEffect(() => onNormalVisualsChange(setNormalVisualsState), []);
  // Navigation Response Steepness — the nav reads this live (dev slider tunes it)
  const [navSteep, setNavSteepState] = useState(getNavSteep);
  useEffect(() => onNavSteepChange(setNavSteepState), []);
  // the STRUCTURAL dev flag: separate intro/body cards only when dev mode is
  // on AND normal visuals is off — dev tools key off `devMode` alone
  const devCards = devMode && !normalVisuals;
  // dropping to normal visuals while parked on the intro card folds it into
  // the combined Z+Body card
  useEffect(() => {
    if (!devCards && activeIdRef.current === "intro") setActiveId("body");
  }, [devCards]);
  // which act the combined card is in — the toolbar + nav wear the intro's
  // identity while it plays
  const [zPhase, setZPhaseState] = useState<"intro" | "body">(Z_PHASE);
  useEffect(() => onZPhaseChange(setZPhaseState), []);
  const [navPosition,    setNavPosition]    = useState<NavPosition>(() => loadLS("petra-nav-position", "bottom"));
  const [cardExpanded,   setCardExpanded]   = useState<boolean>(() => loadLS("petra-card-expanded", false));
  useEffect(() => {
    localStorage.setItem("petra-card-expanded", JSON.stringify(cardExpanded));
    window.dispatchEvent(new CustomEvent("petra-card-expanded", { detail: cardExpanded }));
  }, [cardExpanded]);
  const [orderedIds,     setOrderedIds]     = useState<string[]>(() => {
    const saved = loadLS<string[] | null>("petra-ordered-ids", null);
    const all = MODULES.map(m => m.id);
    if (Array.isArray(saved) && saved.length > 0) {
      // keep the saved order, but surface any new modules (e.g. Intro) up front
      const missing = all.filter(id => !saved.includes(id));
      return [...missing, ...saved];
    }
    return all;
  });
  const [hiddenIds,      setHiddenIds]      = useState<ModuleId[]>(() => {
    // The 5 world-knowledge modules now live inside the "world" module — hide the
    // standalone entries. Merge into any saved set so it applies for everyone;
    // they can be re-shown via the Module Manager.
    const saved  = loadLS<ModuleId[]>("petra-hidden-ids", []);
    const merged = Array.from(new Set([...saved, "geography", "news", "politics", "transcription", "worldhistory"])) as ModuleId[];
    localStorage.setItem("petra-hidden-ids", JSON.stringify(merged));
    return merged;
  });
  const [settingsOpen,   setSettingsOpen]   = useState(false);
  const [settingsPinned, setSettingsPinned] = useState(() => loadLS("petra-settings-pinned", false));
  const [settingsPos,    setSettingsPos]    = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [titleOpen, setTitleOpen] = useState(false);

  // Keep refs in sync for use inside closures
  const settingsPinnedRef = useRef(settingsPinned);
  settingsPinnedRef.current = settingsPinned;

  const settingsPosRef = useRef(settingsPos);
  settingsPosRef.current = settingsPos;

  const navPositionRef = useRef(navPosition);
  navPositionRef.current = navPosition;

  // while the combined Z+Body card (normal visuals) is still playing the
  // intro, the toolbar wears the intro's identity — one card, two acts
  const active = !devCards && activeId === "body" && zPhase === "intro"
    ? MODULES.find((m) => m.id === "intro")!
    : MODULES.find((m) => m.id === activeId)!;

  // Persist nav position
  const handleSetNavPosition = (p: NavPosition) => {
    setNavPosition(p);
    localStorage.setItem("petra-nav-position", JSON.stringify(p));
  };

  // Persist reordered IDs (modules + folder IDs in drag order)
  const handleReorder = useCallback((ids: string[]) => {
    setOrderedIds(ids);
    localStorage.setItem("petra-ordered-ids", JSON.stringify(ids));
  }, []);

  // Toggle a module's hidden/shown state
  const handleToggleHidden = useCallback((id: ModuleId) => {
    setHiddenIds(prev => {
      const isHidden = prev.includes(id);
      const nextHidden = isHidden ? prev.filter(h => h !== id) : [...prev, id];
      localStorage.setItem("petra-hidden-ids", JSON.stringify(nextHidden));
      setOrderedIds(cur => {
        if (isHidden) {
          // Showing: append if missing
          const n = cur.includes(id) ? cur : [...cur, id];
          localStorage.setItem("petra-ordered-ids", JSON.stringify(n));
          return n;
        } else {
          // Hiding: remove from visible order
          const n = cur.filter(oid => oid !== id);
          localStorage.setItem("petra-ordered-ids", JSON.stringify(n));
          return n;
        }
      });
      return nextHidden;
    });
  }, []);

  // ── Folder state ─────────────────────────────────────────────────────────────
  const [folders, setFolders] = useState<FolderDef[]>(() => loadLS("petra-folders", []));
  const foldersRef = useRef<FolderDef[]>(folders);
  foldersRef.current = folders;

  // Bin drop: hide module from nav (it re-appears in module manager as available)
  const handleDropBin = useCallback((id: ModuleId) => {
    handleToggleHidden(id);
  }, [handleToggleHidden]);

  // Folder drop: add module to last folder (or create one), remove from standalone nav
  const handleDropFolder = useCallback((id: ModuleId) => {
    const prevFolders = foldersRef.current;
    let folderId: string;
    let updatedFolders: FolderDef[];

    if (prevFolders.length === 0) {
      folderId = `folder-${Date.now()}`;
      updatedFolders = [{ id: folderId, name: "", moduleIds: [id] }];
    } else {
      const last = prevFolders[prevFolders.length - 1];
      folderId = last.id;
      if (last.moduleIds.includes(id)) {
        updatedFolders = prevFolders;
      } else {
        updatedFolders = [...prevFolders.slice(0, -1), { ...last, moduleIds: [...last.moduleIds, id] }];
      }
    }

    setFolders(updatedFolders);
    localStorage.setItem("petra-folders", JSON.stringify(updatedFolders));

    setOrderedIds(cur => {
      const idx = cur.indexOf(id);
      const without = cur.filter(oid => oid !== id);
      if (without.includes(folderId)) {
        localStorage.setItem("petra-ordered-ids", JSON.stringify(without));
        return without;
      }
      const inserted = idx >= 0
        ? [...without.slice(0, idx), folderId, ...without.slice(idx)]
        : [...without, folderId];
      localStorage.setItem("petra-ordered-ids", JSON.stringify(inserted));
      return inserted;
    });
  }, []);

  const handleRenameFolder = useCallback((folderId: string, name: string) => {
    setFolders(prev => {
      const updated = prev.map(f => f.id === folderId ? { ...f, name } : f);
      localStorage.setItem("petra-folders", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const handleRemoveFromFolder = useCallback((folderId: string, modId: ModuleId) => {
    const folder = foldersRef.current.find(f => f.id === folderId);
    if (!folder) return;
    const newModuleIds = folder.moduleIds.filter(m => m !== modId);
    const folderEmpty  = newModuleIds.length === 0;
    const newFolders   = folderEmpty
      ? foldersRef.current.filter(f => f.id !== folderId)
      : foldersRef.current.map(f => f.id === folderId ? { ...f, moduleIds: newModuleIds } : f);
    setFolders(newFolders);
    localStorage.setItem("petra-folders", JSON.stringify(newFolders));

    setOrderedIds(cur => {
      const folderIdx = cur.indexOf(folderId);
      let result = folderEmpty ? cur.filter(id => id !== folderId) : [...cur];
      if (!result.includes(modId)) {
        const ins = (folderEmpty ? folderIdx : folderIdx + 1);
        result.splice(Math.max(0, ins), 0, modId);
      }
      localStorage.setItem("petra-ordered-ids", JSON.stringify(result));
      return result;
    });

    setHiddenIds(prev => {
      if (!prev.includes(modId)) return prev;
      const next = prev.filter(h => h !== modId);
      localStorage.setItem("petra-hidden-ids", JSON.stringify(next));
      return next;
    });
  }, []);

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem(SKILLS_STORAGE_KEY) ?? "{}") as Record<string, number>;
    if (!stored["maths"]) { stored["maths"] = Date.now(); localStorage.setItem(SKILLS_STORAGE_KEY, JSON.stringify(stored)); }
  }, []);

  // ── Title explainer — the title capsule expands with the module description
  const toggleTitle = useCallback(() => setTitleOpen(o => !o), []);
  useEffect(() => { setTitleOpen(false); }, [activeId]);   // collapse on module switch

  // Open settings: compute position from nav direction, or restore pinned position
  const openSettings = useCallback(() => {
    const pinnedPos = settingsPinnedRef.current
      ? loadLS<{ x: number; y: number } | null>("petra-settings-pos", null)
      : null;
    setSettingsPos(pinnedPos ?? computeDefaultSettingsPos(navPositionRef.current));
    setSettingsOpen(true);
  }, []);

  // Toggle settings: open if closed, close if open
  const toggleSettings = useCallback(() => {
    setSettingsOpen((prev) => {
      if (prev) return false;
      const pinnedPos = settingsPinnedRef.current
        ? loadLS<{ x: number; y: number } | null>("petra-settings-pos", null)
        : null;
      setSettingsPos(pinnedPos ?? computeDefaultSettingsPos(navPositionRef.current));
      return true;
    });
  }, []);

  // When navPosition changes while settings open + not pinned, reposition
  useEffect(() => {
    if (settingsOpen && !settingsPinned) {
      setSettingsPos(computeDefaultSettingsPos(navPosition));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navPosition]);

  // Let modules request settings open
  useEffect(() => {
    return onRequestOpenSettings(openSettings);
  }, [openSettings]);

  // ── Drag logic ──────────────────────────────────────────────────────────────
  const dragState = useRef({ mouseX: 0, mouseY: 0, posX: 0, posY: 0 });

  const handleSettingsHeaderPointerDown = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragState.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      posX:   settingsPosRef.current.x,
      posY:   settingsPosRef.current.y,
    };

    const onMove = (ev: PointerEvent) => {
      const nx = Math.max(0, Math.min(window.innerWidth  - SETTINGS_W - 4, dragState.current.posX + ev.clientX - dragState.current.mouseX));
      const ny = Math.max(0, Math.min(window.innerHeight - 80,              dragState.current.posY + ev.clientY - dragState.current.mouseY));
      setSettingsPos({ x: nx, y: ny });
    };

    const onUp = (ev: PointerEvent) => {
      const nx = Math.max(0, Math.min(window.innerWidth  - SETTINGS_W - 4, dragState.current.posX + ev.clientX - dragState.current.mouseX));
      const ny = Math.max(0, Math.min(window.innerHeight - 80,              dragState.current.posY + ev.clientY - dragState.current.mouseY));
      const finalPos = { x: nx, y: ny };
      setSettingsPos(finalPos);
      if (settingsPinnedRef.current) {
        localStorage.setItem("petra-settings-pos", JSON.stringify(finalPos));
      }
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup",   onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup",   onUp);
  }, []);

  // ── Carousel — modules sit side by side; switching slides the cards ─────────
  // The sequence mirrors the nav wheel exactly: orderedIds → visible modules.
  // Under normal visuals the intro has NO carousel presence — it lives inside
  // the combined Z+Body card, so there is never a slide between the two.
  const modSeq = useMemo(
    () => orderedIds.filter((id): id is ModuleId =>
      MODULES.some(m => m.id === id) && !hiddenIds.includes(id as ModuleId) &&
      (devCards || id !== "intro")),
    [orderedIds, hiddenIds, devCards]
  );
  const seqIdx = modSeq.indexOf(activeId);
  const prevId = seqIdx > 0 ? modSeq[seqIdx - 1] : null;
  const nextId = seqIdx !== -1 && seqIdx < modSeq.length - 1 ? modSeq[seqIdx + 1] : null;

  // Direction + span of the last module switch. Jumping to a NON-adjacent
  // module replaces the whole prev/active/next trio, so entering and exiting
  // cards must all slide along the travel direction (one continuous row-slide)
  // — without this the new centre card pops in with no motion while the old
  // cards scatter. AnimatePresence's `custom` hands exiting cards the FRESH
  // direction (their own props are a render stale by the time they leave).
  const lastSeqIdx = useRef(seqIdx);
  // intro → body handoff CROSSFADES in place (they read as one module); the
  // flag lives for exactly the render that swaps the cards
  const fadeNav = useRef(false);
  useEffect(() => { lastSeqIdx.current = seqIdx; fadeNav.current = false; }, [seqIdx]);
  useEffect(() => {
    const done = () => {
      if (activeIdRef.current === "intro") {
        // developer mode — two separate cards crossfade at the handoff
        fadeNav.current = true;
        setActiveId("body");
      } else if (activeIdRef.current === "body") {
        // combined card — the body just faded in inside the SAME card; wake
        // it so the side capsules slide out from underneath
        setEngaged(true);
      }
    };
    window.addEventListener("petra-intro-complete", done);
    return () => window.removeEventListener("petra-intro-complete", done);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Row geometry — identical for all three cards, so compute it ONCE per render
  // (getComputedStyle forces a style recalc; per-card calls tripled that cost
  // during rapid module switching). REM-aware: the card's max-w-5xl/7xl are
  // 64/80rem and the root font-size is not always 16px.
  const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

  // Stage width drives the row geometry (each card's parked position is computed
  // in px so the whole row slides as one physical unit).
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageW, setStageW] = useState(0);
  useEffect(() => {
    const el = stageRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setStageW(el.clientWidth));
    ro.observe(el);
    setStageW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // A freshly slid-in card is a PREVIEW — click it to make it active & usable.
  // Activation flares a faint purple aura behind the card, which slowly dims to a
  // very subtle glow and stays until the next module switch (which resets to preview).
  const [engaged, setEngaged] = useState(false);
  useEffect(() => setEngaged(false), [activeId]);

  // Continuous-track carousel: `fromIdx` is the slot the strip is sliding FROM.
  // It lags `seqIdx` until the slide settles (onAnimationComplete), so the slots
  // between source and destination render — as cheap shells — and the strip stays
  // visually continuous across a large jump instead of teleporting/fading.
  const [fromIdx, setFromIdx] = useState(seqIdx);

  // ── Track position as a MOTION VALUE — the smooth momentum coast ──
  // A wheel flick drives trackX fractionally every frame (a continuous glide);
  // clicks / single notches spring it to an integer slot. Decoupling the visual
  // from the discrete activeId is what makes it read as one smooth coast rather
  // than a spring chasing per-module steps.
  const trackX = useMotionValue(0);                 // px; target = -pos * S
  const SRef   = useRef(0);                          // live slot pitch, written by the render IIFE
  const seqIdxRef = useRef(seqIdx);
  useEffect(() => { seqIdxRef.current = seqIdx; }, [seqIdx]);
  const momActiveRef = useRef(false);               // true while a flick rAF owns trackX
  const trackXCtl = useRef<{ set: (px: number) => void; springTo: (i: number) => void }>({ set: () => {}, springTo: () => {} });
  useEffect(() => {
    trackXCtl.current = {
      set: (px) => trackX.set(px),                                   // synchronous — the coast
      springTo: (i) => { animateMV(trackX, -i * SRef.current, TRACK_SPRING); },
    };
  }, [trackX]);
  // click / programmatic jump → spring the track to the new slot (a live flick owns it otherwise)
  useEffect(() => {
    // A live glide OWNS trackX (skip the spring so they don't fight). During a glide keep
    // `fromIdx` locked to `seqIdx` (0ms) so the render window stays a clean 3-card neighbourhood
    // that follows the track — no stale spanning shells / split layout. A click-jump keeps the
    // ~520ms lag so the strip slides continuously through the intermediate slots.
    if (!momActiveRef.current) trackXCtl.current.springTo(seqIdx);
    const id = window.setTimeout(() => setFromIdx(seqIdx), momActiveRef.current ? 0 : 520);
    return () => window.clearTimeout(id);
  }, [seqIdx]);
  // resize / expand → re-point x instantly (the old declarative animate did this for free)
  useEffect(() => {
    if (!momActiveRef.current) trackX.set(-seqIdxRef.current * SRef.current);
  }, [stageW, cardExpanded, trackX]);

  // While the strip is actively SLIDING (esp. a long scroll sweeping through many
  // modules), heavy modules render as cheap shells instead of mounting — a scroll
  // that passes over the ~4.7k-node Stack grid or the Body's WebGL scene no longer
  // pays their mount cost mid-scroll (the source of the hitch). `settled` flips
  // true a beat after the last switch, so they mount only once you actually land.
  // `settledIdx` LAGS `seqIdx`: it only catches up 130ms after the last switch.
  // Comparing the two DURING render (not via a post-commit effect) means the very
  // first frame after a switch already reads "not settled" — so a heavy module is
  // never mounted for the one render before an effect could defer it.
  const [settledIdx, setSettledIdx] = useState(seqIdx);
  const settleTimer = useRef(0);
  useEffect(() => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => setSettledIdx(seqIdx), 130);
    return () => window.clearTimeout(settleTimer.current);
  }, [seqIdx]);

  // navCtl: the wheel-momentum controller (owned by NavCapsule) — clicks glide through it too
  const navCtlRef = useRef<{ glideTo: (id: ModuleId) => void; stop: () => void }>({ glideTo: () => {}, stop: () => {} });
  // commitActive = the RAW commit (state + bookkeeping) the momentum loop calls as it passes each
  // module; pickModule = a CLICK → glide to it through the same controller (nav + card together).
  const pickModule = (id: ModuleId) => navCtlRef.current.glideTo(id);
  // logVisit = bookkeeping only, fired when the glide LANDS (not for every module it passes over,
  // which would re-inflate the activity log / skills tracking during a multi-module glide).
  const logVisit = (id: ModuleId) => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 0));
    idle(() => {
      const noTrack = new Set<ModuleId>(["skills", "history", "spider"]);
      if (!noTrack.has(id)) {
        const stored = JSON.parse(localStorage.getItem(SKILLS_STORAGE_KEY) ?? "{}") as Record<string, number>;
        stored[id] = Date.now();
        localStorage.setItem(SKILLS_STORAGE_KEY, JSON.stringify(stored));
      }
      logActivity({ type: "visit", moduleId: id, label: `Opened ${MODULES.find((m) => m.id === id)?.label ?? id}` });
    });
  };

  // Settings close-on-outside-click is handled inside NavCapsule now (the panel
  // is anchored to the nav), so no page-level handler is needed here.
  const mainRef = useRef<HTMLDivElement>(null);

  // Content padding driven by nav position
  const mainStyle: React.CSSProperties = {
    paddingBottom: navPosition === "bottom" ? "80px" : "16px",
    paddingTop:    navPosition === "top"    ? "128px" : "64px",
    paddingLeft:   navPosition === "left"   ? "80px" : "0",
    paddingRight:  navPosition === "right"  ? "80px" : "0",
  };

  return (
    <HintContext.Provider value={false}>
    <div ref={mainRef} className="h-[100dvh] bg-background overflow-clip relative">
      {/* overflow-CLIP (not hidden): clips the carousel WITHOUT making a scroll container, so
          focus-into-view / stray wheel can never scroll the stage horizontally off-centre. */}
      <main className="absolute inset-0 overflow-clip" style={mainStyle}>
        <div ref={stageRef} className="relative h-full overflow-clip">
          {active.bare ? (
            <div className="w-full h-full"><active.Component /></div>
          ) : (
            /* ── Continuous card TRACK ──────────────────────────────────────────
               Every visible module is a fixed slot in ONE horizontal strip.
               Switching animates the strip's translateX (a single GPU-composited
               transform) to centre the active slot, so cards can never cross,
               overlap or fade — the whole strip slides as one rigid unit at any
               jump distance. Reversing mid-slide just re-targets the spring, which
               redirects from its current position + velocity (scroll direction
               wins). Only active±1 (and the slot being left) mount real module
               content; slots merely sliding PAST are cheap shells, so the DOM stays
               light and performance is flat as modules grow. */
            (() => {
              if (stageW <= 0 || seqIdx < 0) return null;
              const pad    = stageW >= 40 * remPx ? 1.5 * remPx : 0.75 * remPx;   // px-3 / sm:px-6
              const peekPx = peekFor(stageW);
              // width capped so the slot pitch always leaves a >= CARD_GAP gap → no overlap at any width
              const cardW  = Math.min(stageW - pad * 2, (cardExpanded ? 80 : 64) * remPx, stageW - 2 * peekPx - 2 * CARD_GAP);
              const S      = stageW / 2 + cardW / 2 - peekPx;                      // slot pitch (centre→centre)
              SRef.current = S;                                                    // live pitch for the momentum rAF
              const fEff = Math.max(seqIdx - 4, Math.min(seqIdx + 4, fromIdx));   // bound the slide-through span → never a huge/split window
              const lo = Math.max(0, Math.min(fEff, seqIdx) - 1);
              const hi = Math.min(modSeq.length - 1, Math.max(fEff, seqIdx) + 1);
              const idxs: number[] = [];
              for (let i = lo; i <= hi; i++) idxs.push(i);
              return (
                <motion.div
                  className="absolute inset-0"
                  style={{ x: trackX, willChange: "transform" }}
                >
                  {idxs.map(i => {
                    const id = modSeq[i];
                    const m = MODULES.find(x => x.id === id)!;
                    const role = i - seqIdx;              // 0 = active, ±1 = neighbour slivers
                    const isActiveCard = role === 0;
                    const inWindow = Math.abs(role) <= 1 || i === fromIdx;   // active±1 + the slot we're leaving
                    const heavy = id === "history" || id === "sheet" || id === "body" || id === "world";   // DOM / WebGL-heavy → shell while sliding
                    const full = inWindow && (!heavy || settledIdx === seqIdx);
                    return (
                      <div key={id}
                        className="absolute inset-y-0 left-0 right-0 flex items-center justify-center px-3 sm:px-6 py-14"
                        style={{ transform: `translateX(${i * S}px)`, zIndex: isActiveCard ? 10 : 0 }}>
                        {/* fixed 16:10 card; engaging eases the neighbours out from
                            under it and fades them (CSS transition, GPU-composited) */}
                        <div
                          className={`relative w-full ${cardExpanded ? "max-w-7xl" : "max-w-5xl"} aspect-[16/10] max-h-full ${isActiveCard ? "" : "pointer-events-none"}`}
                          style={{
                            maxWidth: cardW,   // matches the slot-pitch geometry so neighbours never overlap
                            opacity: engaged && !isActiveCard ? 0 : 1,
                            // active card sits slightly smaller as a PREVIEW and EXPANDS to
                            // full size when clicked (engaged); neighbours ease out from
                            // under it. All GPU-composited via the CSS transition.
                            transform: isActiveCard
                              ? `scale(${engaged ? 1 : 0.94})`
                              : engaged ? `translateX(${Math.sign(role || 1) * (peekPx + 90)}px)` : "none",
                            transition: "opacity 0.45s ease, transform 0.5s cubic-bezier(0.22,1,0.36,1)",
                          }}>
                          {/* purple aura — a diffuse RIM glow behind the active card */}
                          {isActiveCard && (
                            <motion.div
                              className="pointer-events-none absolute inset-0 -z-10 rounded-3xl"
                              initial={false}
                              animate={engaged ? { opacity: [0, 1, 0.4] } : { opacity: 0 }}
                              transition={engaged ? { duration: 3.2, times: [0, 0.14, 1], ease: "easeOut" } : { duration: 0.3 }}
                              style={{ boxShadow: "0 0 26px 2px hsl(262 80% 64% / 0.55), 0 0 90px 18px hsl(262 78% 60% / 0.3), 0 0 200px 46px hsl(262 75% 58% / 0.16)" }}
                            />
                          )}
                          {!full
                            ? <CardShell Icon={m.Icon} label={m.label} />
                            : m.bare
                            ? <div className="absolute inset-0 rounded-3xl bg-background/80 backdrop-blur-2xl border border-white/[0.08] shadow-[0_24px_80px_rgba(0,0,0,0.6)]" />
                            : <CardEngagedProvider value={isActiveCard && engaged}>
                                <CardCenteredProvider value={isActiveCard}>
                                  <CardSlotsRoot fill={m.fill} expanded={cardExpanded}>
                                    {!devCards && m.id === "body"
                                      ? <ZBodyCard />
                                      : m.fill
                                      ? <m.Component />
                                      : <CenterScroll><m.Component /></CenterScroll>}
                                  </CardSlotsRoot>
                                </CardCenteredProvider>
                              </CardEngagedProvider>}
                          {isActiveCard ? (
                            /* preview mode — the active card is inert until clicked */
                            !engaged && (
                              <button
                                aria-label={`Activate ${m.label}`}
                                onClick={() => setEngaged(true)}
                                className="pointer-events-auto absolute inset-0 z-40 rounded-3xl cursor-pointer bg-transparent"
                              />
                            )
                          ) : (
                            /* neighbour sliver — click to slide to it; badge rides its inner edge */
                            <button
                              aria-label={`Go to ${m.label}`}
                              title={m.label}
                              onClick={() => pickModule(id)}
                              className="group pointer-events-auto absolute inset-0 z-40 rounded-3xl cursor-pointer bg-transparent"
                            >
                              <span
                                className={`absolute top-1/2 -translate-y-1/2 ${role < 0 ? "right-0 translate-x-1/2" : "left-0 -translate-x-1/2"} flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-background/90 shadow-[0_8px_28px_rgba(0,0,0,0.55)] backdrop-blur-xl transition-opacity duration-300 ${engaged ? "opacity-0" : "opacity-80 group-hover:opacity-100"}`}
                              >
                                <m.Icon className="h-5 w-5 text-white/75" />
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </motion.div>
              );
            })()
          )}
        </div>
      </main>

      <TopToolbar
        moduleLabel={active.label}
        description={active.description}
        open={titleOpen}
        onToggle={toggleTitle}
      />

      {/* the time — a floating capsule at the top-left, always in view */}
      <TimeCapsule />

      {/* the pointer is a purple dot (fine-pointer devices) */}
      <CursorDot />

      {/* dev-mode markup layer — floating capsule beside the nav: pen + rubber */}
      {devMode && <DevMarkup />}
      {devMode && <ProjectNotes />}

      <NavCapsule
        activeId={activeId}
        setActiveId={setActiveId}
        onLand={logVisit}
        navSteep={navSteep}
        orderedIds={orderedIds}
        onReorder={handleReorder}
        hiddenIds={hiddenIds}
        onToggleHidden={handleToggleHidden}
        onOpenSettings={toggleSettings}
        settingsOpen={settingsOpen}
        onCloseSettings={() => setSettingsOpen(false)}
        navPosition={navPosition}
        setNavPosition={handleSetNavPosition}
        cardExpanded={cardExpanded}
        setCardExpanded={setCardExpanded}
        folders={folders}
        onDropBin={handleDropBin}
        onDropFolder={handleDropFolder}
        onRenameFolder={handleRenameFolder}
        onRemoveFromFolder={handleRemoveFromFolder}
        devMode={devCards}
        introPlaying={!devCards && activeId === "body" && zPhase === "intro"}
        trackXCtl={trackXCtl}
        SRef={SRef}
        momActiveRef={momActiveRef}
        navCtlRef={navCtlRef}
      />
    </div>
    </HintContext.Provider>
  );
}

export default function App() {
  return (
    <RSVPProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AppInner />
        </TooltipProvider>
      </QueryClientProvider>
    </RSVPProvider>
  );
}
