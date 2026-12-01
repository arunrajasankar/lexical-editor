import { useCallback, useEffect, useState } from 'react';
import {
  $createParagraphNode,
  $getSelection,
  $isRangeSelection,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_LOW,
  FORMAT_TEXT_COMMAND,
  REDO_COMMAND,
  SELECTION_CHANGE_COMMAND,
  UNDO_COMMAND,
} from 'lexical';
import { $setBlocksType } from '@lexical/selection';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $findMatchingParent, mergeRegister } from '@lexical/utils';
import {
  $createHeadingNode,
  $createQuoteNode,
  $isHeadingNode,
  $isQuoteNode,
  type HeadingTagType,
} from '@lexical/rich-text';
import { INSERT_ORDERED_LIST_COMMAND, INSERT_UNORDERED_LIST_COMMAND, $isListNode } from '@lexical/list';
import { TOGGLE_LINK_COMMAND, $isLinkNode } from '@lexical/link';
import type { EditorMode } from './types';

type BlockType = 'paragraph' | 'h1' | 'h2' | 'h3' | 'quote' | 'ul' | 'ol';
type FormatKey = 'bold' | 'italic' | 'underline' | 'strikethrough';

interface ToolbarPluginProps {
  mode: EditorMode;
  allowModeSwitch: boolean;
  onSwitchToRich: () => void;
  onSwitchToMarkdown: () => void;
}

export function ToolbarPlugin({
  mode,
  allowModeSwitch,
  onSwitchToRich,
  onSwitchToMarkdown,
}: ToolbarPluginProps) {
  const [editor] = useLexicalComposerContext();
  const [block, setBlock] = useState<BlockType>('paragraph');
  const [fmt, setFmt] = useState<Record<FormatKey, boolean>>({
    bold: false,
    italic: false,
    underline: false,
    strikethrough: false,
  });
  const [linkActive, setLinkActive] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const updateToolbar = useCallback(() => {
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) return;
    setFmt({
      bold: selection.hasFormat('bold'),
      italic: selection.hasFormat('italic'),
      underline: selection.hasFormat('underline'),
      strikethrough: selection.hasFormat('strikethrough'),
    });
    const anchorNode = selection.anchor.getNode();
    const topElement = anchorNode.getTopLevelElement();
    if ($isHeadingNode(topElement)) {
      setBlock(topElement.getTag() as BlockType);
    } else if ($isQuoteNode(topElement)) {
      setBlock('quote');
    } else {
      const listNode = $findMatchingParent(anchorNode, $isListNode);
      if (listNode) setBlock(listNode.getTag() === 'ol' ? 'ol' : 'ul');
      else setBlock('paragraph');
    }
    setLinkActive($findMatchingParent(anchorNode, $isLinkNode) !== null);
  }, []);

  useEffect(() => {
    return mergeRegister(
      editor.registerUpdateListener(({ editorState }) => {
        editorState.read(updateToolbar);
      }),
      editor.registerCommand(
        SELECTION_CHANGE_COMMAND,
        () => {
          updateToolbar();
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
      editor.registerCommand(
        CAN_UNDO_COMMAND,
        (payload: boolean) => {
          setCanUndo(payload);
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
      editor.registerCommand(
        CAN_REDO_COMMAND,
        (payload: boolean) => {
          setCanRedo(payload);
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
    );
  }, [editor, updateToolbar]);

  const applyBlock = (value: BlockType) => {
    if (value === 'ul' || value === 'ol') {
      editor.dispatchCommand(
        value === 'ul' ? INSERT_UNORDERED_LIST_COMMAND : INSERT_ORDERED_LIST_COMMAND,
        undefined,
      );
      return;
    }
    editor.update(() => {
      const selection = $getSelection();
      if (!$isRangeSelection(selection)) return;
      if (value === 'paragraph') $setBlocksType(selection, () => $createParagraphNode());
      else if (value === 'quote') $setBlocksType(selection, () => $createQuoteNode());
      else $setBlocksType(selection, () => $createHeadingNode(value as HeadingTagType));
    });
  };

  const toggleFormat = (key: FormatKey) => {
    editor.dispatchCommand(FORMAT_TEXT_COMMAND, key);
  };

  const toggleLink = () => {
    if (linkActive) {
      editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
      return;
    }
    const url = window.prompt('Link URL', 'https://');
    if (url) editor.dispatchCommand(TOGGLE_LINK_COMMAND, url);
  };

  return (
    <div className="ce-toolbar" role="toolbar" aria-label="Formatting">
      <button type="button" disabled={!canUndo} onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)} title="Undo">
        ↺
      </button>
      <button type="button" disabled={!canRedo} onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)} title="Redo">
        ↻
      </button>
      <span className="ce-sep" />
      <select
        className="ce-block-select"
        value={block}
        onChange={(e) => applyBlock(e.target.value as BlockType)}
        title="Block type"
      >
        <option value="paragraph">Paragraph</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
        <option value="quote">Quote</option>
        <option value="ul">Bulleted list</option>
        <option value="ol">Numbered list</option>
      </select>
      <span className="ce-sep" />
      <button type="button" className={fmt.bold ? 'ce-active' : ''} onClick={() => toggleFormat('bold')} title="Bold">
        <b>B</b>
      </button>
      <button type="button" className={fmt.italic ? 'ce-active' : ''} onClick={() => toggleFormat('italic')} title="Italic">
        <i>I</i>
      </button>
      <button type="button" className={fmt.underline ? 'ce-active' : ''} onClick={() => toggleFormat('underline')} title="Underline">
        <u>U</u>
      </button>
      <button type="button" className={fmt.strikethrough ? 'ce-active' : ''} onClick={() => toggleFormat('strikethrough')} title="Strikethrough">
        <s>S</s>
      </button>
      <button type="button" className={linkActive ? 'ce-active' : ''} onClick={toggleLink} title="Link">
        🔗
      </button>
      {allowModeSwitch && (
        <>
          <span className="ce-sep" />
          <div className="ce-mode-switch">
            <button type="button" className={mode === 'rich' ? 'ce-active' : ''} onClick={onSwitchToRich}>
              Rich text
            </button>
            <button type="button" className={mode === 'markdown' ? 'ce-active' : ''} onClick={onSwitchToMarkdown}>
              Markdown
            </button>
          </div>
        </>
      )}
    </div>
  );
}
