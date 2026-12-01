# lexical-editor-wrapper

A React + TypeScript wrapper around Meta's Lexical editor that accepts **HTML or Markdown**
input and exposes both formats on every change — built for content-editor workflows.

## Quick start

```bash
npm install
npm run dev
```

## Usage

```tsx
import { Editor } from './editor';

// Markdown in:
<Editor initialContent={{ format: 'markdown', value: '## Hello

Some **markdown**.' }} />

// HTML in (auto-detected by a leading '<', or pinned with initialFormat):
<Editor initialContent="<h2>Hello</h2><p>Some <b>HTML</b>.</p>" />

// Get both formats out:
<Editor
  onChange={({ html, markdown, text }) => saveToDatabase(html, markdown)}
/>
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `initialContent` | `string \| { format, value }` | — | Initial document as HTML or Markdown. |
| `initialFormat` | `'html' \| 'markdown'` | `'html'` | Format used for plain strings that don't start with `<`. |
| `onChange` | `(payload: { html, markdown, text }) => void` | — | Debounced serialization of the current document. |
| `placeholder` | `string` | `'Start writing…'` | Placeholder text. |
| `editable` | `boolean` | `true` | Toggle read-only mode. |
| `defaultMode` | `'rich' \| 'markdown'` | `'rich'` | Mode the editor opens in. |
| `debounceMs` | `number` | `300` | Debounce for `onChange` and source-mode sync. |
| `allowModeSwitch` | `boolean` | `true` | Show the Rich text / Markdown toggle in the toolbar. |

## Notes and next steps

- **Sanitize untrusted HTML** before passing it to `initialContent` (e.g. with DOMPurify). `DOMParser` does not strip scripts.
- The wrapper is pre-1.0 like Lexical itself — pin versions and expect breaking changes.
- Natural next features: `setContent()` imperative API, image upload plugin, tables (`@lexical/table`), `@lexical/markdown` custom transformers, HTML `whitespace` handling options.
