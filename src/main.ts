import { EditorState } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { DOMParser } from "prosemirror-model";
import { keymap } from "prosemirror-keymap";
import { baseKeymap } from "prosemirror-commands";
import { history } from "prosemirror-history";
import { dropCursor } from "prosemirror-dropcursor";
import { gapCursor } from "prosemirror-gapcursor";
import { menuBar } from "prosemirror-menu";
import { buildMenuItems } from "prosemirror-example-setup";
import { schema } from "./schema";
import { markdownInputRules } from "./inputrules";
import { sourceModePlugin, toggleSourceMode } from "./sourcemode";
import { sourceRevealPlugin } from "./sourcereveal";

import "./style.css";
import "prosemirror-view/style/prosemirror.css";
import "prosemirror-menu/style/menu.css";

const view = new EditorView(document.querySelector<HTMLElement>("#app")!, {
  state: EditorState.create({
    doc: DOMParser.fromSchema(schema).parse(document.querySelector("#content")!),
    plugins: [
      keymap(baseKeymap),
      keymap({
        "Mod-/": () => {
          toggleSourceMode(view);
          return true;
        },
      }),
      history(),
      dropCursor(),
      gapCursor(),
      menuBar({ content: buildMenuItems(schema).fullMenu }),
      markdownInputRules(schema),
      sourceRevealPlugin(),
      sourceModePlugin(),
    ],
  }),
});
