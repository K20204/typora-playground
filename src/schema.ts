import { Schema, type DOMOutputSpec, type Node as PMNode, type Mark } from "prosemirror-model";

// ── Marks (inline styles) ──────────────────────────────
const marks = {
  strong: {
    parseDOM: [{ tag: "strong" }, { tag: "b" }],
    toDOM: () => ["strong", 0] as DOMOutputSpec,
  },
  em: {
    parseDOM: [{ tag: "em" }, { tag: "i" }],
    toDOM: () => ["em", 0] as DOMOutputSpec,
  },
  code: {
    parseDOM: [{ tag: "code" }],
    toDOM: () => ["code", 0] as DOMOutputSpec,
  },
  link: {
    attrs: { href: { default: "" } },
    inclusive: false,
    parseDOM: [{ tag: "a[href]", getAttrs: (el: Element) => ({ href: el.getAttribute("href") }) }],
    toDOM: (mark: Mark) => ["a", { href: mark.attrs.href }, 0] as DOMOutputSpec,
  },
  strikethrough: {
    parseDOM: [{ tag: "s" }, { tag: "del" }],
    toDOM: () => ["s", 0] as DOMOutputSpec,
  },
};

// ── Nodes ──────────────────────────────────────────────
const nodes = {
  // Document root
  doc: {
    content: "block+",
  },

  // Paragraph
  paragraph: {
    content: "inline*",
    group: "block",
    parseDOM: [{ tag: "p" }],
    toDOM: () => ["p", 0] as DOMOutputSpec,
  },

  // Heading: h1-h6
  heading: {
    attrs: { level: { default: 1 } },
    content: "inline*",
    group: "block",
    defining: true,
    parseDOM: [1, 2, 3, 4, 5, 6].map((n) => ({ tag: `h${n}`, attrs: { level: n } })),
    toDOM: (node: PMNode) => [`h${node.attrs.level}`, 0] as DOMOutputSpec,
  },

  // Blockquote
  blockquote: {
    content: "block+",
    group: "block",
    parseDOM: [{ tag: "blockquote" }],
    toDOM: () => ["blockquote", 0] as DOMOutputSpec,
  },

  // Code block
  code_block: {
    content: "text*",
    group: "block",
    code: true,
    parseDOM: [{ tag: "pre", preserveWhitespace: "full" as const }],
    toDOM: () => ["pre", ["code", 0]] as DOMOutputSpec,
  },

  // Horizontal rule
  horizontal_rule: {
    group: "block",
    parseDOM: [{ tag: "hr" }],
    toDOM: () => ["hr"] as DOMOutputSpec,
  },

  // Bullet list
  bullet_list: {
    content: "list_item+",
    group: "block",
    parseDOM: [{ tag: "ul" }],
    toDOM: () => ["ul", 0] as DOMOutputSpec,
  },

  // Ordered list
  ordered_list: {
    attrs: { order: { default: 1 } },
    content: "list_item+",
    group: "block",
    parseDOM: [
      { tag: "ol", getAttrs: (el: Element) => ({ order: +(el.getAttribute("start") || 1) }) },
    ],
    toDOM: (node: PMNode) => ["ol", { start: node.attrs.order }, 0] as DOMOutputSpec,
  },

  // List item
  list_item: {
    content: "block+",
    parseDOM: [{ tag: "li" }],
    toDOM: () => ["li", 0] as DOMOutputSpec,
  },

  // Inline image
  image: {
    inline: true,
    group: "inline",
    attrs: { src: { default: "" }, alt: { default: "" }, title: { default: "" } },
    parseDOM: [
      {
        tag: "img[src]",
        getAttrs: (el: Element) => ({
          src: el.getAttribute("src"),
          alt: el.getAttribute("alt"),
          title: el.getAttribute("title"),
        }),
      },
    ],
    toDOM: (node: PMNode) =>
      [
        "img",
        { src: node.attrs.src, alt: node.attrs.alt, title: node.attrs.title },
      ] as DOMOutputSpec,
  },

  // Hard break
  hard_break: {
    inline: true,
    group: "inline",
    selectable: false,
    parseDOM: [{ tag: "br" }],
    toDOM: () => ["br"] as DOMOutputSpec,
  },

  // Text (required)
  text: {
    group: "inline",
  },
};

export const schema = new Schema({ nodes, marks });
export type SchemaType = typeof schema;
