# Modernization notes (12.0.0)

Tested stack: React / React DOM 19.3.1, TypeScript 5.9.3, `@types/react` 19.2.14, Vite 7.3.8, Node 24.

## Intentional compatibility changes

- **React 19 only.** Peer dependencies are `react`/`react-dom` `^19` and `styled-components` `^5.3.11`. React 16/17 are no longer supported (`ReactDOM.render` is gone).
- **Node views are React portals.** `ComponentView` registers its element with the `Editor` component (`setNodeViewPortal` / `removeNodeViewPortal`), which renders them with `createPortal`. They share the host React tree and are cleaned up when the editor unmounts. Static icons in the Notice node and the block-menu trigger button use `renderToStaticMarkup` (no secondary roots).
- **The editor destroys its ProseMirror view on unmount** (previously leaked) and works under `React.StrictMode`.
- **`react-portal` and `react-medium-image-zoom` were removed.** Replaced by an internal `Portal` and a small `ImageZoom` (click to open a full-window overlay; Esc, click or scroll closes). The zoom animation of the old library is not reproduced.
- **`prosemirror-utils` was removed.** The helpers the editor needs live in `src/lib/prosemirrorUtils.ts` (built on `prosemirror-tables` 1.8). "Add row" on the header row now uses the first body row as the template (same visible result as before).
- **ProseMirror** is on current releases (view 1.44, model 1.25, state 1.4, transform 1.13, tables 1.8, markdown 1.14) with a single instance of each. Their own typings replace `@types/prosemirror-*`.
- **markdown-it 14, markdown-it-emoji 3, markdown-it-container 4, gemoji 8, refractor 5, outline-icons 4**. `refractor` is ESM-only; the CJS build `require()`s it, which needs Node >= 20.19 (consumers using bundlers are unaffected).
- **Packaging.** `exports` map with ESM (`dist/index.js`) and CJS (`dist/index.cjs`) builds plus `./server`; only `dist` is published. `typings` became `types`.
- **Tooling.** yarn/yarn.lock -> npm/package-lock.json; jest -> vitest; storybook removed (use the demo app); eslint 9 flat config.

## Markdown behaviour changes

- **Hard breaks no longer corrupt text.** `line one  \nline two` / `a\` + newline + `b` used to be turned into an empty paragraph followed by concatenated text. They now parse to a real `br` node and serialize as a CommonMark backslash break (`line one\` newline `line two`).
- **Empty paragraphs** are written as a line containing only `\`, separated by blank lines (`a\n\n\\\n\nb`), so adjacent empty paragraphs are no longer merged. The older output form (`\` directly followed by text) is still read correctly.
- The empty paragraph the trailing-node plugin keeps at the end of the document is no longer persisted by `value()`.
- Hard breaks in table cells serialize as `\n` without padding spaces (the old output grew by two spaces on every round trip).
- `data:image/svg+xml` URIs are accepted as inline image sources only. Links and reference definitions keep markdown-it's default validation, because an opened SVG document can run scripts.
- The code block language menu resolves fence aliases (`js`, `ts`, `sh`, `yml`, `py`, …) to their language and lists unrecognised languages (e.g. `mermaid`) by name instead of showing "None". The fence info string is kept as written.
