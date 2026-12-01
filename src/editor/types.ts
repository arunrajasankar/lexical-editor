export type ContentFormat = 'html' | 'markdown';

/**
 * Content accepted by the editor. Either a raw string (format inferred:
 * leading '<' means HTML, otherwise `initialFormat` is used) or an explicit
 * object that pins the format.
 */
export type EditorContent =
  | string
  | { format: ContentFormat; value: string };

export interface EditorChangePayload {
  html: string;
  markdown: string;
  text: string;
}

export type EditorMode = 'rich' | 'markdown';

export interface EditorProps {
  /** Initial document content, as HTML or Markdown. */
  initialContent?: EditorContent;
  /** Format used when `initialContent` is a plain string. Default 'html'. */
  initialFormat?: ContentFormat;
  /** Called (debounced) with the current document serialized to HTML, Markdown and plain text. */
  onChange?: (payload: EditorChangePayload) => void;
  placeholder?: string;
  editable?: boolean;
  /** Which mode the editor opens in. Default 'rich'. */
  defaultMode?: EditorMode;
  /** Debounce applied to onChange, in ms. Default 300. */
  debounceMs?: number;
  /** Show the Rich / Markdown mode switch. Default true. */
  allowModeSwitch?: boolean;
}
