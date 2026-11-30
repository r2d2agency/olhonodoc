'use client';

import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Save } from 'lucide-react';
import { readJson } from '@/lib/client-response';

type Product = { id: string; slug: string; name: string; shortName: string; status: string; sortOrder: number; priceCents: number };

export default function ProductOrderAdmin() {
  const [items, setItems] = useState<Product[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { fetch('/api/admin/product-order').then(async r => { const b = await readJson(r); if (!r.ok) throw new Error(b.error); setItems(b.data); }).catch(e => setError(e.message)); }, []);

  function move(index: number, direction: -1 | 1) {
    const next = [...items];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setItems(next);
  }

  async function save() {
    setSaving(true); setError(''); setMessage('');
    try {
      const r = await fetch('/api/admin/product-order', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: items.map(i => i.id) }) });
      const b = await readJson(r);
      if (!r.ok) throw new Error(b.error || 'Erro ao salvar.');
      setMessage('Ordem salva. Home e Minha conta usam esta sequência.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Erro ao salvar.'); }
    finally { setSaving(false); }
  }

  return <main className="admin-cms">
    <header className="admin-cms-header"><div><span className="admin-cms-kicker">PRODUTOS / ORDEM DE EXIBIÇÃO</span><h1>Ordem das consultas</h1><p>A ordem abaixo será usada na home e na Minha conta, exatamente como aparece aqui.</p></div><button className="admin-cms-primary" onClick={save} disabled={saving}>{saving ? 'Salvando…' : <><Save size={15}/> Salvar ordem</>}</button></header>
    {error && <div className="admin-cms-message error">{error}</div>}
    {message && <div className="admin-cms-message">{message}</div>}
    <section className="admin-cms-card">
      {items.map((item, index) => <div className="admin-product-order-row" key={item.id}>
        <span className="admin-product-order-number">{index}</span>
        <div><strong>{item.name}</strong><small>{item.slug} · {item.status}</small></div>
        <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Mover para cima"><ArrowUp size={15}/></button>
        <button type="button" onClick={() => move(index, 1)} disabled={index === items.length - 1} aria-label="Mover para baixo"><ArrowDown size={15}/></button>
      </div>)}
      <div className="admin-cms-actions"><button className="admin-cms-primary" onClick={save} disabled={saving}>{saving ? 'Salvando…' : 'Salvar ordem'}</button></div>
    </section>
  </main>;
}
