// @dxjs/ui/controls — the base control kit: button, badge, text inputs, field
// wrapper, textarea, native select, switch, checkbox, radio group.
//
// Class-only styling (CSP-safe), safe sinks (.value/.checked bind as live
// properties; @event is addEventListener; ?attr toggles booleans). Every control
// takes an options object and reactive accessors where it helps, matching the
// rest of the kit.

import { signal } from "@dxjs/core";
import { html, list, type TemplateResult } from "@dxjs/dom";
import { read, nextId, cx, sizeClass, type Maybe, type Size, type Tone } from "./base.ts";
import { uiLabel, type UiLabelOverrides } from "./labels.ts";

// --- Button ----------------------------------------------------------------
export type ButtonVariant = "primary" | "default" | "ghost" | "subtle" | "danger";

export interface ButtonOptions {
  label?: Maybe<string>;
  onClick?: (e: MouseEvent) => void;
  variant?: ButtonVariant;
  size?: Size;
  type?: "button" | "submit" | "reset";
  disabled?: Maybe<boolean>;
  loading?: Maybe<boolean>;
  block?: boolean;
  /** Leading icon/content (a template or text). */
  icon?: Maybe<TemplateResult | string>;
  /** Accessible name when the button is icon-only. */
  ariaLabel?: string;
}

/** A button. Variants: primary · default · ghost · subtle · danger. */
export function button(o: ButtonOptions): TemplateResult {
  const cls = cx(
    "dx-btn",
    o.variant && o.variant !== "default" && `is-${o.variant}`,
    sizeClass(o.size),
    o.block && "is-block",
    !o.label && "is-icon",
  );
  return html`<button
    class=${cls}
    type=${o.type ?? "button"}
    aria-label=${o.ariaLabel ?? false}
    aria-busy=${() => (read(o.loading ?? false) ? "true" : false)}
    ?disabled=${() => read(o.disabled ?? false) || read(o.loading ?? false)}
    @click=${(e: MouseEvent) => o.onClick?.(e)}
  >${() => (read(o.loading ?? false) ? html`<span class="dx-spinner dx-btn-spin" aria-hidden="true"></span>` : o.icon ? html`<span class="dx-btn-ico" aria-hidden="true">${() => read(o.icon!)}</span>` : "")}${() => read(o.label ?? "")}</button>`;
}

export interface IconButtonOptions {
  /** What it does, in words: its accessible name and its tooltip. Required. */
  label: Maybe<string>;
  /** The icon (a template or text); hidden from screen readers. */
  icon: TemplateResult | string;
  onClick?: (e: MouseEvent) => void;
  /** Default `subtle`: an icon on its own reads as a tool, not an action. */
  variant?: ButtonVariant;
  size?: Size;
  disabled?: Maybe<boolean>;
  /** For a toggle (bold, a filter): its state, said aloud. */
  pressed?: Maybe<boolean>;
  /** Where the tooltip goes, if it fits there (else the other side). Default `bottom`. */
  placement?: "top" | "bottom" | "left" | "right";
}

/** A box on screen, in CSS pixels (a DOMRect's fields). */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where a tip of `size` goes beside `anchor`, in a viewport of `vw`×`vh`:
 *  on the `side` asked for, on the other one when it does not fit there and
 *  does there, and never past the viewport's edges (a margin of 4). */
export function tipPosition(anchor: Box, size: { width: number; height: number }, vw: number, vh: number, side: "top" | "bottom" | "left" | "right" = "bottom"): { left: number; top: number } {
  const gap = 6;
  const m = 4;
  const { width: tw, height: th } = size;
  let left: number;
  let top: number;
  if (side === "top" || side === "bottom") {
    const below = anchor.top + anchor.height + gap;
    const above = anchor.top - gap - th;
    const fitsBelow = below + th <= vh - m;
    const fitsAbove = above >= m;
    top = side === "bottom" ? (!fitsBelow && fitsAbove ? above : below) : !fitsAbove && fitsBelow ? below : above;
    left = anchor.left + anchor.width / 2 - tw / 2;
  } else {
    const after = anchor.left + anchor.width + gap;
    const before = anchor.left - gap - tw;
    const fitsAfter = after + tw <= vw - m;
    const fitsBefore = before >= m;
    left = side === "right" ? (!fitsAfter && fitsBefore ? before : after) : !fitsBefore && fitsAfter ? after : before;
    top = anchor.top + anchor.height / 2 - th / 2;
  }
  return {
    left: Math.round(Math.max(m, Math.min(left, vw - tw - m))),
    top: Math.round(Math.max(m, Math.min(top, vh - th - m))),
  };
}

/** A button with only an icon, and its name as a tooltip.
 *
 *  - One focusable element: the button. The tooltip is its sibling, shown on
 *    hover and on keyboard focus (CSS, after a short delay), never in the tab
 *    order, and hidden from screen readers, which already hear the name.
 *  - The tip is `position: fixed`, placed from the button when it shows (and
 *    while the page scrolls or resizes): no container's overflow cuts it, and
 *    it turns to the other side at an edge of the window ({@link tipPosition}).
 *  - No `title`: the browser's own tooltip would show the same words twice.
 *  - Escape hides it without moving the pointer or the focus (WCAG 1.4.13);
 *    it comes back on the next hover or focus.
 *  - Throws without a name: a button nobody can name is a defect, not a style. */
export function iconButton(o: IconButtonOptions): TemplateResult {
  const name = (): string => read(o.label ?? "").trim();
  if (!name()) throw new Error("iconButton: a label is required (its accessible name and tooltip)");
  const hidden = signal(false);
  let wrap: Element | null = null;
  let hovered = false;
  let focused = false;
  const place = (): void => {
    const btn = wrap?.querySelector("button");
    const tip = wrap?.querySelector<HTMLElement>(".dx-tip");
    if (!btn || !tip) return;
    const at = tipPosition(btn.getBoundingClientRect(), { width: tip.offsetWidth, height: tip.offsetHeight }, window.innerWidth, window.innerHeight, o.placement ?? "bottom");
    tip.style.left = `${at.left}px`;
    tip.style.top = `${at.top}px`;
  };
  // While it may show: Escape from anywhere (under the pointer the focus is
  // elsewhere, so the key goes to the document; measured in Chromium), and
  // the page moving under it. Let go when neither hovered nor focused, or by
  // itself once the button is gone.
  const onKey = (e: KeyboardEvent): void => {
    if (!wrap?.isConnected) return release();
    // Only the tooltip: the Escape still reaches a dialog or a menu around it.
    if (e.key === "Escape") hidden.set(true);
  };
  const onMove = (): void => {
    if (!wrap?.isConnected) return release();
    place();
  };
  const listen = (): void => {
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
  };
  function release(): void {
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("scroll", onMove, true);
    window.removeEventListener("resize", onMove);
  }
  const open = (): void => {
    hidden.set(false);
    place();
    listen();
  };
  return html`<span class=${() => cx("dx-tip-wrap", "dx-icon-tip", `is-${o.placement ?? "bottom"}`, hidden() && "is-dismissed")}
    ref=${(el: Element) => {
      wrap = el;
    }}
    @mouseenter=${() => {
      hovered = true;
      open();
    }}
    @mouseleave=${() => {
      hovered = false;
      if (!focused) release();
    }}
    @focusin=${() => {
      focused = true;
      open();
    }}
    @focusout=${() => {
      focused = false;
      if (!hovered) release();
    }}
    @keydown=${(e: KeyboardEvent) => {
      if (e.key === "Escape") hidden.set(true);
    }}>
    <button
      class=${cx("dx-btn", "is-icon", (o.variant ?? "subtle") !== "default" && `is-${o.variant ?? "subtle"}`, sizeClass(o.size))}
      type="button"
      aria-label=${name}
      aria-pressed=${o.pressed === undefined ? false : () => String(!!read(o.pressed!))}
      ?disabled=${() => read(o.disabled ?? false)}
      @click=${(e: MouseEvent) => o.onClick?.(e)}
    ><span class="dx-btn-ico" aria-hidden="true">${o.icon}</span></button><span class="dx-tip" aria-hidden="true">${name}</span>
  </span>`;
}

/** A horizontal group of buttons with joined borders. */
export function buttonGroup(buttons: TemplateResult[]): TemplateResult {
  return html`<div class="dx-btn-group" role="group">${buttons}</div>`;
}

// --- Badge -----------------------------------------------------------------
/** A compact, squared status label (vs the rounded `pill`). */
export function badge(label: Maybe<string>, tone: Tone = "mut"): TemplateResult {
  return html`<span class=${`dx-badge is-${tone}`}>${() => read(label)}</span>`;
}

// --- Text input ------------------------------------------------------------
export interface InputOptions {
  value?: Maybe<string>;
  placeholder?: string;
  type?: "text" | "email" | "password" | "search" | "number" | "tel" | "url";
  size?: Size;
  disabled?: Maybe<boolean>;
  invalid?: Maybe<boolean>;
  onInput?: (value: string, e: Event) => void;
  onBlur?: (e: Event) => void;
  id?: string;
  ariaLabel?: string;
  ariaDescribedby?: string;
}

/** A bare, styled text input bound to a value accessor + onInput callback. */
export function input(o: InputOptions): TemplateResult {
  return html`<input
    class=${cx("dx-input", sizeClass(o.size))}
    id=${o.id ?? false}
    type=${o.type ?? "text"}
    placeholder=${o.placeholder ?? false}
    aria-label=${o.ariaLabel ?? false}
    aria-describedby=${o.ariaDescribedby ?? false}
    aria-invalid=${() => (read(o.invalid ?? false) ? "true" : false)}
    .value=${() => read(o.value ?? "")}
    ?disabled=${() => read(o.disabled ?? false)}
    @input=${(e: Event) => o.onInput?.((e.target as HTMLInputElement).value, e)}
    @blur=${(e: Event) => o.onBlur?.(e)}
  />`;
}

/** A multi-line input. */
export interface TextareaOptions extends Omit<InputOptions, "type"> {
  rows?: number;
}
export function textarea(o: TextareaOptions): TemplateResult {
  return html`<textarea
    class=${cx("dx-input dx-textarea", sizeClass(o.size))}
    id=${o.id ?? false}
    rows=${o.rows ?? 3}
    placeholder=${o.placeholder ?? false}
    aria-label=${o.ariaLabel ?? false}
    aria-invalid=${() => (read(o.invalid ?? false) ? "true" : false)}
    .value=${() => read(o.value ?? "")}
    ?disabled=${() => read(o.disabled ?? false)}
    @input=${(e: Event) => o.onInput?.((e.target as HTMLTextAreaElement).value, e)}
    @blur=${(e: Event) => o.onBlur?.(e)}
  ></textarea>`;
}

// --- Field (label + control + hint/error) ----------------------------------
export interface FieldOptions extends InputOptions {
  label: string;
  hint?: string;
  error?: Maybe<string | false | undefined>;
  required?: boolean;
  /** Supply a custom control (e.g. a select or textarea); defaults to `input`. */
  control?: (bind: { id: string; invalid: Maybe<boolean>; ariaDescribedby: string }) => TemplateResult;
}

/** A labelled field with reactive hint/error text, wired for a11y. */
export function field(o: FieldOptions): TemplateResult {
  const id = o.id ?? nextId("dx-f");
  const msgId = nextId("dx-fh");
  const invalid = (): boolean => !!read(o.error ?? false) || read(o.invalid ?? false);
  const ctl = o.control
    ? o.control({ id, invalid, ariaDescribedby: msgId })
    : input({ ...o, id, invalid, ariaDescribedby: msgId });
  return html`<div class="dx-field">
    <label class="dx-field-label" for=${id}>${o.label}${o.required ? html`<span class="dx-req" aria-hidden="true">*</span>` : ""}</label>
    ${ctl}
    ${() => {
      const err = read(o.error ?? false);
      if (err) return html`<p class="dx-field-msg is-error" id=${msgId} role="alert">${err}</p>`;
      return o.hint ? html`<p class="dx-field-msg" id=${msgId}>${o.hint}</p>` : "";
    }}
  </div>`;
}

// --- Native select ---------------------------------------------------------
export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}
export interface SelectOptions {
  options: Maybe<SelectOption[]>;
  value?: Maybe<string>;
  onChange?: (value: string) => void;
  placeholder?: string;
  size?: Size;
  disabled?: Maybe<boolean>;
  id?: string;
  ariaLabel?: string;
}

/** A styled native <select> (keyboard + a11y for free). */
export function select(o: SelectOptions): TemplateResult {
  return html`<select
    class=${cx("dx-select", sizeClass(o.size))}
    id=${o.id ?? false}
    aria-label=${o.ariaLabel ?? false}
    .value=${() => read(o.value ?? "")}
    ?disabled=${() => read(o.disabled ?? false)}
    @change=${(e: Event) => o.onChange?.((e.target as HTMLSelectElement).value)}
  >${o.placeholder ? html`<option value="" disabled>${o.placeholder}</option>` : ""}${list(
    () => read(o.options),
    (x) => x.value,
    (opt) => html`<option value=${opt.value} ?disabled=${opt.disabled ?? false}>${opt.label}</option>`,
  )}</select>`;
}

// --- Switch ----------------------------------------------------------------
export interface SwitchOptions {
  checked: Maybe<boolean>;
  onChange?: (checked: boolean) => void;
  label?: string;
  disabled?: Maybe<boolean>;
  id?: string;
}

/** A toggle switch (role=switch; state in aria-checked, CSS reads it). */
export function switchToggle(o: SwitchOptions): TemplateResult {
  const id = o.id ?? nextId("dx-sw");
  return html`<button
    class="dx-switch"
    role="switch"
    id=${id}
    type="button"
    aria-checked=${() => (read(o.checked) ? "true" : "false")}
    ?disabled=${() => read(o.disabled ?? false)}
    @click=${() => o.onChange?.(!read(o.checked))}
  ><span class="dx-switch-track" aria-hidden="true"><span class="dx-switch-thumb"></span></span>${o.label ? html`<span class="dx-switch-label">${o.label}</span>` : ""}</button>`;
}

// --- Checkbox --------------------------------------------------------------
export interface CheckboxOptions {
  checked: Maybe<boolean>;
  onChange?: (checked: boolean) => void;
  label?: string;
  disabled?: Maybe<boolean>;
  id?: string;
  /** Accessible name when there is no visible `label`. */
  ariaLabel?: string;
}
export function checkbox(o: CheckboxOptions): TemplateResult {
  const id = o.id ?? nextId("dx-cb");
  return html`<label class="dx-check" for=${id}>
    <input
      type="checkbox"
      id=${id}
      class="dx-check-input"
      aria-label=${o.ariaLabel ?? false}
      .checked=${() => read(o.checked)}
      ?disabled=${() => read(o.disabled ?? false)}
      @change=${(e: Event) => o.onChange?.((e.target as HTMLInputElement).checked)}
    />
    <span class="dx-check-box" aria-hidden="true"></span>
    ${o.label ? html`<span class="dx-check-label">${o.label}</span>` : ""}
  </label>`;
}

// --- Radio group -----------------------------------------------------------
export interface RadioOption {
  value: string;
  label: string;
  disabled?: boolean;
}
export interface RadioGroupOptions {
  options: Maybe<RadioOption[]>;
  value?: Maybe<string>;
  onChange?: (value: string) => void;
  name?: string;
  ariaLabel?: string;
}
export function radioGroup(o: RadioGroupOptions): TemplateResult {
  const name = o.name ?? nextId("dx-rg");
  return html`<div class="dx-radios" role="radiogroup" aria-label=${o.ariaLabel ?? false}>${list(
    () => read(o.options),
    (x) => x.value,
    (opt) => {
      const id = nextId("dx-r");
      return html`<label class="dx-radio" for=${id}>
        <input
          type="radio"
          id=${id}
          name=${name}
          value=${opt.value}
          class="dx-radio-input"
          .checked=${() => read(o.value ?? "") === opt.value}
          ?disabled=${opt.disabled ?? false}
          @change=${() => o.onChange?.(opt.value)}
        />
        <span class="dx-radio-dot" aria-hidden="true"></span><span class="dx-radio-label">${opt.label}</span>
      </label>`;
    },
  )}</div>`;
}

// --- Tags input ------------------------------------------------------------
export interface TagsInputOptions {
  value: Maybe<string[]>;
  onChange?: (tags: string[]) => void;
  placeholder?: string;
  size?: Size;
  /** Reject duplicate tags (default true). */
  unique?: boolean;
  /** Characters that commit the draft into a tag (default Enter + comma). */
  separators?: string[];
  disabled?: Maybe<boolean>;
  ariaLabel?: string;
  /** Override this component's strings (wins over `setUiLabels`). */
  labels?: UiLabelOverrides;
}

/** A token/tag entry field. Type and press Enter (or comma) to add a tag;
 *  Backspace on an empty draft removes the last tag; each tag has a × button.
 *  Controlled via `value` + `onChange`. */
export function tagsInput(o: TagsInputOptions): TemplateResult {
  const draft = signal("");
  const tags = (): string[] => read(o.value ?? []);
  const seps = o.separators ?? [","];

  const commit = (): void => {
    const t = draft().trim();
    if (!t) return;
    if ((o.unique ?? true) && tags().includes(t)) {
      draft.set("");
      return;
    }
    o.onChange?.([...tags(), t]);
    draft.set("");
  };
  const removeAt = (i: number): void => {
    o.onChange?.(tags().filter((_t, idx) => idx !== i));
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === "Enter" || seps.includes(e.key)) {
      e.preventDefault();
      commit();
    } else if (e.key === "Backspace" && draft() === "" && tags().length > 0) {
      removeAt(tags().length - 1);
    }
  };

  return html`<div class=${cx("dx-tags", sizeClass(o.size))} role="group" aria-label=${o.ariaLabel ?? false}>
    ${list(
      () => tags(),
      (t, i) => `${i}:${t}`,
      (t, i) =>
        html`<span class="dx-tag">${t}<button
          class="dx-tag-x"
          type="button"
          aria-label=${() => uiLabel("remove", { name: t }, o.labels)}
          ?disabled=${() => read(o.disabled ?? false)}
          @click=${() => removeAt(i)}
        >×</button></span>`,
    )}
    <input
      class="dx-tags-input"
      type="text"
      placeholder=${o.placeholder ?? false}
      aria-label=${() => o.ariaLabel ?? uiLabel("addTag", undefined, o.labels)}
      .value=${() => draft()}
      ?disabled=${() => read(o.disabled ?? false)}
      @input=${(e: Event) => draft.set((e.target as HTMLInputElement).value)}
      @keydown=${onKey}
      @blur=${() => commit()}
    />
  </div>`;
}
