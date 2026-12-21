import { useEffect, useRef } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import type { Lang } from './runner';

interface Props {
  docKey: string;
  value: string;
  lang: Lang;
  onChange: (v: string) => void;
  onSubmit: () => void;
}

export default function Editor({ docKey, value, lang, onChange, onSubmit }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef({ onChange, onSubmit });
  cb.current = { onChange, onSubmit };

  useEffect(() => {
    const view = new EditorView({
      doc: value,
      parent: host.current!,
      extensions: [
        basicSetup,
        keymap.of([
          { key: 'Mod-Enter', run: () => (cb.current.onSubmit(), true) },
          indentWithTab,
        ]),
        lang === 'py' ? python() : javascript(),
        oneDark,
        EditorView.theme({ '&': { height: '100%' }, '.cm-scroller': { fontFamily: 'var(--mono)' } }),
        EditorView.updateListener.of((u) => u.docChanged && cb.current.onChange(u.state.doc.toString())),
      ],
    });
    const end = view.state.doc.line(Math.min(2, view.state.doc.lines)).to;
    view.dispatch({ selection: { anchor: end } });
    if (window.matchMedia('(pointer: fine)').matches) view.focus();
    return () => view.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docKey, lang]);

  return <div className="editor" ref={host} />;
}
