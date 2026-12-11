/**
 * <terminal-text> — a dependency-free custom element that simulates the
 * old-school terminals of the 70s and 80s.
 *
 * Inline commands inside each string:
 *   ^N   pause for N milliseconds
 *   ~N   backspace N characters
 *   |X   change the cursor to character X
 *
 * @element terminal-text
 *
 * @attr {string} text - JSON array of strings (or a single plain string) to type.
 * @attr {string} prefix - Prompt shown before the text when no slotted content is given.
 * @attr {string} cursor - Cursor character.
 * @attr {number} type-delay - Delay in ms between typed characters.
 * @attr {number} back-delay - Delay in ms between deleted characters.
 * @attr {number} clear-delay - Delay in ms after clearing before the next string starts.
 * @attr {number} delay - Time in ms a finished string stays on screen before it is cleared.
 * @attr {number} loop - Number of passes over all strings; 0 = forever.
 * @attr {number} blink-speed - Cursor blink interval in ms.
 * @attr {boolean} preserve - Clear finished strings instantly instead of backspacing them.
 * @attr {boolean} humanize - Add a random 0–200 ms jitter to every keystroke.
 * @attr {boolean} blink - Blink the cursor (default true; set to "false" to disable).
 * @attr {boolean} show-cursor - Show the cursor (default true; set to "false" to hide).
 *
 * @slot - Prompt content; overrides `prefix`.
 *
 * @csspart prefix - The prompt.
 * @csspart text - The typed text.
 * @csspart cursor - The cursor.
 *
 * @cssprop --terminal-text-text-color - Color of the typed text.
 * @cssprop --terminal-text-pre-text-color - Color of the prompt.
 * @cssprop --terminal-text-cursor-color - Color of the cursor.
 *
 * @fires terminal-text-type - A character was typed. detail: `{ char, value }`.
 * @fires terminal-text-finished - A string finished typing. detail: `{ value, index }`.
 * @fires terminal-text-done - All loops completed. detail: `{ value }`.
 * @fires value-changed - The visible text changed. detail: `{ value }`.
 */

export type TerminalOp =
  | { type: 'char'; char: string }
  | { type: 'pause'; ms: number }
  | { type: 'delete'; count: number }
  | { type: 'cursor'; char: string };

/** Parse one string of the mini-language into a list of operations. */
export function parse(source: string): TerminalOp[] {
  const chars = Array.from(source);
  const ops: TerminalOp[] = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '^' || ch === '~') {
      let digits = '';
      let j = i + 1;
      while (j < chars.length && chars[j] >= '0' && chars[j] <= '9') digits += chars[j++];
      if (digits) {
        const n = Number(digits);
        ops.push(ch === '^' ? { type: 'pause', ms: n } : { type: 'delete', count: n });
        i = j - 1;
        continue;
      }
    } else if (ch === '|' && i + 1 < chars.length) {
      ops.push({ type: 'cursor', char: chars[++i] });
      continue;
    }
    ops.push({ type: 'char', char: ch });
  }
  return ops;
}

const DEFAULT_TEXT = [
  'Lorem\n ipsum alb~3dolor sit amet.',
  'Donec ^1000molestie ultricies velit, tempus.',
  'Etiam quis iaculis nunc, vitae.',
];

const NUMBER_DEFAULTS = {
  'type-delay': 100,
  'back-delay': 50,
  'clear-delay': 10,
  delay: 2000,
  loop: 0,
  'blink-speed': 500,
} as const;

type NumberAttr = keyof typeof NUMBER_DEFAULTS;

const STYLES = `
  :host {
    display: block;
    --_text-color: var(--terminal-text-text-color, currentColor);
    --_prefix-color: var(--terminal-text-pre-text-color, currentColor);
    --_cursor-color: var(--terminal-text-cursor-color, currentColor);
    --_blink-speed: 500ms;
  }
  :host([hidden]) { display: none; }
  .prefix { color: var(--_prefix-color); font-weight: 600; }
  .text { color: var(--_text-color); white-space: pre-wrap; }
  .cursor { color: var(--_cursor-color); font-weight: 600; }
  .cursor[hidden] { display: none; }
  .cursor.blink { animation: blink var(--_blink-speed) ease-in-out infinite alternate; }
  @keyframes blink {
    from { opacity: 0; transform: scale(0.5); }
    to   { opacity: 1; transform: scale(1); }
  }
  @media (prefers-reduced-motion: reduce) {
    .cursor.blink { animation: none; }
  }
`;

class AbortedError extends Error {}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new AbortedError());
    const id = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, Math.max(0, ms));
    const onAbort = () => {
      clearTimeout(id);
      reject(new AbortedError());
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

let sheet: CSSStyleSheet | undefined;
function getSheet(): CSSStyleSheet | undefined {
  if (sheet) return sheet;
  try {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(STYLES);
    return sheet;
  } catch {
    return undefined; // Constructable stylesheets unsupported; fall back to <style>.
  }
}

export class TerminalText extends HTMLElement {
  static readonly tagName = 'terminal-text';

  static get observedAttributes(): string[] {
    return ['text', 'prefix', 'cursor', 'blink', 'blink-speed', 'show-cursor'];
  }

  #root: ShadowRoot;
  #slot: HTMLSlotElement;
  #textEl: HTMLSpanElement;
  #cursorEl: HTMLSpanElement;

  #text: string[] | null = null;
  #value = '';
  #cursorOverride: string | null = null;
  #controller: AbortController | null = null;
  #restartQueued = false;

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: 'open' });
    const s = getSheet();
    if (s) this.#root.adoptedStyleSheets = [s];
    this.#root.innerHTML =
      (s ? '' : `<style>${STYLES}</style>`) +
      '<span class="prefix" part="prefix"><slot></slot></span>' +
      '<span class="text" part="text"></span>' +
      '<span class="cursor" part="cursor" aria-hidden="true"></span>';
    this.#slot = this.#root.querySelector('slot')!;
    this.#textEl = this.#root.querySelector('.text')!;
    this.#cursorEl = this.#root.querySelector('.cursor')!;
  }

  connectedCallback(): void {
    // Upgrade properties set before the element was defined.
    for (const prop of ['text', 'prefix', 'cursor', 'typeDelay', 'backDelay', 'clearDelay', 'delay',
      'loop', 'blinkSpeed', 'preserve', 'humanize', 'blink', 'showCursor'] as const) {
      if (Object.prototype.hasOwnProperty.call(this, prop)) {
        const v = (this as Record<string, unknown>)[prop];
        delete (this as Record<string, unknown>)[prop];
        (this as Record<string, unknown>)[prop] = v;
      }
    }
    this.#render();
    this.restart();
  }

  disconnectedCallback(): void {
    this.stop();
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (name === 'text') {
      this.#text = null;
      if (this.isConnected) this.restart();
    } else {
      this.#render();
    }
  }

  // ---- Public API -------------------------------------------------------

  /** Strings to type. Accepts an array, or a single string. */
  get text(): string[] {
    if (this.#text) return this.#text;
    const attr = this.getAttribute('text');
    if (attr == null) return DEFAULT_TEXT;
    try {
      const parsed: unknown = JSON.parse(attr);
      if (Array.isArray(parsed)) return parsed.map(String);
      if (typeof parsed === 'string') return [parsed];
    } catch {
      /* not JSON: treat as a single literal string */
    }
    return [attr];
  }
  set text(value: string[] | string) {
    this.#text = Array.isArray(value) ? value.map(String) : [String(value)];
    if (this.isConnected) this.restart();
  }

  override get prefix(): string { return this.getAttribute('prefix') ?? '[terminal-text ~]# '; }
  override set prefix(v: string) { this.setAttribute('prefix', v); }

  get cursor(): string { return this.getAttribute('cursor') ?? '▋'; }
  set cursor(v: string) { this.setAttribute('cursor', v); }

  get typeDelay(): number { return this.#num('type-delay'); }
  set typeDelay(v: number) { this.setAttribute('type-delay', String(v)); }

  get backDelay(): number { return this.#num('back-delay'); }
  set backDelay(v: number) { this.setAttribute('back-delay', String(v)); }

  get clearDelay(): number { return this.#num('clear-delay'); }
  set clearDelay(v: number) { this.setAttribute('clear-delay', String(v)); }

  get delay(): number { return this.#num('delay'); }
  set delay(v: number) { this.setAttribute('delay', String(v)); }

  get loop(): number { return this.#num('loop'); }
  set loop(v: number) { this.setAttribute('loop', String(v)); }

  get blinkSpeed(): number { return this.#num('blink-speed'); }
  set blinkSpeed(v: number) { this.setAttribute('blink-speed', String(v)); }

  get preserve(): boolean { return this.hasAttribute('preserve'); }
  set preserve(v: boolean) { this.toggleAttribute('preserve', !!v); }

  get humanize(): boolean { return this.hasAttribute('humanize'); }
  set humanize(v: boolean) { this.toggleAttribute('humanize', !!v); }

  get blink(): boolean { return this.#boolDefaultTrue('blink'); }
  set blink(v: boolean) { this.setAttribute('blink', String(!!v)); }

  get showCursor(): boolean { return this.#boolDefaultTrue('show-cursor'); }
  set showCursor(v: boolean) { this.setAttribute('show-cursor', String(!!v)); }

  /** The text currently on screen (read-only). */
  get value(): string { return this.#value; }

  /** Whether the animation is currently running. */
  get running(): boolean { return this.#controller !== null; }

  /** Stop the animation and start again from the first string. */
  restart(): void {
    if (this.#restartQueued) return;
    this.#restartQueued = true;
    // Batch several synchronous changes (e.g. setting many attributes) into one restart.
    queueMicrotask(() => {
      this.#restartQueued = false;
      if (!this.isConnected) return;
      this.stop();
      this.#cursorOverride = null;
      this.#setValue('');
      this.#render();
      const controller = new AbortController();
      this.#controller = controller;
      this.#run(controller.signal)
        .catch((err: unknown) => {
          if (!(err instanceof AbortedError)) throw err;
        })
        .finally(() => {
          if (this.#controller === controller) this.#controller = null;
        });
    });
  }

  /** Stop the animation, leaving the current text on screen. */
  stop(): void {
    this.#controller?.abort();
    this.#controller = null;
  }

  // ---- Internals --------------------------------------------------------

  #num(name: NumberAttr): number {
    const raw = this.getAttribute(name);
    const n = raw == null || raw.trim() === '' ? NaN : Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : NUMBER_DEFAULTS[name];
  }

  #boolDefaultTrue(name: string): boolean {
    const raw = this.getAttribute(name);
    return raw == null || raw.toLowerCase() !== 'false';
  }

  #render(): void {
    this.#slot.textContent = this.prefix; // fallback content when nothing is slotted
    this.#cursorEl.textContent = this.#cursorOverride ?? this.cursor;
    this.#cursorEl.hidden = !this.showCursor;
    this.#cursorEl.classList.toggle('blink', this.blink);
    this.#cursorEl.style.setProperty('--_blink-speed', `${this.blinkSpeed}ms`);
  }

  #setValue(value: string): void {
    if (value === this.#value) return;
    this.#value = value;
    this.#textEl.textContent = value;
    this.#emit('value-changed', { value });
  }

  #emit<T>(type: string, detail: T): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  #jitter(ms: number): number {
    return this.humanize ? ms + Math.floor(Math.random() * 200) : ms;
  }

  async #backspace(count: number, signal: AbortSignal): Promise<void> {
    for (let i = 0; i < count && this.#value.length > 0; i++) {
      await sleep(this.#jitter(this.backDelay), signal);
      this.#setValue(Array.from(this.#value).slice(0, -1).join(''));
    }
  }

  async #typeString(source: string, signal: AbortSignal): Promise<void> {
    for (const op of parse(source)) {
      switch (op.type) {
        case 'char':
          await sleep(this.#jitter(this.typeDelay), signal);
          this.#setValue(this.#value + op.char);
          this.#emit('terminal-text-type', { char: op.char, value: this.#value });
          break;
        case 'pause':
          await sleep(op.ms, signal);
          break;
        case 'delete':
          await this.#backspace(op.count, signal);
          break;
        case 'cursor':
          this.#cursorOverride = op.char;
          this.#render();
          break;
      }
    }
  }

  async #run(signal: AbortSignal): Promise<void> {
    const strings = this.text;
    if (strings.length === 0) return;
    for (let pass = 0; ; pass++) {
      for (let index = 0; index < strings.length; index++) {
        await this.#typeString(strings[index], signal);
        this.#emit('terminal-text-finished', { value: this.#value, index });

        const loop = this.loop;
        if (loop > 0 && pass >= loop - 1 && index === strings.length - 1) {
          this.#emit('terminal-text-done', { value: this.#value });
          return; // leave the final string on screen
        }

        await sleep(this.delay, signal);
        if (this.preserve) this.#setValue('');
        else await this.#backspace(Array.from(this.#value).length, signal);
        await sleep(this.clearDelay, signal);
      }
    }
  }
}

if (!customElements.get(TerminalText.tagName)) {
  customElements.define(TerminalText.tagName, TerminalText);
}

declare global {
  interface HTMLElementTagNameMap {
    'terminal-text': TerminalText;
  }
}
