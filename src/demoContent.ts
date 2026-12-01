export const demoMarkdown = `# Welcome to Lexical Editor

This demo shows **Markdown** and *HTML* content accommodation with live serialization.

## Key Features

- Switch between **Rich text** and **Markdown** source modes in the toolbar
- Format text with **bold**, *italic*, ~~strikethrough~~, and \`inline code\`
- Create [hyperlinks](https://lexical.dev) and structured lists

> Tip: Edit in either Rich text or Markdown mode and watch the HTML, Markdown, and plain text outputs update automatically.

### Numbered Checklist

1. Load a Markdown or HTML document
2. Edit visually or in Markdown source
3. Preview the rendered HTML or copy the serialized output
`;

export const demoHtml = `<h1>HTML Content Accommodation</h1>
<p>This document was loaded directly from an <strong>HTML string</strong> using <code>DOMParser</code> and <code>$generateNodesFromDOM</code>.</p>
<h2>Supported Elements</h2>
<ul>
  <li>Rich formatting: <b>bold</b>, <i>italic</i>, <u>underline</u>, and <s>strikethrough</s></li>
  <li>Links such as <a href="https://lexical.dev">Lexical Documentation</a></li>
  <li>Blockquotes and structured headings</li>
</ul>
<blockquote>You can switch to <b>Markdown</b> mode in the toolbar to inspect or edit this HTML-loaded document as Markdown.</blockquote>
<ol>
  <li>Inspect the live <b>Rendered HTML</b> preview below</li>
  <li>Switch tabs to compare <b>HTML</b>, <b>Markdown</b>, and <b>Plain Text</b></li>
</ol>`;

export const demoMixed = `###header <h1>another header</h1>

This paragraph mixes **Markdown bold**, *Markdown italic*, and <u>HTML underline</u> with <a href="https://lexical.dev">an HTML link</a>.

<blockquote>HTML blockquote containing **Markdown bold** and \`inline code\`</blockquote>

- Markdown list item with <b>HTML bold</b>
- Another item with ~~strikethrough~~

<p>HTML paragraph followed by a Markdown horizontal rule:</p>

---

\`\`\`html
<h1>Code blocks stay literal</h1>
\`\`\`
`;
