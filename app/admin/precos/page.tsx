'use client';
import { useEffect, useState } from 'react';

type Product = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  promotionalPriceCents: number | null;
  promotionStart: string | null;
  promotionEnd: string | null;
};

type PriceDraft = { price: string; promotionalPrice: string };

const centsToReais = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');
const parseReais = (value: string): number | null => {
  const normalized = value.trim().replace(/\./g, '').replace(',', '.');
  if (!normalized) return null;
  const amount = Number(normalized);
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : null;
};

export default function PricesPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [drafts, setDrafts] = useState<Record<string, PriceDraft>>({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/products')
      .then(r => r.json())
      .then(body => {
        const data: Product[] = body.data || [];
        setProducts(data);
        setDrafts(Object.fromEntries(data.map(product => [product.id, {
          price: centsToReais(product.priceCents),
          promotionalPrice: product.promotionalPriceCents == null ? '' : centsToReais(product.promotionalPriceCents),
        }])));
      })
      .catch(() => setMessage('Não foi possível carregar os preços.'));
  }, []);

  async function save(product: Product) {
    const draft = drafts[product.id];
    const priceCents = parseReais(draft?.price || '');
    const promotionalPriceCents = draft?.promotionalPrice?.trim() ? parseReais(draft.promotionalPrice) : null;
    if (priceCents == null || (draft?.promotionalPrice?.trim() && promotionalPriceCents == null)) {
      setMessage('Informe valores válidos em reais.');
      return;
    }
    setSaving(product.id);
    setMessage('');
    const response = await fetch(`/api/admin/products/${product.slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priceCents, promotionalPriceCents }),
    });
    setMessage(response.ok ? 'Preços salvos.' : 'Não foi possível salvar os preços.');
    if (response.ok) {
      setProducts(current => current.map(item => item.id === product.id ? {
        ...item,
        priceCents,
        promotionalPriceCents,
      } : item));
    }
    setSaving(null);
  }

  return <main className="admin-cms">
    <header className="admin-cms-header"><div><span className="admin-cms-kicker">PRODUTOS / PREÇOS</span><h1>Preços</h1><p>Atualize os valores em reais. A conversão para centavos é automática.</p></div></header>
    {message && <div className="admin-cms-message success">{message}</div>}
    <section className="admin-panel-card"><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Produto</th><th>Preço atual (R$)</th><th>Promocional (R$)</th><th>Ação</th></tr></thead><tbody>{products.map(product => <tr key={product.id}>
      <td><strong>{product.name}</strong></td>
      <td><input type="number" min="0" step="0.01" value={drafts[product.id]?.price ?? ''} onChange={e => setDrafts(current => ({ ...current, [product.id]: { ...current[product.id], price: e.target.value } }))}/></td>
      <td><input type="number" min="0" step="0.01" placeholder="Sem promoção" value={drafts[product.id]?.promotionalPrice ?? ''} onChange={e => setDrafts(current => ({ ...current, [product.id]: { ...current[product.id], promotionalPrice: e.target.value } }))}/></td>
      <td><button className="admin-primary-button" onClick={() => save(product)} disabled={saving === product.id}>{saving === product.id ? 'Salvando…' : 'Salvar'}</button></td>
    </tr>)}</tbody></table></div></section>
  </main>;
}
