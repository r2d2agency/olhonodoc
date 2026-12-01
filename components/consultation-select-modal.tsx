'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CarFront, LoaderCircle, ShieldCheck, X } from 'lucide-react';
import type { CatalogProduct } from '@/lib/catalog';
import FeaturesAccordion from '@/components/features-accordion';
import { trackEvent } from '@/lib/tracking';
import { readJson } from '@/lib/client-response';

type Props = {
  open: boolean;
  plate: string;
  aggregate?: Record<string, unknown> | null;
  onClose: () => void;
};

export default function ConsultationSelectModal({ open, plate, aggregate, onClose }: Props) {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    fetch('/api/public/products', { cache: 'no-store' })
      .then(async (r) => {
        const body = await readJson(r);
        if (!r.ok) throw new Error(body.error || 'Não foi possível carregar as consultas.');
        if (!cancelled) setProducts(Array.isArray(body.data) ? body.data : []);
      })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Não foi possível carregar as consultas.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const normalized = plate.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 7);
  const vehicleLabel = [aggregate?.marca, aggregate?.modelo].filter(Boolean).map(String).join(' ');

  function select(product: CatalogProduct) {
    trackEvent('begin_checkout', { plate: normalized, product: product.slug });
    window.location.href = `/checkout?produto=${encodeURIComponent(product.slug)}&placa=${encodeURIComponent(normalized)}`;
  }

  return createPortal(
    <div className="auth-modal-backdrop consulta-modal-backdrop" role="dialog" aria-modal="true" aria-label="Selecionar consulta" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="auth-modal consulta-modal">
        <button type="button" className="auth-modal-close" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
        <span className="eyebrow">Escolha sua consulta</span>
        <h2>Qual consulta vamos fazer?</h2>
        <p>Selecione a consulta para a placa <strong>{normalized}</strong>{vehicleLabel ? ` · ${vehicleLabel}` : ''} e siga para o pagamento.</p>

        <div className="consulta-modal-vehicle">
          <span className="consulta-modal-vehicle-icon"><CarFront size={20} /></span>
          <div>
            <small>PLACA INFORMADA</small>
            <strong>{normalized}</strong>
          </div>
          {vehicleLabel && <span className="consulta-modal-vehicle-name">{vehicleLabel}</span>}
        </div>

        {loading && <div className="consulta-modal-loading"><LoaderCircle className="spin" size={20} /> Carregando consultas…</div>}
        {error && <p className="auth-message auth-error">{error}</p>}

        {!loading && !error && <div className="consulta-modal-grid">
          {products.map((product) => (
            <article key={product.slug} className={`consulta-modal-card ${product.featured ? 'featured' : ''}`}>
              {product.featured && <span className="consulta-modal-featured"><ShieldCheck size={13} /> Mais completa</span>}
              <h3>{product.shortName || product.name}</h3>
              <p>{product.description}</p>
              <FeaturesAccordion features={product.features || []} compact />
              <div className="consulta-modal-card-bottom">
                <div className="consulta-modal-price">
                  {product.oldPrice && <s>{product.oldPrice}</s>}
                  <strong>{product.price}</strong>
                </div>
                <button type="button" className="button" onClick={() => select(product)}>
                  Selecionar <ArrowRight size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>}
      </div>
    </div>,
    document.body
  );
}
