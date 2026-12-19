import * as styledComponents from "styled-components";

/**
 * styled-components 5 is a CommonJS package whose `default` export is the
 * `styled` function in bundlers, but the whole `module.exports` object when
 * loaded by Node's native ESM loader. Normalise so the built ESM output also
 * loads in Node (e.g. the `rich-markdown-editor/server` entry).
 */
const candidate: any = (styledComponents as any).default;
const styled: typeof styledComponents.default =
  typeof candidate === "function" ? candidate : candidate.default;

export default styled;
