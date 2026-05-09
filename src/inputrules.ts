import {
  inputRules,
  wrappingInputRule,
  textblockTypeInputRule,
  InputRule,
} from "prosemirror-inputrules";
import { MarkType, Schema } from "prosemirror-model";

// ── Helpers ─────────────────────────────────────────────
function markInputRule(regexp: RegExp, markType: MarkType): InputRule {
  return new InputRule(regexp, (state, match, start, end) => {
    const { tr } = state;
    const capture = match[1];
    const full = match[0];
    if (!capture) return null;

    const textStart = start + full.indexOf(capture);
    const textEnd = textStart + capture.length;

    // Delete only the delimiters, not the captured text
    if (textEnd < end) tr.delete(textEnd, end);
    if (textStart > start) tr.delete(start, textStart);
    // start/end are relative to original doc; PM maps them through the deletes
    tr.addMark(start, end, markType.create());
    tr.removeStoredMark(markType);
    return tr;
  });
}

// ── Block rules ─────────────────────────────────────────
function blockRules(schema: Schema) {
  const { heading, blockquote, code_block, bullet_list, ordered_list, horizontal_rule } =
    schema.nodes;

  return [
    // ### → heading
    textblockTypeInputRule(new RegExp("^(#{1,6})\\s$"), heading, (match) => ({
      level: match[1].length,
    })),

    // > → blockquote
    wrappingInputRule(/^\s*>\s$/, blockquote),

    // ``` → code_block
    textblockTypeInputRule(/^```$/, code_block),

    // - / * / + → bullet_list
    wrappingInputRule(/^\s*([-*+])\s$/, bullet_list),

    // 1. → ordered_list
    wrappingInputRule(
      /^(\d+)\.\s$/,
      ordered_list,
      (match) => ({ order: +match[1] }),
      (match, node) => node.childCount + node.attrs.order === +match[1],
    ),

    // --- → horizontal_rule
    new InputRule(/^---$/, (state, _match, start, end) => {
      return state.tr.replaceRangeWith(start, end, horizontal_rule.create());
    }),
  ];
}

// ── Inline rules ────────────────────────────────────────
function inlineRules(schema: Schema) {
  const { strong, em, code, strikethrough, link } = schema.marks;

  return [
    // **bold**
    markInputRule(/\*\*([^*]+)\*\*$/, strong),

    // *italic* (single *, not **)
    markInputRule(/(?<!\*)\*([^*]+)\*(?!\*)$/, em),

    // `inline code`
    markInputRule(/`([^`]+)`$/, code),

    // ~~strikethrough~~
    markInputRule(/~~([^~]+)~~$/, strikethrough),

    // [text](url)
    new InputRule(/\[([^\]]+)\]\(([^)]+)\)$/, (state, match, start, end) => {
      const [_full, text, href] = match;
      const { tr } = state;
      tr.delete(start, end);
      const linkMark = link.create({ href });
      tr.insertText(text, start);
      tr.addMark(start, start + text.length, linkMark);
      return tr;
    }),
  ];
}

// ── Plugin export ───────────────────────────────────────
export function markdownInputRules(schema: Schema) {
  return inputRules({
    rules: [...blockRules(schema), ...inlineRules(schema)],
  });
}
