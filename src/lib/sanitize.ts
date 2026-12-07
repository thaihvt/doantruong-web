import "server-only";
import sanitizeHtml from "sanitize-html";

export function cleanHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "h1", "h2", "h3", "figure", "figcaption", "span", "u", "s", "iframe"]),
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height", "style"],
      iframe: ["src", "width", "height", "allowfullscreen", "frameborder"],
      "*": ["style", "class"],
    },
    allowedStyles: { "*": { "text-align": [/^(left|right|center|justify)$/], width: [/^\d+(px|%)$/] } },
    allowedSchemes: ["http", "https", "mailto", "data"],
    allowedSchemesByTag: { img: ["http", "https", "data"] },
    allowedIframeHostnames: ["www.youtube.com", "www.facebook.com", "www.google.com"],
    transformTags: { a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }) },
  });
}

export function textSummary(html: string, len = 200) {
  const t = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
  return t.length > len ? `${t.slice(0, len).replace(/\s\S*$/, "")}…` : t;
}
