import { $getRoot, $insertNodes, type LexicalEditor } from 'lexical';
import { $convertFromMarkdownString, $convertToMarkdownString, TRANSFORMERS } from '@lexical/markdown';
import { $generateHtmlFromNodes, $generateNodesFromDOM } from '@lexical/html';
import type { ContentFormat, EditorChangePayload, EditorContent } from './types';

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

/** Load Markdown into the editor. Must run inside `editor.update()`. */
export function $loadMarkdown(value: string): void {
  $convertFromMarkdownString(value, TRANSFORMERS);
}

/**
 * Load HTML into the editor. Must run inside `editor.update()`; the editor
 * instance is required for DOM -> node conversion.
 */
export function $loadHtml(value: string, editor: LexicalEditor): void {
  const root = $getRoot();
  root.clear();
  const dom = new DOMParser().parseFromString(value, 'text/html');
  const nodes = $generateNodesFromDOM(editor, dom);
  root.select();
  $insertNodes(nodes);
}

/** Serialize the current document to all supported formats. Must run inside `editor.read()`. */
export function $serializeAll(editor: LexicalEditor): EditorChangePayload {
  return {
    html: $generateHtmlFromNodes(editor, null),
    markdown: $convertToMarkdownString(TRANSFORMERS),
    text: $getRoot().getTextContent(),
  };
}
