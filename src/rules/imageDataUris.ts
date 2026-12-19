import MarkdownIt from "markdown-it";

// markdown-it only allows a few raster image types as data: URIs. SVG used as
// an <img> source cannot run scripts, so `data:image/svg+xml` is allowed too.
const SVG_DATA_URI = /^data:image\/svg\+xml[;,]/i;

export default function imageDataUris(md: MarkdownIt) {
  const validateLink = md.validateLink;
  md.validateLink = url => SVG_DATA_URI.test(url.trim()) || validateLink(url);
}
