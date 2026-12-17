const xss = require('xss');

const ALLOWED_TAGS = {
  h1: [],
  h2: [],
  h3: [],
  h4: [],
  p: [],
  br: [],
  strong: [],
  b: [],
  em: [],
  i: [],
  u: [],
  s: [],
  strike: [],
  ul: [],
  ol: [],
  li: [],
  blockquote: [],
  pre: ['class'],
  code: ['class'],
  span: ['class'],
  hr: [],
  a: ['href', 'title', 'target', 'rel'],
  img: ['src', 'alt', 'title', 'width', 'height']
};

const blogSanitizer = new xss.FilterXSS({
  whiteList: ALLOWED_TAGS,
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style', 'iframe', 'object', 'embed'],
  onTagAttr: (tag, name, value) => {
    if (tag === 'a' && name === 'href') {
      const trimmed = value.trim();
      if (!/^(https?:\/\/|mailto:)/i.test(trimmed)) {
        return '';
      }
      return `href="${xss.escapeAttrValue(trimmed)}" target="_blank" rel="noopener noreferrer nofollow"`;
    }
    if (tag === 'img' && name === 'src') {
      const trimmed = value.trim();
      if (!/^(https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(trimmed)) {
        return '';
      }
      return `src="${xss.escapeAttrValue(trimmed)}"`;
    }
    return undefined;
  }
});

const sanitizeBlogHtml = (dirtyHtml = '') => blogSanitizer.process(String(dirtyHtml || ''));

const stripHtml = (html = '') =>
  String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const calculateReadingTime = (html = '') => {
  const plainText = stripHtml(html);
  const words = plainText ? plainText.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 200));
};

module.exports = {
  sanitizeBlogHtml,
  stripHtml,
  calculateReadingTime
};
