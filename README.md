# Typora Playground

A minimal [Typora](https://typora.io)-style Markdown editor built with [ProseMirror](https://prosemirror.net/) and [Vite+](https://viteplus.dev).

## Features

- **WYSIWYG editing** — Rich text editing with ProseMirror's built-in schema
- **Source mode** — Toggle between rendered preview and Markdown source (`Ctrl+/`)
- **Source reveal** — Markdown syntax characters revealed at cursor position in WYSIWYG mode
- **Markdown input rules** — Auto-formatting as you type (headings, bold, italic, links, lists, etc.)
- **Full schema** — Headings, blockquotes, code blocks, lists, images, links, strikethrough

## Quick Start

```bash
# Install dependencies
pnpm install

# Start dev server
pnpm dev

# Run tests
pnpm vitest run

# Format, lint, type-check
pnpm vp check
```

## Project Structure

```
src/
├── main.ts           # Entry point — wires up EditorView with plugins
├── schema.ts         # ProseMirror schema (nodes, marks, DOM mapping)
├── inputrules.ts     # Markdown input rules (auto-formatting on type)
├── sourcemode.ts     # Toggle between WYSIWYG and Markdown source
├── sourcereveal.ts   # Reveal markdown delimiters at cursor position
├── style.css         # Editor and source reveal styling
└── __tests__/
    └── core.test.ts  # Unit tests for schema, marks, and input rules
```

## Tech Stack

- **Editor**: [ProseMirror](https://prosemirror.net/) (model, state, view, commands, history, inputrules, markdown, etc.)
- **Build**: [Vite+](https://viteplus.dev/) (Vite, Rolldown, Oxlint, Oxfmt, Vitest)
- **Language**: TypeScript 6.0

## License

MIT
