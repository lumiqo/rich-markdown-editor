import MarkdownIt from "markdown-it";

// markdown-it only allows a few raster image types as data: URIs. SVG used as
// an <img> source cannot run scripts, so `data:image/svg+xml` is allowed for
// images only. Links keep markdown-it's default validation, because opening an
// SVG document can run scripts.
const SVG_DATA_URI = /^data:image\/svg\+xml[;,]/i;

export default function imageDataUris(md: MarkdownIt) {
  const rules = (md.inline.ruler as any).__rules__ as {
    name: string;
    fn: (state: any, silent: boolean) => boolean;
  }[];
  const image = rules.find(rule => rule.name === "image");
  if (!image || (image.fn as any).allowsSvgDataUris) return;

  const parseImage = image.fn;
  const parse = (state, silent: boolean) => {
    const validateLink = state.md.validateLink;
    state.md.validateLink = (url: string) =>
      SVG_DATA_URI.test(url.trim()) || validateLink(url);
    try {
      return parseImage(state, silent);
    } finally {
      state.md.validateLink = validateLink;
    }
  };
  parse.allowsSvgDataUris = true;
  md.inline.ruler.at("image", parse);
}
