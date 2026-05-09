import { Plugin, PluginKey, EditorState } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";
import { Node, Mark, Schema } from "prosemirror-model";

// ── Mark delimiter definitions ──────────────────────────
const markDelimiters: Record<string, { open: string; close: string }> = {
  strong: { open: "**", close: "**" },
  em: { open: "*", close: "*" },
  code: { open: "`", close: "`" },
  strikethrough: { open: "~~", close: "~~" },
};

// ── Block marker helpers ────────────────────────────────
function getBlockMarker(node: Node, schema: Schema): string | null {
  const { heading, blockquote, code_block } = schema.nodes;
  if (node.type === heading) return "#".repeat(node.attrs.level) + " ";
  if (node.type === blockquote) return "> ";
  if (node.type === code_block) return "```";
  return null;
}

function getListItemMarker(doc: Node, itemPos: number, schema: Schema): string | null {
  const $pos = doc.resolve(itemPos);
  const item = $pos.node();
  if (item.type !== schema.nodes.list_item) return null;
  const parentDepth = $pos.depth - 1;
  if (parentDepth < 0) return null;
  const parent = $pos.node(parentDepth);
  if (parent.type === schema.nodes.bullet_list) return "- ";
  if (parent.type === schema.nodes.ordered_list) {
    const order = (parent.attrs.order || 1) + $pos.index(parentDepth);
    return order + ". ";
  }
  return null;
}

// ── Find mark extent (text-node bounded) ────────────────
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

  // Walk left — stay within this text node
  while (from > textFrom) {
    const marks = doc.resolve(from - 1).marks();
    if (!marks.some((m) => m.type.name === markTypeName)) break;
    from--;
  }

  // Walk right — stay within this text node
  while (to < textTo) {
    const marks = doc.resolve(to).marks();
    if (!marks.some((m) => m.type.name === markTypeName)) break;
    to++;
  }

  if (from === to) return null;
  return { from, to };
}

// ── Compute decorations ─────────────────────────────────
function computeDecorations(state: EditorState): DecorationSet {
  const { selection, doc, schema } = state;
  const decos: Decoration[] = [];
  const $pos = selection.$from;

  // ── Gather marks with their resolved positions ──────────
  const seen = new Set<string>();
  const entries: { mark: Mark; pos: number }[] = [];

  function addMarks(m: readonly Mark[], pos: number) {
    for (const mark of m) {
      const key = mark.type.name + JSON.stringify(mark.attrs);
      if (!seen.has(key)) {
        seen.add(key);
        entries.push({ mark, pos });
      }
    }
  }

  addMarks($pos.marks(), $pos.pos);
  if ($pos.pos > 0) addMarks(doc.resolve($pos.pos - 1).marks(), $pos.pos - 1);
  if (selection.from !== selection.to) addMarks(selection.$to.marks(), selection.to);

  // ── Block-level decorations ───────────────────────────
  // Find the innermost textblock containing the cursor
  let innerBlockDepth = 0;
  let innerBlockStart = 0;
  let innerBlockEnd = 0;

  for (let d = $pos.depth; d >= 0; d--) {
    const node = $pos.node(d);
    if (node.isBlock && node.type !== schema.nodes.doc) {
      innerBlockDepth = d;
      innerBlockStart = $pos.start(d);
      innerBlockEnd = $pos.end(d);
      break;
    }
  }

  if (innerBlockDepth > 0) {
    // Add a node decoration to reset block styling
    decos.push(
      Decoration.node(innerBlockStart, innerBlockEnd, {
        class: "sr-block",
      }),
    );
  }

  // Walk ALL ancestors (outermost first) for block markers
  for (let d = 1; d <= $pos.depth; d++) {
    const node = $pos.node(d);
    if (!node.isBlock || node.type === schema.nodes.doc) continue;

    const blockStart = $pos.start(d);
    const marker = getBlockMarker(node, schema);
    if (marker) {
      decos.push(
        Decoration.widget(
          blockStart,
          () => {
            const span = document.createElement("span");
            span.className = "sr-marker";
            span.textContent = marker;
            return span;
          },
          { side: -1 },
        ),
      );
    }

    const itemMarker = getListItemMarker(doc, blockStart, schema);
    if (itemMarker) {
      decos.push(
        Decoration.widget(
          blockStart,
          () => {
            const span = document.createElement("span");
            span.className = "sr-marker";
            span.textContent = itemMarker;
            return span;
          },
          { side: -1 },
        ),
      );
    }
  }

  // ── Inline mark decorations ───────────────────────────
  for (const { mark, pos } of entries) {
    if (mark.type.name === "link") continue; // handled separately
    const def = markDelimiters[mark.type.name];
    if (!def) continue;

    const extent = getMarkExtent(doc, pos, mark.type.name);
    if (!extent) continue;

    // Inline decoration to neutralize mark styling
    decos.push(
      Decoration.inline(extent.from, extent.to, {
        class: "sr-inline",
        "data-mark": mark.type.name,
      }),
    );

    // Opening delimiter widget
    decos.push(
      Decoration.widget(extent.from, () => {
        const span = document.createElement("span");
        span.className = "sr-delim";
        span.textContent = def.open;
        return span;
      }),
    );

    // Closing delimiter widget
    decos.push(
      Decoration.widget(extent.to, () => {
        const span = document.createElement("span");
        span.className = "sr-delim";
        span.textContent = def.close;
        return span;
      }),
    );
  }

  // ── Link ──────────────────────────────────────────────
  for (const { mark, pos } of entries) {
    if (mark.type.name !== "link") continue;
    const extent = getMarkExtent(doc, pos, "link");
    if (!extent) continue;

    const href = mark.attrs.href || "";

    decos.push(
      Decoration.inline(extent.from, extent.to, {
        class: "sr-inline",
        "data-mark": "link",
      }),
    );

    decos.push(
      Decoration.widget(extent.from, () => {
        const span = document.createElement("span");
        span.className = "sr-delim";
        span.textContent = "[";
        return span;
      }),
    );
    decos.push(
      Decoration.widget(extent.to, () => {
        const span = document.createElement("span");
        span.className = "sr-delim";
        span.textContent = "](" + href + ")";
        return span;
      }),
    );
  }

  return DecorationSet.create(doc, decos);
}

// ── Plugin ──────────────────────────────────────────────
export const sourceRevealKey = new PluginKey<DecorationSet>("sourceReveal");

export function sourceRevealPlugin(): Plugin<DecorationSet> {
  return new Plugin<DecorationSet>({
    key: sourceRevealKey,

    state: {
      init(_config, state) {
        return computeDecorations(state);
      },
      apply(tr, old, _oldState, newState) {
        if (tr.selectionSet || tr.docChanged) {
          return computeDecorations(newState);
        }
        return old;
      },
    },

    props: {
      decorations(state) {
        return this.getState(state);
      },
    },
  });
}
