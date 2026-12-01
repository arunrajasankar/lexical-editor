import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EditorState, LexicalEditor } from 'lexical';
import { $convertFromMarkdownString, $convertToMarkdownString, TRANSFORMERS } from '@lexical/markdown';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin';
import type { ContentFormat, EditorContent, EditorMode, EditorProps } from './types';
import { editorNodes } from './nodes';
import { $loadHtml, $loadMarkdown, $serializeAll, resolveContent } from './serialization';
import { ToolbarPlugin } from './ToolbarPlugin';
import './editor.css';

/** Loads initial content (HTML or Markdown) into the editor once, on mount. */
function InitialContentLoader({
  content,
  fallbackFormat,
}: {
  content?: EditorContent;
  fallbackFormat: ContentFormat;
}) {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    if (content == null) return;
    const { format, value } = resolveContent(content, fallbackFormat);
    if (value.trim() === '') return;
    editor.update(() => {
      if (format === 'markdown') $loadMarkdown(value);
      else $loadHtml(value, editor);
    });
    // Content is loaded once, on mount, by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  return null;
}

function EditorInner({
  placeholder = 'Start writing…',
  editable = true,
  defaultMode = 'rich',
  allowModeSwitch = true,
  debounceMs = 300,
  onChange,
}: EditorProps) {
  const [editor] = useLexicalComposerContext();
  const [mode, setMode] = useState<EditorMode>(defaultMode);
  const [mdSource, setMdSource] = useState('');
  const changeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    editor.setEditable(editable);
  }, [editor, editable]);

  useEffect(
    () => () => {
      if (changeTimer.current) clearTimeout(changeTimer.current);
      if (syncTimer.current) clearTimeout(syncTimer.current);
    },
    [],
  );

  // If we open directly in Markdown mode, seed the source from the loaded document.
  useEffect(() => {
    if (defaultMode === 'markdown') {
      editor.update(() => setMdSource($convertToMarkdownString(TRANSFORMERS)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  const handleChange = useCallback(
    (_state: EditorState, editor: LexicalEditor) => {
      if (!onChange) return;
      if (changeTimer.current) clearTimeout(changeTimer.current);
      changeTimer.current = setTimeout(() => {
        const payload = editor.read(() => $serializeAll(editor));
        onChange(payload);
      }, debounceMs);
    },
    [onChange, debounceMs],
  );

  const switchToMarkdown = () => {
    editor.update(() => setMdSource($convertToMarkdownString(TRANSFORMERS)));
    setMode('markdown');
  };

  const switchToRich = () => {
    editor.update(() => $convertFromMarkdownString(mdSource, TRANSFORMERS));
    setMode('rich');
  };

  // While in Markdown mode, the textarea is the source of truth; changes are
  // converted back into the editor (debounced) so onChange keeps firing.
  const handleSourceChange = (value: string) => {
    setMdSource(value);
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => {
      editor.update(() => $convertFromMarkdownString(value, TRANSFORMERS));
    }, debounceMs);
  };

  return (
    <div className="ce-wrapper">
      <ToolbarPlugin
        mode={mode}
        allowModeSwitch={allowModeSwitch}
        onSwitchToRich={switchToRich}
        onSwitchToMarkdown={switchToMarkdown}
      />
      {mode === 'rich' ? (
        <div className="ce-editor">
          <RichTextPlugin
            contentEditable={<ContentEditable className="ce-content" ariaLabel="Rich text editor" />}
            placeholder={<div className="ce-placeholder">{placeholder}</div>}
            ErrorBoundary={LexicalErrorBoundary}
          />
        </div>
      ) : (
        <textarea
          className="ce-source"
          value={mdSource}
          onChange={(e) => handleSourceChange(e.target.value)}
          spellCheck={false}
          aria-label="Markdown source"
        />
      )}
      <HistoryPlugin />
      <LinkPlugin />
      <ListPlugin />
      <MarkdownShortcutPlugin />
      <OnChangePlugin onChange={handleChange} />
    </div>
  );
}

export function Editor({
  initialContent,
  initialFormat = 'html',
  ...rest
}: EditorProps) {
  const initialConfig = useMemo(
    () => ({
      namespace: 'ContentEditor',
      nodes: editorNodes,
      editable: true,
      onError: (error: Error) => {
        // Surface Lexical errors instead of failing silently.
        console.error(error);
      },
    }),
    [],
  );

  return (
    <LexicalComposer initialConfig={initialConfig}>
      <>
        <InitialContentLoader content={initialContent} fallbackFormat={initialFormat} />
        <EditorInner {...rest} />
      </>
    </LexicalComposer>
  );
}
