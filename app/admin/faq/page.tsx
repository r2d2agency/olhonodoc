'use client';

import { useEffect, useState } from 'react';

type Entry = { id: string; question: string; answer: string; status: string; sortOrder: number };
type EntryDraft = { question: string; answer: string; position: string };

export default function FaqAdminPage() {
  const [items, setItems] = useState<Entry[]>([]);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [draft, setDraft] = useState<EntryDraft | null>(null);
  const [editingId, setEditingId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingId, setSavingId] = useState('');
  const [removingId, setRemovingId] = useState('');

  async function load() {
    const response = await fetch('/api/admin/content?kind=faq');
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Não foi possível carregar as perguntas.');
    setItems(body.data);
  }

  useEffect(() => {
    load().catch(e => setError(e instanceof Error ? e.message : 'Não foi possível carregar as perguntas.'));
  }, []);

  async function create() {
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/admin/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'faq', question, answer }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Não foi possível adicionar a pergunta.');
      setQuestion('');
      setAnswer('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível adicionar a pergunta.');
    } finally {
      setSaving(false);
    }
  }

  function startEditing(item: Entry, index: number) {
    setEditingId(item.id);
    setDraft({ question: item.question, answer: item.answer, position: String(index + 1) });
    setError('');
  }

  async function save(item: Entry) {
    if (!draft) return;
    const position = Number(draft.position);
    if (!Number.isInteger(position) || position < 1 || position > items.length) {
      setError(`A ordem deve ser um número entre 1 e ${items.length}.`);
      return;
    }

    setSavingId(item.id);
    setError('');
    try {
      const response = await fetch(`/api/admin/content/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'faq',
          question: draft.question,
          answer: draft.answer,
          sortOrder: position - 1,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Não foi possível atualizar a pergunta.');
      setEditingId('');
      setDraft(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível atualizar a pergunta.');
    } finally {
      setSavingId('');
    }
  }

  async function remove(id: string) {
    setRemovingId(id);
    setError('');
    try {
      const response = await fetch(`/api/admin/content/${encodeURIComponent(id)}?kind=faq`, { method: 'DELETE' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Não foi possível excluir.');
      if (editingId === id) {
        setEditingId('');
        setDraft(null);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível excluir.');
    } finally {
      setRemovingId('');
    }
  }

  return <main className="admin-cms">
    <header className="admin-cms-header">
      <div>
        <span className="admin-cms-kicker">CONTEÚDO / FAQ</span>
        <h1>Perguntas frequentes</h1>
        <p>Edite as perguntas e organize a ordem. As oito primeiras publicadas aparecem na home.</p>
      </div>
    </header>
    {error && <div className="admin-cms-message error" role="alert">{error}</div>}
    <section className="admin-cms-card">
      <h2>Adicionar pergunta</h2>
      <div className="admin-form-grid">
        <label className="wide">Pergunta<input value={question} onChange={e => setQuestion(e.target.value)} maxLength={300} /></label>
        <label className="wide">Resposta<textarea rows={4} value={answer} onChange={e => setAnswer(e.target.value)} maxLength={5000} /></label>
      </div>
      <button className="admin-cms-primary" onClick={create} disabled={saving || !question.trim() || !answer.trim()}>
        {saving ? 'Adicionando…' : 'Adicionar'}
      </button>
    </section>
    <section className="admin-cms-card">
      <h2>FAQ cadastrado</h2>
      {items.map((item, index) => {
        const editing = editingId === item.id && draft;
        return <article className="admin-faq-row" key={item.id}>
          {editing ? <div className="admin-faq-editor">
            <label>Pergunta<input value={draft.question} onChange={e => setDraft({ ...draft, question: e.target.value })} maxLength={300} /></label>
            <label>Resposta<textarea rows={4} value={draft.answer} onChange={e => setDraft({ ...draft, answer: e.target.value })} maxLength={5000} /></label>
            <label className="admin-faq-position">Posição na lista<input type="number" min={1} max={items.length} value={draft.position} onChange={e => setDraft({ ...draft, position: e.target.value })} /></label>
            <p className="admin-faq-hint">As posições 1 a 8 definem as perguntas exibidas na home.</p>
            <div className="admin-faq-actions">
              <button className="admin-cms-primary" type="button" onClick={() => save(item)} disabled={savingId === item.id || !draft.question.trim() || !draft.answer.trim()}>
                {savingId === item.id ? 'Salvando…' : 'Salvar alterações'}
              </button>
              <button type="button" onClick={() => { setEditingId(''); setDraft(null); }}>Cancelar</button>
            </div>
          </div> : <>
            <div className="admin-faq-copy">
              <span className="admin-faq-order">#{index + 1}</span>
              <div><strong>{item.question}</strong><p>{item.answer}</p></div>
            </div>
            <div className="admin-faq-actions">
              <button type="button" onClick={() => startEditing(item, index)}>Editar / ordenar</button>
              <button type="button" onClick={() => remove(item.id)} disabled={removingId === item.id}>
                {removingId === item.id ? 'Excluindo…' : 'Excluir'}
              </button>
            </div>
          </>}
        </article>;
      })}
      {items.length === 0 && <p>Nenhuma pergunta cadastrada.</p>}
    </section>
  </main>;
}
