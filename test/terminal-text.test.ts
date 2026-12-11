import { parse, TerminalText } from '../src/terminal-text';

describe('parse', () => {
  it('turns plain text into char ops', () => {
    expect(parse('ab')).toEqual([
      { type: 'char', char: 'a' },
      { type: 'char', char: 'b' },
    ]);
  });

  it('parses pauses, deletes and cursor changes', () => {
    expect(parse('a^250~2|_')).toEqual([
      { type: 'char', char: 'a' },
      { type: 'pause', ms: 250 },
      { type: 'delete', count: 2 },
      { type: 'cursor', char: '_' },
    ]);
  });

  it('types ^, ~ and | literally when not followed by a valid argument', () => {
    expect(parse('^x~ |').map((op) => op.type === 'char' && op.char).join('')).toBe('^x~ |');
  });

  it('keeps astral characters intact', () => {
    expect(parse('🚀')).toEqual([{ type: 'char', char: '🚀' }]);
  });
});

describe('<terminal-text>', () => {
  let el: TerminalText;

  beforeEach(() => {
    vi.useFakeTimers();
    el = document.createElement('terminal-text');
    el.setAttribute('type-delay', '10');
    el.setAttribute('back-delay', '5');
    el.setAttribute('delay', '100');
    el.setAttribute('clear-delay', '20');
  });

  afterEach(() => {
    el.remove();
    vi.useRealTimers();
  });

  const shadowText = () => el.shadowRoot!.querySelector('[part=text]')!.textContent;
  const cursorEl = () => el.shadowRoot!.querySelector<HTMLElement>('[part=cursor]')!;

  it('is registered', () => {
    expect(customElements.get('terminal-text')).toBe(TerminalText);
    expect(el).toBeInstanceOf(TerminalText);
  });

  it('types characters one at a time', async () => {
    el.text = ['hi'];
    document.body.append(el);
    await vi.advanceTimersByTimeAsync(10);
    expect(el.value).toBe('h');
    await vi.advanceTimersByTimeAsync(10);
    expect(el.value).toBe('hi');
    expect(shadowText()).toBe('hi');
  });

  it('honours pauses', async () => {
    el.text = ['a^500b'];
    document.body.append(el);
    await vi.advanceTimersByTimeAsync(10 + 400);
    expect(el.value).toBe('a');
    await vi.advanceTimersByTimeAsync(100 + 10);
    expect(el.value).toBe('ab');
  });

  it('backspaces with ~N', async () => {
    el.text = ['abc~2d'];
    el.loop = 1;
    document.body.append(el);
    await vi.advanceTimersByTimeAsync(1000);
    expect(el.value).toBe('ad');
  });

  it('changes the cursor with |X', async () => {
    el.text = ['a|_'];
    el.loop = 1;
    document.body.append(el);
    await vi.advanceTimersByTimeAsync(100);
    expect(cursorEl().textContent).toBe('_');
  });

  it('backspaces a finished string, then types the next one', async () => {
    el.text = ['ab', 'c'];
    document.body.append(el);
    await vi.advanceTimersByTimeAsync(20); // typed "ab"
    await vi.advanceTimersByTimeAsync(100 + 5);
    expect(el.value).toBe('a');
    await vi.advanceTimersByTimeAsync(5 + 20 + 10);
    expect(el.value).toBe('c');
  });

  it('clears instantly with preserve', async () => {
    el.text = ['ab', 'c'];
    el.preserve = true;
    document.body.append(el);
    await vi.advanceTimersByTimeAsync(20 + 100);
    expect(el.value).toBe('');
  });

  it('stops after `loop` passes, leaves the last string and fires done', async () => {
    el.text = ['a', 'b'];
    el.loop = 2;
    const done = vi.fn();
    const finished = vi.fn();
    el.addEventListener('terminal-text-done', done);
    el.addEventListener('terminal-text-finished', finished);
    document.body.append(el);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(finished).toHaveBeenCalledTimes(4);
    expect(done).toHaveBeenCalledTimes(1);
    expect(el.value).toBe('b');
    expect(el.running).toBe(false);
  });

  it('fires terminal-text-type and value-changed events', async () => {
    el.text = ['x'];
    const typed = vi.fn();
    const changed = vi.fn();
    el.addEventListener('terminal-text-type', typed);
    el.addEventListener('value-changed', changed);
    document.body.append(el);
    await vi.advanceTimersByTimeAsync(10);
    expect(typed.mock.calls[0][0].detail).toEqual({ char: 'x', value: 'x' });
    expect(changed.mock.calls[0][0].detail).toEqual({ value: 'x' });
  });

  it('accepts a JSON array or a plain string in the text attribute', () => {
    el.setAttribute('text', '["one","two"]');
    expect(el.text).toEqual(['one', 'two']);
    el.setAttribute('text', 'just text');
    expect(el.text).toEqual(['just text']);
  });

  it('restarts when text changes', async () => {
    el.text = ['abc'];
    document.body.append(el);
    await vi.advanceTimersByTimeAsync(20);
    expect(el.value).toBe('ab');
    el.setAttribute('text', '["xyz"]');
    await vi.advanceTimersByTimeAsync(10);
    expect(el.value).toBe('x');
  });

  it('stops its timers when removed', async () => {
    el.text = ['abc'];
    document.body.append(el);
    await vi.advanceTimersByTimeAsync(10);
    el.remove();
    await vi.advanceTimersByTimeAsync(1000);
    expect(el.value).toBe('a');
    expect(el.running).toBe(false);
  });

  it('uses prefix as slot fallback', () => {
    el.prefix = '$ ';
    document.body.append(el);
    expect(el.shadowRoot!.querySelector('slot')!.textContent).toBe('$ ');
  });

  it('hides the cursor and disables blinking with "false"', () => {
    el.setAttribute('show-cursor', 'false');
    el.setAttribute('blink', 'false');
    document.body.append(el);
    expect(cursorEl().hidden).toBe(true);
    expect(cursorEl().classList.contains('blink')).toBe(false);
  });

  it('falls back to defaults for invalid numbers', () => {
    el.setAttribute('type-delay', 'nope');
    expect(el.typeDelay).toBe(100);
  });

  it('picks up properties set before upgrade', async () => {
    const tag = 'terminal-text-late';
    const pre = document.createElement(tag) as unknown as { text: string[] } & HTMLElement;
    pre.text = ['late'];
    pre.setAttribute('type-delay', '1');
    document.body.append(pre);
    customElements.define(tag, class extends TerminalText {});
    await vi.advanceTimersByTimeAsync(10);
    expect((pre as unknown as TerminalText).value).toBe('late');
    pre.remove();
  });
});
