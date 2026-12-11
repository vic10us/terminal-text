# `<terminal-text>`

[![CI](https://github.com/vic10us/terminal-text/actions/workflows/ci.yml/badge.svg)](https://github.com/vic10us/terminal-text/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@vic10us/terminal-text)](https://www.npmjs.com/package/@vic10us/terminal-text)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

A zero-dependency web component that simulates the old-school terminals of the 70s and 80s.

- **No framework, no polyfills, no runtime dependencies.** It's a standard custom element (~2.5 kB gzipped).
- Works anywhere HTML works: plain pages, React, Vue, Svelte, Angular, Astro, WordPress…
- Ships ESM, a minified CDN build, and TypeScript types.
- Supports all current evergreen browsers (Chrome, Edge, Firefox, Safari). Internet Explorer and pre-Chromium Edge are not supported.

## Install

### Script tag (no build step)

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@vic10us/terminal-text@4/dist/terminal-text.min.js"></script>

<terminal-text text='["Hello, world!", "Goodbye^500~7See ya."]'></terminal-text>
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

Each string is typed, held on screen for `delay` ms, then backspaced (or cleared instantly with `preserve`). After `clear-delay` ms the next string starts. Spaces and line breaks (`\n`) are kept as typed.

Timing, cursor and prompt changes apply immediately. Changing `text` restarts from the first string.

### Inline commands

| Syntax | Effect                                 | Example            |
| ------ | -------------------------------------- | ------------------ |
| `^N`   | Pause for _N_ ms                       | `Wait^1000 for it` |
| `~N`   | Backspace _N_ characters               | `teh~2he`          |
| `\|X`  | Change the cursor to character _X_     | `Insert mode\|_`   |

`^` and `~` are typed literally when no digits follow them. `|` is typed literally only as the last character of a string. There is no escape sequence, so `^` or `~` followed by digits is always treated as a command.

### Attributes / properties

| Attribute     | Property     | Type                 | Default                | Description                                                         |
| ------------- | ------------ | -------------------- | ---------------------- | ------------------------------------------------------------------- |
| `text`        | `text`       | `string[]`           | Lorem ipsum            | JSON array of strings, or one plain string. The property also accepts a single string. Changing it restarts. |
| `prefix`      | `prefix`     | `string`             | `[terminal-text ~]# `  | Prompt shown when no content is slotted.                            |
| `cursor`      | `cursor`     | `string`             | `▋`                    | Cursor character.                                                   |
| `type-delay`  | `typeDelay`  | `number`             | `100`                  | ms between typed characters.                                        |
| `back-delay`  | `backDelay`  | `number`             | `50`                   | ms between deleted characters.                                      |
| `delay`       | `delay`      | `number`             | `2000`                 | ms a finished string stays on screen before it is cleared.          |
| `clear-delay` | `clearDelay` | `number`             | `10`                   | ms after clearing before the next string starts.                    |
| `loop`        | `loop`       | `number`             | `0`                    | Passes through all strings. `0` = forever. The last string stays visible when it ends. |
| `blink-speed` | `blinkSpeed` | `number`             | `500`                  | Duration in ms of each cursor fade, in or out.                      |
| `preserve`    | `preserve`   | `boolean`            | `false`                | Clear finished strings instantly instead of backspacing them.       |
| `humanize`    | `humanize`   | `boolean`            | `false`                | Add 0–200 ms random jitter per keystroke.                           |
| `blink`       | `blink`      | `boolean`            | `true`                 | Blink the cursor. Use `blink="false"` to disable.                   |
| `show-cursor` | `showCursor` | `boolean`            | `true`                 | Show the cursor. Use `show-cursor="false"` to hide.                 |
| —             | `value`      | `string` (read-only) |                        | The text currently on screen.                                       |
| —             | `running`    | `boolean` (read-only)|                        | Whether the animation is in progress.                               |

### Methods

- `restart()` clears the screen and starts again from the first string.
- `stop()` freezes the animation and leaves the current text on screen.

The animation starts when the element is added to the page and stops when it is removed. Adding it back restarts it.

### Exports

```ts
import { TerminalText, parse } from '@vic10us/terminal-text';

parse('Hi^500~1o'); // [{ type: 'char', char: 'H' }, { type: 'char', char: 'i' }, { type: 'pause', ms: 500 }, { type: 'delete', count: 1 }, { type: 'char', char: 'o' }]
```

`TerminalText` can be subclassed. `HTMLElementTagNameMap` is extended, so `document.querySelector('terminal-text')` is typed.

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
<!-- Vue: mark it as a custom element, e.g. compilerOptions.isCustomElement: (tag) => tag === 'terminal-text' -->
<terminal-text :text="['Hello from Vue']" />
```

```svelte
<!-- Svelte -->
<terminal-text text={['Hello from Svelte']} />
```

Angular: add `CUSTOM_ELEMENTS_SCHEMA` to the component's `schemas`, then bind with `[text]="['Hello from Angular']"`.

To react to typing, listen for the events below. In React 19 use `onvalue-changed={(e) => …}`. In Vue use `@value-changed`.

## Upgrading from 3.x (Polymer)

- Polymer and the `web-animations-js` polyfill are gone. Drop any `webcomponentsjs` polyfills too.
- The `@apply` mixins `--terminal-text-text` and `--terminal-text-pre-text` are replaced by `::part(text)` and `::part(prefix)`.
- Polymer two-way binding (`value="{{output}}"`) is replaced by the read-only `value` property and the `value-changed` event.
- `terminal-text-finished` now fires after every string, not only in `preserve` mode. The new `terminal-text-done` fires when looping ends.
- When `loop` ends, the final string stays on screen instead of being erased.
- Colors now default to `currentColor` instead of black.
- `preserve` now waits `delay` ms before clearing, like the default mode, instead of clearing after `clear-delay`.
- Spaces in the text are kept as typed (`white-space: pre-wrap`). Before, runs of spaces were collapsed.
- `blink` and `show-cursor` can be turned off in HTML with `="false"`.
- The undocumented `_version` property and `callbackNext` hook are removed. Use the `terminal-text-finished` event instead.

## Development

Requires Node.js 20.19+ or 22.12+ (only for development; the published package has no Node requirement).

```sh
npm install
npm run dev        # demo and playground at http://localhost:5173 (add -- --host to reach it from other machines)
npm test           # Vitest
npm run typecheck
npm run build      # dist/: ESM + .d.ts + minified bundle
```

## Releasing

Publishing is done by GitHub Actions (`.github/workflows/publish.yml`) through npm trusted publishing, so no npm token is stored in the repo.

Trusted publishing is configured once per package on npm (package Settings → Trusted publishing, or `npm trust github @vic10us/terminal-text --repo vic10us/terminal-text --file publish.yml`). The package must already exist on npm, so the very first version is published by hand with `npm publish`.

```sh
npm version minor            # or patch / major: bumps package.json, commits, tags
git push --follow-tags
gh release create v4.1.0 --generate-notes
```

Publishing the GitHub release runs the typecheck and tests, checks that the tag matches `package.json`, and publishes to npm with provenance.

## License

MIT. See [LICENSE](LICENSE).
