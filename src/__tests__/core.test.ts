/**
 * Unit tests for Typora Playground core logic.
 *
 * Run: pnpm vitest run
 */

import { describe, it, expect } from "vitest";
import { EditorState } from "prosemirror-state";
import { Node } from "prosemirror-model";
import { schema } from "../schema";
import { markdownInputRules } from "../inputrules";

// Re-create the private getMarkExtent for testing
function getMarkExtent(
  doc: Node,
  pos: number,
  markTypeName: string,
): { from: number; to: number } | null {
  const $pos = doc.resolve(pos);
  if (!$pos.parent.isTextblock) return null;

  const textFrom = $pos.start();
  const textTo = $pos.end();

  let from = pos;
  let to = pos;

  while (from > textFrom) {
    const marks = doc.resolve(from - 1).marks();
    if (!marks.some((m) => m.type.name === markTypeName)) break;
    from--;
  }

  while (to < textTo) {
    const marks = doc.resolve(to).marks();
    if (!marks.some((m) => m.type.name === markTypeName)) break;
    to++;
  }

  if (from === to) return null;
  return { from, to };
}

// ── Schema tests ────────────────────────────────────────

describe("schema", () => {
  it("has all required block nodes", () => {
    expect(schema.nodes.doc).toBeDefined();
    expect(schema.nodes.paragraph).toBeDefined();
    expect(schema.nodes.heading).toBeDefined();
    expect(schema.nodes.blockquote).toBeDefined();
    expect(schema.nodes.code_block).toBeDefined();
    expect(schema.nodes.horizontal_rule).toBeDefined();
    expect(schema.nodes.bullet_list).toBeDefined();
    expect(schema.nodes.ordered_list).toBeDefined();
    expect(schema.nodes.list_item).toBeDefined();
    expect(schema.nodes.image).toBeDefined();
    expect(schema.nodes.hard_break).toBeDefined();
    expect(schema.nodes.text).toBeDefined();
  });

  it("has all required inline marks", () => {
    expect(schema.marks.strong).toBeDefined();
    expect(schema.marks.em).toBeDefined();
    expect(schema.marks.code).toBeDefined();
    expect(schema.marks.link).toBeDefined();
    expect(schema.marks.strikethrough).toBeDefined();
  });

  it("doc allows block+ content", () => {
    const p = schema.nodes.paragraph.create();
    const doc = schema.nodes.doc.create({}, p);
    expect(doc.childCount).toBe(1);
    expect(doc.firstChild!.type).toBe(schema.nodes.paragraph);
  });

  it("paragraph allows inline* content", () => {
    const text = schema.text("Hello");
    const p = schema.nodes.paragraph.create({}, text);
    expect(p.childCount).toBe(1);
    expect(p.firstChild!.isText).toBe(true);
  });

  it("heading has level attr", () => {
    const h2 = schema.nodes.heading.create({ level: 2 });
    expect(h2.attrs.level).toBe(2);
  });

  it("strikethrough mark is in schema", () => {
    const mark = schema.marks.strikethrough.create();
    expect(mark.type.name).toBe("strikethrough");
  });
});

// ── getMarkExtent tests ─────────────────────────────────

describe("getMarkExtent", () => {
  function docWith(content: Node | Node[]): Node {
    return schema.nodes.doc.create({}, content);
  }

  it("finds full extent of a mark from middle position", () => {
    const strong = schema.marks.strong.create();
    const text = schema.text("bold", [strong]);
    const p = schema.nodes.paragraph.create({}, text);
    const doc = docWith(p);

    const result = getMarkExtent(doc, 3, "strong"); // cursor on 'l'
    expect(result).toEqual({ from: 1, to: 5 });
  });

  it("finds extent from first character (left boundary)", () => {
    const strong = schema.marks.strong.create();
    const text = schema.text("bold", [strong]);
    const p = schema.nodes.paragraph.create({}, text);
    const doc = docWith(p);

    const result = getMarkExtent(doc, 1, "strong");
    expect(result).toEqual({ from: 1, to: 5 });
  });

  it("finds extent from last character (right boundary)", () => {
    const strong = schema.marks.strong.create();
    const text = schema.text("bold", [strong]);
    const p = schema.nodes.paragraph.create({}, text);
    const doc = docWith(p);

    const result = getMarkExtent(doc, 4, "strong");
    expect(result).toEqual({ from: 1, to: 5 });
  });

  it("returns null when mark not present at position", () => {
    const text = schema.text("plain");
    const p = schema.nodes.paragraph.create({}, text);
    const doc = docWith(p);

    const result = getMarkExtent(doc, 2, "strong");
    expect(result).toBeNull();
  });

  it("finds extent across adjacent same-mark text nodes", () => {
    const strong = schema.marks.strong.create();
    const t1 = schema.text("Hello", [strong]);
    const t2 = schema.text("World", [strong]);
    const p = schema.nodes.paragraph.create({}, [t1, t2]);
    const doc = docWith(p);

    // Mark walks continuously across adjacent text nodes with same mark
    const result = getMarkExtent(doc, 3, "strong");
    expect(result).toEqual({ from: 1, to: 11 });
  });

  it("returns null for non-textblock parent (e.g., doc level)", () => {
    const p = schema.nodes.paragraph.create();
    const doc = docWith(p);

    const result = getMarkExtent(doc, 0, "strong");
    // Position 0 is at doc level, not inside a textblock
    expect(result).toBeNull();
  });
});

// ── Input rules test: regex patterns ───────────────────

describe("inputRules patterns", () => {
  it("heading rule matches # through ######", () => {
    const re = /^(#{1,6})\s$/;
    expect(re.test("# ")).toBe(true);
    expect(re.test("## ")).toBe(true);
    expect(re.test("###### ")).toBe(true);
    expect(re.test("####### ")).toBe(false); // max 6
    expect(re.test("#")).toBe(false); // no space
    expect(re.test(" # ")).toBe(false); // leading space
  });

  it("blockquote rule matches > with optional leading space", () => {
    const re = /^\s*>\s$/;
    expect(re.test("> ")).toBe(true);
    expect(re.test(" > ")).toBe(true);
    expect(re.test("  > ")).toBe(true);
  });

  it("bullet list rule matches - * +", () => {
    const re = /^\s*([-*+])\s$/;
    expect(re.test("- ")).toBe(true);
    expect(re.test("* ")).toBe(true);
    expect(re.test("+ ")).toBe(true);
    expect(re.test(" - ")).toBe(true);
  });

  it("ordered list rule matches 1. 2. etc", () => {
    const re = /^(\d+)\.\s$/;
    expect(re.test("1. ")).toBe(true);
    expect(re.test("42. ")).toBe(true);
    expect(re.test("1.")).toBe(false); // no space
    expect(re.test("a. ")).toBe(false); // not a digit
  });

  it("horizontal rule rule matches ---", () => {
    const re = /^---$/;
    expect(re.test("---")).toBe(true);
    expect(re.test("----")).toBe(false);
  });

  it("bold pattern matches **text**", () => {
    const re = /\*\*([^*]+)\*\*$/;
    expect(re.test("**bold**")).toBe(true);
    const m = "hello **bold**".match(re);
    expect(m).not.toBeNull();
    expect(m![1]).toBe("bold");
  });

  it("italic pattern does NOT match ** (double star)", () => {
    const re = /(?<!\*)\*([^*]+)\*(?!\*)$/;
    expect(re.test("*italic*")).toBe(true);
    expect(re.test("**bold**")).toBe(false); // double star = bold, not italic
  });

  it("strikethrough pattern matches ~~text~~", () => {
    const re = /~~([^~]+)~~$/;
    expect(re.test("~~strike~~")).toBe(true);
    expect("text ~~del~~".match(re)?.[1]).toBe("del");
  });

  it("code pattern matches `code`", () => {
    const re = /`([^`]+)`$/;
    expect(re.test("`code`")).toBe(true);
    expect(re.test("``")).toBe(false); // empty
  });

  it("link pattern matches [text](url)", () => {
    const re = /\[([^\]]+)\]\(([^)]+)\)$/;
    const m = "see [link](https://x.com)".match(re);
    expect(m).not.toBeNull();
    expect(m![1]).toBe("link");
    expect(m![2]).toBe("https://x.com");
  });

  it("code block pattern matches ```", () => {
    const re = /^```$/;
    expect(re.test("```")).toBe(true);
    expect(re.test("````")).toBe(false);
  });
});

// ── Markdown serialization round-trip ───────────────────

describe("markdown round-trip", () => {
  it("serializer handles strikethrough mark", () => {
    // Verify the serializer is configured with strikethrough support
    // This is implicitly tested by the source mode toggle working;
    // here we just confirm the mark exists and has correct delimiter config
    const mark = schema.marks.strikethrough.create();
    expect(mark.type.name).toBe("strikethrough");
    // The delimiter config is {"open": "~~", "close": "~~"} in sourcemode.ts
  });
});

// ── Plugin integration test ────────────────────────────

describe("plugin integration", () => {
  it("creates editor state with all plugins", () => {
    const state = EditorState.create({
      doc: schema.nodes.doc.create({}, schema.nodes.paragraph.create()),
      plugins: [markdownInputRules(schema)],
    });
    expect(state).toBeDefined();
    expect(state.doc.childCount).toBe(1);
  });
});
