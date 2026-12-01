import { useState } from 'react';
import { Editor, type EditorChangePayload, type EditorContent } from './editor';
import { demoHtml, demoMarkdown, demoMixed } from './demoContent';

type OutputView = 'preview' | 'html' | 'markdown' | 'text';
type SourcePreset = 'mixed' | 'markdown' | 'html' | 'custom';

export default function App() {
  const [preset, setPreset] = useState<SourcePreset>('mixed');
  const [editorKey, setEditorKey] = useState(0);
  const [initialContent, setInitialContent] = useState<EditorContent>(demoMixed);
  const [editable, setEditable] = useState(true);
  const [customInput, setCustomInput] = useState('###header <h1>another header</h1>\n\nMix **Markdown** and <u>HTML</u> freely.');
  const [payload, setPayload] = useState<EditorChangePayload | null>(null);
  const [view, setView] = useState<OutputView>('preview');

  const loadPreset = (next: 'mixed' | 'markdown' | 'html') => {
    setPreset(next);
    if (next === 'mixed') {
      setInitialContent(demoMixed);
    } else if (next === 'markdown') {
      setInitialContent({ format: 'markdown', value: demoMarkdown });
    } else {
      setInitialContent({ format: 'html', value: demoHtml });
    }
    setEditorKey((k) => k + 1);
  };

  const loadCustom = () => {
    setPreset('custom');
    setInitialContent(customInput);
    setEditorKey((k) => k + 1);
  };

  return (
    <div style={{ maxWidth: 960, margin: '32px auto', padding: '0 16px 48px', fontFamily: 'system-ui, sans-serif', color: '#18181b' }}>
      <header style={{ marginBottom: 20 }}>
        <h1 style={{ margin: '0 0 6px', fontSize: 26 }}>Lexical Editor — Markdown &amp; HTML Preview</h1>
        <p style={{ margin: 0, color: '#52525b' }}>
          Accommodates Markdown, HTML, or mixed content in a single document. Edit visually or in source mode and preview live outputs.
        </p>
      </header>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#52525b', marginRight: 4 }}>Load sample:</span>
        {([
          ['mixed', 'Mixed (MD + HTML)'],
          ['markdown', 'Markdown demo'],
          ['html', 'HTML demo'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => loadPreset(id)}
            style={{
              padding: '6px 12px',
              borderRadius: 6,
              border: '1px solid #d4d4d8',
              background: preset === id ? '#18181b' : '#ffffff',
              color: preset === id ? '#ffffff' : '#18181b',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPreset('custom')}
          style={{
            padding: '6px 12px',
            borderRadius: 6,
            border: '1px solid #d4d4d8',
            background: preset === 'custom' ? '#18181b' : '#ffffff',
            color: preset === 'custom' ? '#ffffff' : '#18181b',
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          Custom input
        </button>

        <label style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
          <input type="checkbox" checked={!editable} onChange={(e) => setEditable(!e.target.checked)} />
          Read-only preview mode
        </label>
      </div>

      {preset === 'custom' && (
        <div style={{ marginBottom: 16, padding: 12, borderRadius: 8, border: '1px solid #e4e4e7', background: '#fafafa' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: '#52525b' }}>
              Enter Markdown, HTML, or mixed content:
            </span>
            <button
              type="button"
              onClick={loadCustom}
              style={{
                marginLeft: 'auto',
                padding: '5px 12px',
                borderRadius: 6,
                border: 'none',
                background: '#2563eb',
                color: '#ffffff',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              Load into editor
            </button>
          </div>
          <textarea
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            rows={5}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: 10,
              borderRadius: 6,
              border: '1px solid #d4d4d8',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: 13,
            }}
          />
        </div>
      )}

      <Editor
        key={editorKey}
        initialContent={initialContent}
        editable={editable}
        onChange={setPayload}
        placeholder="Write something…"
      />

      <section style={{ marginTop: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid #e4e4e7', paddingBottom: 8, marginBottom: 12 }}>
          <h2 style={{ margin: '0 auto 0 0', fontSize: 18 }}>Output &amp; Preview</h2>
          {([
            ['preview', 'Rendered HTML'],
            ['html', 'HTML'],
            ['markdown', 'Markdown'],
            ['text', 'Plain text'],
          ] as Array<[OutputView, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              style={{
                padding: '5px 10px',
                borderRadius: 6,
                border: '1px solid',
                borderColor: view === id ? '#6366f1' : '#e4e4e7',
                background: view === id ? '#eef2ff' : '#ffffff',
                color: view === id ? '#3730a3' : '#3f3f46',
                fontWeight: view === id ? 600 : 400,
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {view === 'preview' ? (
          <div
            className="ce-content"
            style={{
              border: '1px solid #e4e4e7',
              borderRadius: 8,
              background: '#ffffff',
              minHeight: 140,
            }}
            dangerouslySetInnerHTML={{
              __html: payload ? payload.html : '<p style="color:#a1a1aa">Loading preview…</p>',
            }}
          />
        ) : (
          <pre
            style={{
              margin: 0,
              background: '#f4f4f5',
              border: '1px solid #e4e4e7',
              borderRadius: 8,
              padding: 14,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              minHeight: 140,
              fontSize: 13,
              lineHeight: 1.55,
            }}
          >
            {payload ? payload[view] : 'Waiting for editor serialization…'}
          </pre>
        )}
      </section>
    </div>
  );
}
