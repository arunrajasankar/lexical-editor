import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $isDecoratorNode,
  $isElementNode,
  $isParagraphNode,
  $isTextNode,
  isBlockDomNode,
  isHTMLElement,
  type LexicalEditor,
  type LexicalNode,
  type TextNode,
} from 'lexical';
import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
  $generateNodesFromMarkdownString,
  TEXT_FORMAT_TRANSFORMERS,
  TEXT_MATCH_TRANSFORMERS,
  TRANSFORMERS,
  type Transformer,
} from '@lexical/markdown';
import { $generateHtmlFromNodes, $generateNodesFromDOM } from '@lexical/html';
import { DEFAULT_TRANSFORMERS } from '@lexical/react/LexicalMarkdownShortcutPlugin';
import { $isCodeNode } from '@lexical/code';
import type { ContentFormat, EditorChangePayload, EditorContent } from './types';

const INLINE_MARKDOWN_TRANSFORMERS: Transformer[] = [
  ...TEXT_FORMAT_TRANSFORMERS,
  ...TEXT_MATCH_TRANSFORMERS,
];

const INLINE_MARKDOWN_HINT_RE = /[*_~`[\]=]/;
const CODE_PLACEHOLDER_PREFIX = '\uE000CODE_';
const HTML_PLACEHOLDER_PREFIX = '\uE001HTML_';
const PLACEHOLDER_SUFFIX = '\uE002';
const HTML_PLACEHOLDER_RE = /\uE001HTML_(\d+)\uE002/g;
const CODE_PLACEHOLDER_RE = /\uE000CODE_(\d+)\uE002/g;
const TRANSPARENT_CONTAINER_TAGS = new Set(['DIV', 'SECTION', 'ARTICLE', 'MAIN']);

/** Normalize an EditorContent prop into an explicit { format, value } pair. */
export function resolveContent(
  content: EditorContent,
  fallbackFormat: ContentFormat,
): { format: ContentFormat; value: string } {
  if (typeof content === 'object') return { format: content.format, value: content.value };
  const trimmed = content.trimStart();
  const format: ContentFormat = trimmed.startsWith('<') ? 'html' : fallbackFormat;
  return { format, value: content };
}

/**
 * Protect fenced code blocks and inline code spans with private-use placeholders
 * so HTML parsing does not interpret code examples as live DOM elements.
 */
function protectMarkdownCode(input: string): { masked: string; snippets: string[] } {
  const snippets: string[] = [];
  const stash = (raw: string): string => {
    const id = snippets.length;
    snippets.push(raw);
    return `${CODE_PLACEHOLDER_PREFIX}${id}${PLACEHOLDER_SUFFIX}`;
  };

  let out = '';
  let i = 0;
  const len = input.length;

  while (i < len) {
    const atLineStart = i === 0 || input[i - 1] === '\n';
    if (atLineStart) {
      const rest = input.slice(i);
      const fenceMatch = rest.match(/^[ \t]*(`{3,}|~{3,})/);
      if (fenceMatch) {
        const fenceChar = fenceMatch[1][0];
        const fenceLen = fenceMatch[1].length;
        const firstNewline = input.indexOf('\n', i);
        if (firstNewline !== -1) {
          let searchPos = firstNewline + 1;
          let closeEnd = -1;
          while (searchPos <= len) {
            const lineEnd = input.indexOf('\n', searchPos);
            const endIdx = lineEnd === -1 ? len : lineEnd;
            const line = input.slice(searchPos, endIdx);
            const closeRe = new RegExp(`^[ \\t]*${fenceChar}{${fenceLen},}[ \\t]*$`);
            if (closeRe.test(line)) {
              closeEnd = lineEnd === -1 ? len : lineEnd + 1;
              break;
            }
            if (lineEnd === -1) break;
            searchPos = lineEnd + 1;
          }
          if (closeEnd !== -1) {
            out += stash(input.slice(i, closeEnd));
            i = closeEnd;
            continue;
          }
        }
      }
    }

    if (input[i] === '`') {
      let tickCount = 0;
      while (i + tickCount < len && input[i + tickCount] === '`') {
        tickCount++;
      }
      const closer = '`'.repeat(tickCount);
      let closePos = i + tickCount;
      let found = -1;
      while (closePos < len) {
        if (input[closePos] === '\n' && input[closePos + 1] === '\n') break;
        if (input.startsWith(closer, closePos)) {
          const after = closePos + tickCount;
          if (after >= len || input[after] !== '`') {
            found = after;
            break;
          }
          while (closePos < len && input[closePos] === '`') closePos++;
          continue;
        }
        closePos++;
      }
      if (found !== -1) {
        out += stash(input.slice(i, found));
        i = found;
        continue;
      }
    }

    out += input[i];
    i++;
  }

  return { masked: out, snippets };
}

function restoreCodePlaceholders(text: string, snippets: string[]): string {
  if (snippets.length === 0 || !text.includes(CODE_PLACEHOLDER_PREFIX)) return text;
  return text.replace(CODE_PLACEHOLDER_RE, (_, index) => snippets[Number(index)] ?? '');
}

/**
 * Normalize heading syntax such as `###header` -> `### header` for 2-6 hashes
 * while leaving single-hash `#tag` tokens untouched.
 */
function normalizeHeadingSpacing(markdown: string): string {
  return markdown.replace(/^([ \t]*)(#{2,6})([^\s#])/gm, '$1$2 $3');
}

/**
 * Expand inline Markdown formatting (`**bold**`, `*italic*`, `` `code` ``, links)
 * inside a non-code TextNode, preserving any existing HTML text formatting/styles.
 */
function $expandInlineMarkdownInTextNode(textNode: TextNode): void {
  if (textNode.hasFormat('code')) return;
  const parent = textNode.getParent();
  if ($isCodeNode(parent)) return;

  const text = textNode.getTextContent();
  if (!INLINE_MARKDOWN_HINT_RE.test(text)) return;

  const baseFormat = textNode.getFormat();
  const baseStyle = textNode.getStyle();
  const lines = text.split('\n');
  const replacement: LexicalNode[] = [];
  let changed = false;

  for (let idx = 0; idx < lines.length; idx++) {
    if (idx > 0) {
      replacement.push($createTextNode('\n').setFormat(baseFormat).setStyle(baseStyle));
    }
    const line = lines[idx];
    if (line === '') continue;

    const generated = $generateNodesFromMarkdownString(line, INLINE_MARKDOWN_TRANSFORMERS, true);
    const inlineNodes: LexicalNode[] = [];
    for (const node of generated) {
      if ($isParagraphNode(node)) {
        inlineNodes.push(...node.getChildren());
      } else {
        inlineNodes.push(node);
      }
    }

    if (
      inlineNodes.length === 1 &&
      $isTextNode(inlineNodes[0]) &&
      inlineNodes[0].getTextContent() === line &&
      inlineNodes[0].getFormat() === 0
    ) {
      replacement.push($createTextNode(line).setFormat(baseFormat).setStyle(baseStyle));
    } else {
      changed = true;
      for (const inlineNode of inlineNodes) {
        if ($isTextNode(inlineNode)) {
          inlineNode.setFormat(inlineNode.getFormat() | baseFormat);
          if (baseStyle && !inlineNode.getStyle()) inlineNode.setStyle(baseStyle);
        } else if ($isElementNode(inlineNode)) {
          for (const nested of inlineNode.getAllTextNodes()) {
            nested.setFormat(nested.getFormat() | baseFormat);
            if (baseStyle && !nested.getStyle()) nested.setStyle(baseStyle);
          }
        }
        replacement.push(inlineNode);
      }
    }
  }

  if (!changed) return;
  if (replacement.length === 0) {
    textNode.remove();
  } else {
    textNode.replace(replacement[0], false);
    let cursor = replacement[0];
    for (let j = 1; j < replacement.length; j++) {
      cursor.insertAfter(replacement[j]);
      cursor = replacement[j];
    }
  }
}

/**
 * Replace inline HTML placeholders inside a TextNode with Lexical nodes parsed
 * from the original inline HTML fragments, preserving outer Markdown formatting.
 */
function $expandInlineHtmlInTextNode(
  textNode: TextNode,
  htmlFragments: string[],
  codeSnippets: string[],
  editor: LexicalEditor,
): void {
  const text = textNode.getTextContent();
  if (!text.includes(HTML_PLACEHOLDER_PREFIX)) {
    $expandInlineMarkdownInTextNode(textNode);
    return;
  }

  const baseFormat = textNode.getFormat();
  const baseStyle = textNode.getStyle();
  const replacement: LexicalNode[] = [];
  let lastIndex = 0;

  HTML_PLACEHOLDER_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HTML_PLACEHOLDER_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      replacement.push(
        $createTextNode(text.slice(lastIndex, match.index))
          .setFormat(baseFormat)
          .setStyle(baseStyle),
      );
    }

    const fragmentHtml = restoreCodePlaceholders(
      htmlFragments[Number(match[1])] ?? '',
      codeSnippets,
    );
    const fragmentDoc = new DOMParser().parseFromString(fragmentHtml, 'text/html');
    const domNodes = $generateNodesFromDOM(editor, fragmentDoc);
    const inlineNodes: LexicalNode[] = [];
    for (const node of domNodes) {
      if ($isParagraphNode(node)) {
        inlineNodes.push(...node.getChildren());
      } else {
        inlineNodes.push(node);
      }
    }

    for (const inlineNode of inlineNodes) {
      if ($isTextNode(inlineNode)) {
        inlineNode.setFormat(inlineNode.getFormat() | baseFormat);
        if (baseStyle && !inlineNode.getStyle()) inlineNode.setStyle(baseStyle);
      } else if ($isElementNode(inlineNode)) {
        for (const nested of inlineNode.getAllTextNodes()) {
          nested.setFormat(nested.getFormat() | baseFormat);
          if (baseStyle && !nested.getStyle()) nested.setStyle(baseStyle);
        }
      }
      replacement.push(inlineNode);
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    replacement.push(
      $createTextNode(text.slice(lastIndex))
        .setFormat(baseFormat)
        .setStyle(baseStyle),
    );
  }

  if (replacement.length === 0) {
    textNode.remove();
    return;
  }

  textNode.replace(replacement[0], false);
  let cursor = replacement[0];
  for (let j = 1; j < replacement.length; j++) {
    cursor.insertAfter(replacement[j]);
    cursor = replacement[j];
  }

  for (const node of replacement) {
    if ($isTextNode(node)) {
      $expandInlineMarkdownInTextNode(node);
    } else if ($isElementNode(node)) {
      for (const nested of node.getAllTextNodes()) {
        $expandInlineMarkdownInTextNode(nested);
      }
    }
  }
}

function $expandTextNodesInTree(
  nodes: LexicalNode[],
  htmlFragments: string[],
  codeSnippets: string[],
  editor: LexicalEditor,
): void {
  for (const node of nodes) {
    if ($isCodeNode(node)) continue;
    if ($isTextNode(node)) {
      $expandInlineHtmlInTextNode(node, htmlFragments, codeSnippets, editor);
    } else if ($isElementNode(node)) {
      for (const textNode of [...node.getAllTextNodes()]) {
        $expandInlineHtmlInTextNode(textNode, htmlFragments, codeSnippets, editor);
      }
    }
  }
}

function isTopLevelBlockNode(node: LexicalNode): boolean {
  if ($isDecoratorNode(node)) return !node.isInline();
  if ($isElementNode(node)) return !node.isInline();
  return false;
}

/** Ensure all nodes inserted at root level are valid block nodes. */
function normalizeTopLevelNodes(nodes: LexicalNode[]): LexicalNode[] {
  const result: LexicalNode[] = [];
  let inlineBuffer: LexicalNode[] = [];

  const flushInline = () => {
    if (inlineBuffer.length === 0) return;
    const paragraph = $createParagraphNode();
    paragraph.append(...inlineBuffer);
    result.push(paragraph);
    inlineBuffer = [];
  };

  for (const node of nodes) {
    if (isTopLevelBlockNode(node)) {
      flushInline();
      result.push(node);
    } else {
      inlineBuffer.push(node);
    }
  }
  flushInline();
  return result;
}

/**
 * Parse a document containing Markdown, HTML, or a mix of both into Lexical nodes.
 * Must run inside `editor.update()`.
 */
export function $generateNodesFromMixedContent(
  value: string,
  editor: LexicalEditor,
): LexicalNode[] {
  const { masked, snippets } = protectMarkdownCode(value);
  const dom = new DOMParser().parseFromString(masked, 'text/html');
  const result: LexicalNode[] = [];
  let inlineRunNodes: Node[] = [];

  const flushInlineRun = () => {
    if (inlineRunNodes.length === 0) return;
    const htmlFragments: string[] = [];
    let buffer = '';

    for (const node of inlineRunNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        buffer += node.nodeValue ?? '';
      } else if (isHTMLElement(node)) {
        const idx = htmlFragments.length;
        htmlFragments.push(node.outerHTML);
        buffer += `${HTML_PLACEHOLDER_PREFIX}${idx}${PLACEHOLDER_SUFFIX}`;
      }
    }
    inlineRunNodes = [];

    const restored = restoreCodePlaceholders(buffer, snippets);
    const trimmed = restored.trim();
    if (trimmed === '') return;

    const normalized = normalizeHeadingSpacing(trimmed);
    const mdNodes = $generateNodesFromMarkdownString(normalized, DEFAULT_TRANSFORMERS);
    $expandTextNodesInTree(mdNodes, htmlFragments, snippets, editor);
    result.push(...mdNodes);
  };

  const visitDomChildren = (children: NodeListOf<ChildNode>) => {
    for (const child of Array.from(children)) {
      if (child.nodeType === Node.COMMENT_NODE) continue;
      if (isHTMLElement(child) && (child.tagName === 'SCRIPT' || child.tagName === 'STYLE')) {
        continue;
      }

      if (isHTMLElement(child) && isBlockDomNode(child)) {
        // Plain wrapper containers (like <div> with no attributes) may hold mixed
        // Markdown and block HTML children; recurse so both formats are parsed.
        if (
          TRANSPARENT_CONTAINER_TAGS.has(child.tagName) &&
          child.attributes.length === 0
        ) {
          flushInlineRun();
          visitDomChildren(child.childNodes);
          flushInlineRun();
          continue;
        }

        flushInlineRun();
        const containerDoc = document.implementation.createHTMLDocument('');
        const restoredHtml = restoreCodePlaceholders(child.outerHTML, snippets);
        containerDoc.body.innerHTML = restoredHtml;
        const htmlNodes = $generateNodesFromDOM(editor, containerDoc);
        $expandTextNodesInTree(htmlNodes, [], snippets, editor);
        result.push(...htmlNodes);
      } else {
        inlineRunNodes.push(child);
      }
    }
  };

  visitDomChildren(dom.body.childNodes);
  flushInlineRun();

  return normalizeTopLevelNodes(result);
}

/**
 * Load Markdown, HTML, or mixed Markdown + HTML into the editor.
 * Must run inside `editor.update()`.
 */
export function $loadContent(value: string, editor: LexicalEditor): void {
  const root = $getRoot();
  root.clear();

  if (value.trim() === '') {
    root.append($createParagraphNode());
    return;
  }

  const nodes = $generateNodesFromMixedContent(value, editor);
  if (nodes.length === 0) {
    root.append($createParagraphNode());
    return;
  }

  root.append(...nodes);
}

/** Load Markdown into the editor. Must run inside `editor.update()`. */
export function $loadMarkdown(value: string): void {
  $convertFromMarkdownString(normalizeHeadingSpacing(value), TRANSFORMERS);
}

/**
 * Load HTML into the editor. Must run inside `editor.update()`; the editor
 * instance is required for DOM -> node conversion.
 */
export function $loadHtml(value: string, editor: LexicalEditor): void {
  const root = $getRoot();
  root.clear();
  const dom = new DOMParser().parseFromString(value, 'text/html');
  const nodes = normalizeTopLevelNodes($generateNodesFromDOM(editor, dom));
  root.append(...(nodes.length > 0 ? nodes : [$createParagraphNode()]));
}

/** Serialize the current document to all supported formats. Must run inside `editor.read()`. */
export function $serializeAll(editor: LexicalEditor): EditorChangePayload {
  return {
    html: $generateHtmlFromNodes(editor, null),
    markdown: $convertToMarkdownString(DEFAULT_TRANSFORMERS),
    text: $getRoot().getTextContent(),
  };
}
