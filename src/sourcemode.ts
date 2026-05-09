import { Plugin, PluginKey, EditorState } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import {
  MarkdownSerializer,
  MarkdownParser,
  defaultMarkdownSerializer,
  defaultMarkdownParser,
} from "prosemirror-markdown";
import type { Schema } from "prosemirror-model";

// ── Serializer (lazy init with schema) ───────────────────
let _serializer: MarkdownSerializer | null = null;
let _parser: MarkdownParser | null = null;

function getSerializer(_schema: Schema): MarkdownSerializer {
  if (!_serializer) {
    _serializer = new MarkdownSerializer(defaultMarkdownSerializer.nodes, {
      ...defaultMarkdownSerializer.marks,
      strikethrough: {
        open: "~~",
        close: "~~",
        mixable: true,
        expelEnclosingWhitespace: true,
      },
    });
  }
  return _serializer;
}

function getParser(schema: Schema): MarkdownParser {
  if (!_parser) {
    _parser = new MarkdownParser(
      schema,
      defaultMarkdownParser.tokenizer,
      defaultMarkdownParser.tokens,
    );
  }
  return _parser;
}

// ── DOM helpers ─────────────────────────────────────────
function createSourceView(view: EditorView) {
  const textarea = document.createElement("textarea");
  textarea.spellcheck = false;
  textarea.style.cssText = `
    display: none;
    width: 100%;
    min-height: 100vh;
    padding: 2rem 1rem;
    border: none;
    outline: none;
    resize: none;
    font-family: ui-monospace, Consolas, monospace;
    font-size: 15px;
    line-height: 1.7;
    background: transparent;
    tab-size: 2;
  `;
  view.dom.parentElement!.appendChild(textarea);
  return textarea;
}

// ── Plugin ──────────────────────────────────────────────
export const sourceModeKey = new PluginKey<boolean>("sourceMode");

export function sourceModePlugin(): Plugin<boolean> {
  let textarea: HTMLTextAreaElement | null = null;
  let active = false;

  return new Plugin<boolean>({
    key: sourceModeKey,

    state: {
      init: () => false,
      apply(tr, value) {
        const meta = tr.getMeta(sourceModeKey);
        return meta !== undefined ? meta : value;
      },
    },

    view(editorView) {
      textarea = createSourceView(editorView);

      // Live-sync source → preview while in source mode
      textarea.addEventListener("input", () => {
        if (!active) return;
        const doc = getParser(editorView.state.schema).parse(textarea!.value);
        if (!doc) return;
        editorView.updateState(EditorState.create({ doc, plugins: editorView.state.plugins }));
      });

      return {
        update(view) {
          const src = sourceModeKey.getState(view.state);
          if (src === undefined || src === active) return;
          active = src;

          if (src) {
            const md = getSerializer(view.state.schema).serialize(view.state.doc);
            textarea!.value = md + "\n";
            textarea!.style.display = "block";
            view.dom.style.display = "none";
            textarea!.focus();
            textarea!.setSelectionRange(textarea!.value.length, textarea!.value.length);
          } else {
            textarea!.style.display = "none";
            view.dom.style.display = "";
            view.focus();
          }
        },
        destroy() {
          textarea?.remove();
        },
      };
    },
  });
}

// ── Toggle command ──────────────────────────────────────
export function toggleSourceMode(view: EditorView) {
  const current = sourceModeKey.getState(view.state);
  view.dispatch(view.state.tr.setMeta(sourceModeKey, !current));
}
