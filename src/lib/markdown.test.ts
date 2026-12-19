import { parser, serializer, renderToHtml } from "../server";

const roundTrip = (markdown: string) =>
  serializer.serialize(parser.parse(markdown));

describe("hard breaks", () => {
  test("two trailing spaces keep both lines (regression: text corruption)", () => {
    expect(roundTrip("line one  \nline two\n")).toBe("line one\\\nline two");
  });

  test("backslash hard break keeps both lines", () => {
    expect(roundTrip("a\\\nb\n")).toBe("a\\\nb");
  });

  test("marks around a hard break are preserved", () => {
    expect(roundTrip("a *b* c\\\nd **e**\n")).toBe("a *b* c\\\nd **e**");
  });

  test("hard break renders as <br>", () => {
    expect(renderToHtml("a\\\nb")).toContain("<br");
  });

  test("hard break in a table cell is stable", () => {
    const once = roundTrip("| A | B |\n|---|---|\n| x \\n y | 2 |\n");
    expect(once).toContain("x \\n y");
    expect(roundTrip(once)).toBe(once);
  });
});

describe("empty paragraphs", () => {
  test("a single empty paragraph survives", () => {
    expect(roundTrip("a\n\n\\\n\nb\n")).toBe("a\n\n\\\n\nb");
  });

  test("adjacent empty paragraphs are not merged", () => {
    expect(roundTrip("a\n\n\\\n\n\\\n\nb\n")).toBe("a\n\n\\\n\n\\\n\nb");
  });

  test("legacy output (marker directly before text) is still understood", () => {
    expect(roundTrip("a\n\n\\\nb")).toBe("a\n\n\\\n\nb");
  });

  test("empty paragraph between list items stays between blocks", () => {
    expect(roundTrip("para\n\n* a\n\n\\\n\n* b\n")).toBe(
      "para\n\n* a\n\n\\\n\n* b"
    );
  });

  test("serialisation is idempotent", () => {
    const once = roundTrip("a\n\n\\\n\n\\\n\nb\n\n\\\n");
    expect(roundTrip(once)).toBe(once);
  });
});

describe("general round trips", () => {
  const cases: Record<string, string> = {
    heading: "# H1\n\n## H2",
    emphasis: "**b** *i* ~~s~~ ==h== `c`",
    link: "[text](https://example.com)",
    bullets: "* a\n* b\n  * nested",
    ordered: "1. a\n2. b",
    tasks: "- [x] done\n- [ ] open",
    fence: "```js\nconst a = 1;\n```",
    quote: "> quote",
    escapes: "1\\. not a list \\* not a bullet",
  };

  test.each(Object.entries(cases))("%s is stable", (_name, markdown) => {
    const once = roundTrip(markdown);
    expect(roundTrip(once)).toBe(once);
  });
});

describe("images", () => {
  test("svg data URIs are recognised as images", () => {
    const src = "data:image/svg+xml;utf8,%3Csvg%2F%3E";
    expect(roundTrip(`![alt](${src})`)).toContain(`![alt](${src})`);
    expect(renderToHtml(`![alt](${src})`)).toContain("<img");
  });

  test("javascript: URLs are still rejected", () => {
    expect(renderToHtml("![alt](javascript:alert(1))")).not.toContain("<img");
  });

  test("svg data URIs are not accepted as links", () => {
    const src = "data:image/svg+xml,%3Csvg%20onload=%22alert(1)%22%2F%3E";
    const doc = parser.parse(`[click](${src})`).toJSON();
    expect(JSON.stringify(doc)).not.toContain('"type":"link"');
    expect(renderToHtml(`[click](${src})`)).not.toContain("<a");
  });

  test("reference definitions do not accept svg data URIs", () => {
    // A definition can be shared by images and links, so it stays rejected.
    const src = "data:image/svg+xml;utf8,%3Csvg%2F%3E";
    const html = renderToHtml(`![alt][img] and [link][img]\n\n[img]: ${src}`);
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<a");
  });
});
