// @dxjs/ui/gantt — a project timeline that reads like Odoo / MS Project: a task
// column on the left (label + dates + %), a two-level time scale on top (month
// bands over day ticks), percentage-positioned bars with an inner progress fill,
// and a vertical "today" marker. Every geometry value is an SVG ATTRIBUTE or a
// CSS custom property set via a `ref` effect — never an inline `style=` — so the
// chart is CSP-safe. Pure `barGeom` exported so the math is testable.

import { html, list, type TemplateResult } from "@dxjs/dom";
import { read, cx, type Maybe, type Tone } from "./base.ts";
import { uiLabel, type UiLabelOverrides } from "./labels.ts";

const DAY_MS = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Parse an ISO "YYYY-MM-DD" into a whole-day number (UTC midnight / 86400000). */
const toDay = (iso: string): number => {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / DAY_MS);
};

/** Format a (possibly fractional) day-number as "MMM D" (UTC). */
const fmtDay = (day: number): string => {
  const dt = new Date(Math.round(day) * DAY_MS);
  return `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
};

/** Bar geometry as PERCENTAGES (0..100) of a day-range. Pure + testable. */
export function barGeom(
  rangeStart: string,
  rangeEnd: string,
  taskStart: string,
  taskEnd: string,
): { x: number; width: number } {
  const rs = toDay(rangeStart);
  const span = toDay(rangeEnd) - rs || 1;
  const ts = toDay(taskStart);
  const te = toDay(taskEnd);
  const x = ((ts - rs) / span) * 100;
  const width = ((te - ts) / span) * 100;
  return { x: Math.max(0, x), width: Math.max(0, width) };
}

/** Position of an ISO date as a percentage of the range, or null if outside it. */
function dayPct(rStart: string, rEnd: string, iso: string): number | null {
  const rs = toDay(rStart);
  const span = toDay(rEnd) - rs || 1;
  const p = ((toDay(iso) - rs) / span) * 100;
  return p < 0 || p > 100 ? null : p;
}

export interface GanttTask {
  id: string;
  label: string;
  start: string;
  end: string;
  tone?: Tone;
  /** 0..100 completion; draws a second, inner rect and a "%" in the name column. */
  progress?: number;
  /** Optional assignee shown in the task column. */
  assignee?: string;
}

export interface GanttOptions {
  tasks: Maybe<GanttTask[]>;
  /** Overall range start/end (ISO). Default = min start / max end of tasks. */
  start?: string;
  end?: string;
  /** ISO date for the "today" marker. Drawn only if inside the range. */
  today?: string;
  ariaLabel?: string;
  /** Override this component's strings (wins over `setUiLabels`). */
  labels?: UiLabelOverrides;
}

const H = 16;

/** The resolved [startISO, endISO] range for the current task set. */
function rangeOf(tasks: GanttTask[], start?: string, end?: string): [string, string] {
  if (start && end) return [start, end];
  if (tasks.length === 0) return [start ?? "1970-01-01", end ?? "1970-01-02"];
  let lo = tasks[0]!.start;
  let hi = tasks[0]!.end;
  for (const t of tasks) {
    if (toDay(t.start) < toDay(lo)) lo = t.start;
    if (toDay(t.end) > toDay(hi)) hi = t.end;
  }
  return [start ?? lo, end ?? hi];
}

/** Evenly spaced axis ticks (positions in %, labels "MMM D"). */
function ticksOf(rStart: string, rEnd: string): Array<{ pos: number; label: string }> {
  const rs = toDay(rStart);
  const span = toDay(rEnd) - rs || 1;
  const n = Math.min(span, 10);
  const out: Array<{ pos: number; label: string }> = [];
  for (let i = 0; i <= n; i++) {
    out.push({ pos: (i / n) * 100, label: fmtDay(rs + (span * i) / n) });
  }
  return out;
}

/** Month bands over the range: {label "MMM 'YY", x%, w%} — the top scale row. */
function monthBandsOf(rStart: string, rEnd: string): Array<{ label: string; x: number; w: number }> {
  const rs = toDay(rStart);
  const re = toDay(rEnd);
  const span = re - rs || 1;
  const bands: Array<{ label: string; x: number; w: number }> = [];
  const d0 = new Date(rs * DAY_MS);
  let y = d0.getUTCFullYear();
  let m = d0.getUTCMonth();
  for (let guard = 0; guard < 240; guard++) {
    const monthStart = Math.round(Date.UTC(y, m, 1) / DAY_MS);
    const nextMonth = Math.round(Date.UTC(y, m + 1, 1) / DAY_MS);
    const segStart = Math.max(monthStart, rs);
    const segEnd = Math.min(nextMonth, re);
    if (segStart < segEnd) {
      bands.push({
        label: `${MONTHS[m]} '${String(y).slice(2)}`,
        x: ((segStart - rs) / span) * 100,
        w: ((segEnd - segStart) / span) * 100,
      });
    }
    if (nextMonth >= re) break;
    m++;
    if (m > 11) { m = 0; y++; }
  }
  return bands;
}

/** A project Gantt timeline. Bars are percentage-positioned SVG rects; the task
 *  column carries the label, date span and %; a month scale sits over day ticks;
 *  a `today` date draws a vertical marker. */
export function gantt(o: GanttOptions): TemplateResult {
  const range = (): [string, string] => rangeOf(read(o.tasks), o.start, o.end);
  const todayPct = (): number | null => (o.today ? dayPct(...range(), o.today) : null);

  const bar = (t: GanttTask): TemplateResult => {
    const [rs, re] = range();
    const g = barGeom(rs, re, t.start, t.end);
    const prog = t.progress != null ? Math.max(0, Math.min(100, t.progress)) : null;
    const tp = todayPct();
    const sub = `${fmtDay(toDay(t.start))} – ${fmtDay(toDay(t.end))}${prog != null ? ` · ${prog}%` : ""}`;
    return html`<div class="dx-gantt-row" role="row">
      <div class="dx-gantt-name" role="rowheader" title=${t.label}>
        <span class="dx-gantt-name-main">${t.label}</span>
        <span class="dx-gantt-name-sub">${t.assignee ? html`<span class="dx-gantt-who">${t.assignee}</span>` : ""}${sub}</span>
      </div>
      <div class="dx-gantt-cell" role="gridcell">
        <svg class="dx-gantt-track" viewBox=${`0 0 100 ${H}`} preserveAspectRatio="none" role="img" aria-label=${() => uiLabel("ganttBarLabel", { label: t.label, start: t.start, end: t.end }, o.labels)}>
          ${tp != null ? html`<line class="dx-gantt-today" x1=${tp} y1="0" x2=${tp} y2=${H}></line>` : ""}
          <rect class=${cx("dx-gantt-bar", t.tone && `is-${t.tone}`)} x=${g.x} y="3" width=${g.width} height=${H - 6} rx="2"></rect>
          ${prog != null
            ? html`<rect class="dx-gantt-prog" x=${g.x} y="3" width=${(g.width * prog) / 100} height=${H - 6} rx="2"></rect>`
            : ""}
        </svg>
      </div>
    </div>`;
  };

  const months = (): TemplateResult => {
    const bands = monthBandsOf(...range());
    const setBand = (b: { x: number; w: number }) => (el: Element): void => {
      const s = (el as HTMLElement).style;
      s.setProperty("--dx-band-x", `${b.x}%`);
      s.setProperty("--dx-band-w", `${b.w}%`);
    };
    return html`<div class="dx-gantt-months">${bands.map(
      (b) => html`<span class="dx-gantt-month" ref=${setBand(b)}>${b.label}</span>`,
    )}</div>`;
  };

  const axis = (): TemplateResult => {
    const ts = ticksOf(...range());
    const tp = todayPct();
    return html`<svg class="dx-gantt-axis" viewBox=${`0 0 100 ${H}`} preserveAspectRatio="none" aria-hidden="true">${ts.map(
      (t) => html`<line class="dx-gantt-tick" x1=${t.pos} y1="0" x2=${t.pos} y2=${H}></line>`,
    )}${tp != null ? html`<line class="dx-gantt-today" x1=${tp} y1="0" x2=${tp} y2=${H}></line>` : ""}</svg>`;
  };
  const labels = (): TemplateResult => {
    const ts = ticksOf(...range());
    return html`<div class="dx-gantt-labels">${ts.map((t) => html`<span class="dx-gantt-lbl">${t.label}</span>`)}</div>`;
  };

  return html`<div class="dx-gantt" role="grid" aria-label=${() => o.ariaLabel ?? uiLabel("timelineLabel", undefined, o.labels)}>
    <div class="dx-gantt-head" role="row">
      <div class="dx-gantt-name dx-gantt-corner" role="columnheader">${() => uiLabel("ganttTask", undefined, o.labels)}</div>
      <div class="dx-gantt-cell dx-gantt-scale" role="columnheader">${() => months()}${() => axis()}${() => labels()}</div>
    </div>
    ${list(() => read(o.tasks), (t) => t.id, bar)}
  </div>`;
}
