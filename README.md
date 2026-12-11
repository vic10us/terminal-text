# `<terminal-text>`

A zero-dependency web component that simulates the old-school terminals of the 70s and 80s.

- **No framework, no polyfills, no runtime dependencies.** It's a standard custom element (~2.5 kB gzipped).
- Works anywhere HTML works: plain pages, React, Vue, Svelte, Angular, Astro, WordPress…
- Ships ESM, a minified CDN build, and TypeScript types.

## Install

### Script tag (no build step)

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@vic10us/terminal-text@4/dist/terminal-text.min.js"></script>

<terminal-text text='["Hello, world!", "Goodbye^500~8see ya."]'></terminal-text>
```

### npm

```sh
npm install @vic10us/terminal-text
```

```js
import '@vic10us/terminal-text';
```

Importing the module registers the `<terminal-text>` element. The `TerminalText` class and the `parse()` helper are also exported.

## Usage

```html
<terminal-text
  type-delay="80"
  blink-speed="250"
  text='["^250.^250.^250.^500", "auti~1o^500 type terminal commands.", "loads^150~5^150 more..."]'
>[terminal-text ~]$&nbsp;</terminal-text>
```

Content placed inside the element becomes the prompt and overrides the `prefix` attribute.

### Inline commands

| Syntax | Effect                                 | Example            |
| ------ | -------------------------------------- | ------------------ |
| `^N`   | Pause for _N_ ms                       | `Wait^1000 for it` |
| `~N`   | Backspace _N_ characters               | `teh~2he`          |
| `\|X`  | Change the cursor to character _X_     | `Insert mode\|_`   |

`^`, `~` and `|` are typed literally when they have no valid argument.

### Attributes / properties

| Attribute     | Property     | Type                 | Default                | Description                                                         |
| ------------- | ------------ | -------------------- | ---------------------- | ------------------------------------------------------------------- |
| `text`        | `text`       | `string[]`           | Lorem ipsum            | JSON array of strings (or one plain string). Changing it restarts.  |
| `prefix`      | `prefix`     | `string`             | `[terminal-text ~]# `  | Prompt shown when no content is slotted.                            |
| `cursor`      | `cursor`     | `string`             | `▋`                    | Cursor character.                                                   |
| `type-delay`  | `typeDelay`  | `number`             | `100`                  | ms between typed characters.                                        |
| `back-delay`  | `backDelay`  | `number`             | `50`                   | ms between deleted characters.                                      |
| `delay`       | `delay`      | `number`             | `2000`                 | ms a finished string stays on screen before it is cleared.          |
| `clear-delay` | `clearDelay` | `number`             | `10`                   | ms after clearing before the next string starts.                    |
| `loop`        | `loop`       | `number`             | `0`                    | Passes through all strings. `0` = forever. The last string stays visible when it ends. |
| `blink-speed` | `blinkSpeed` | `number`             | `500`                  | Cursor blink interval in ms.                                        |
| `preserve`    | `preserve`   | `boolean`            | `false`                | Clear finished strings instantly instead of backspacing them.       |
| `humanize`    | `humanize`   | `boolean`            | `false`                | Add 0–200 ms random jitter per keystroke.                           |
| `blink`       | `blink`      | `boolean`            | `true`                 | Blink the cursor. Use `blink="false"` to disable.                   |
| `show-cursor` | `showCursor` | `boolean`            | `true`                 | Show the cursor. Use `show-cursor="false"` to hide.                 |
| —             | `value`      | `string` (read-only) |                        | The text currently on screen.                                       |
| —             | `running`    | `boolean` (read-only)|                        | Whether the animation is in progress.                               |

### Methods

- `restart()` starts again from the first string.
- `stop()` freezes the animation and leaves the current text on screen.

The animation also stops automatically when the element is removed from the DOM.

### Events

All events bubble and cross shadow DOM boundaries.

| Event                    | `detail`           | When                                  |
| ------------------------ | ------------------ | ------------------------------------- |
| `terminal-text-type`     | `{ char, value }`  | A character was typed.                |
| `terminal-text-finished` | `{ value, index }` | A string finished typing.             |
| `terminal-text-done`     | `{ value }`        | All `loop` passes completed.          |
| `value-changed`          | `{ value }`        | Visible text changed (type/delete/clear). |

### Styling

```css
terminal-text {
  font-family: ui-monospace, monospace;
  --terminal-text-pre-text-color: #00ff66;
  --terminal-text-text-color: #f5f5f5;
  --terminal-text-cursor-color: #00ff66;
}

/* Full control over the internals */
terminal-text::part(prefix) { font-weight: 400; }
terminal-text::part(text)   { text-shadow: 0 0 6px #ffb00099; }
terminal-text::part(cursor) { color: hotpink; }
```

Colors default to `currentColor`. Blinking is disabled automatically for users with `prefers-reduced-motion`.

### Frameworks

```jsx
// React 19+: custom elements and their properties work natively
<terminal-text text={['Hello from React']} loop={1} />
```

```vue
<!-- Vue: tell the compiler it's a custom element (compilerOptions.isCustomElement) -->
<terminal-text :text="['Hello from Vue']" />
```

## Upgrading from 3.x (Polymer)

- Polymer and the `web-animations-js` polyfill are gone. Drop any `webcomponentsjs` polyfills too.
- The `@apply` mixins `--terminal-text-text` and `--terminal-text-pre-text` are replaced by `::part(text)` and `::part(prefix)`.
- Polymer two-way binding (`value="{{output}}"`) is replaced by the read-only `value` property and the `value-changed` event.
- `terminal-text-finished` now fires after every string, not only in `preserve` mode. The new `terminal-text-done` fires when looping ends.
- When `loop` ends, the final string stays on screen instead of being erased.
- Colors now default to `currentColor` instead of black.

## Development

```sh
npm install
npm run dev        # demo at http://localhost:5173
npm test           # Vitest
npm run typecheck
npm run build      # dist/: ESM + .d.ts + minified bundle
```

## License

MIT
