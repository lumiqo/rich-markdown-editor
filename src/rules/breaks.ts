import MarkdownIt from "markdown-it";
import Token from "markdown-it/lib/token.mjs";

/**
 * The editor persists empty paragraphs as a line containing a single
 * backslash ("\"), so that vertical space survives a round trip even though
 * Markdown normally collapses blank lines.
 *
 * This rule turns such marker lines into empty paragraphs. A backslash is only
 * treated as a marker when it is the whole line - hard breaks inside running
 * text ("line one\\\nline two" or two trailing spaces) are left alone and parsed
 * as a real `br` node, so no text is lost.
 */
function isMarker(token: Token | undefined, prev?: Token, next?: Token) {
  if (!token) return false;
  const atLineStart =
    !prev || prev.type === "softbreak" || prev.type === "hardbreak";

  // "\\" followed by a newline is parsed by markdown-it as a hard break
  if (token.type === "hardbreak") return atLineStart;

  return (
    token.type === "text" &&
    token.content === "\\" &&
    atLineStart &&
    (!next || next.type === "softbreak")
  );
}

function paragraph(Token_: typeof Token, children: Token[]): Token[] {
  const open = new Token_("paragraph_open", "p", 1);

  const inline = new Token_("inline", "", 0);
  inline.level = 1;
  inline.content = "";
  inline.children = children;

  const close = new Token_("paragraph_close", "p", -1);
  return [open, inline, close];
}

export default function markdownBreakToParagraphs(md: MarkdownIt) {
  // insert a new rule after the "inline" rules are parsed
  md.core.ruler.after("inline", "breaks", state => {
    const tokens = state.tokens;

    // work backwards through the tokens so that splicing keeps indexes valid
    for (let i = tokens.length - 1; i > 0; i--) {
      const token = tokens[i];
      const children = token.children || [];

      if (
        token.type !== "inline" ||
        tokens[i - 1].type !== "paragraph_open" ||
        !children.some((child, index) =>
          isMarker(child, children[index - 1], children[index + 1])
        )
      ) {
        continue;
      }

      const nodes: Token[] = [];
      let segment: Token[] = [];

      const flush = () => {
        // drop the line breaks that separated the segment from a marker
        const isBreak = (t?: Token) =>
          t?.type === "softbreak" || t?.type === "hardbreak";
        while (isBreak(segment[0])) segment.shift();
        while (isBreak(segment[segment.length - 1])) segment.pop();
        if (segment.length) nodes.push(...paragraph(state.Token, segment));
        segment = [];
      };

      children.forEach((child, index) => {
        if (isMarker(child, children[index - 1], children[index + 1])) {
          flush();
          const text = new state.Token("text", "", 0);
          text.content = "";
          nodes.push(...paragraph(state.Token, [text]));
        } else {
          segment.push(child);
        }
      });
      flush();

      tokens.splice(i - 1, 3, ...nodes);
    }

    return false;
  });
}
