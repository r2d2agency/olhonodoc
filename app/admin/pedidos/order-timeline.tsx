'use client';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

type Tone = 'info' | 'success' | 'warn' | 'error';
type TimelineItem = { at: string; source: string; level: Tone; title: string; detail?: string; actor?: string | null; data?: unknown };
type TimelineData = {
  order: { id: string; status: string; plate: string; chassi: string | null; createdAt: string; totalCents: number; product: string; providerProduct: string | null; isBonus: boolean; customer: { name: string | null; email: string; phone: string | null } | null; coupon: string | null };
  diagnosis: { tone: Tone; title: string; detail: string };
  payments: Array<{ id: string; provider: string; method: string; status: string; statusLabel: string; statusDetail?: string; externalId: string | null; providerOrderId: string | null; amountCents: number; attempts: number; createdAt: string; lastSyncedAt: string | null }>;
  query: { companyStatus: string | null; providerMessage: string | null; codigoConsulta: string | null; requestSentAt: string | null; responseReceivedAt: string | null; attempts: number; lastError: string | null; reportPdfGeneratedAt: string | null; environment: string | null; providerProduct: string | null } | null;
  timeline: TimelineItem[];
};

const SOURCE_LABEL: Record<string, string> = { checkout: 'Cliente', payment: 'Pagamento', webhook: 'Webhook', company: 'Company', admin: 'Admin', system: 'Sistema' };
const currency = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dateTime = (value?: string | null) => (value ? new Date(value).toLocaleString('pt-BR') : '—');

export default function OrderTimeline({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const [data, setData] = useState<TimelineData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true); setError('');
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/timeline`, { cache: 'no-store' });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Não foi possível carregar o histórico.');
      setData(body.data);
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha ao carregar o histórico.'); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="admin-audit-overlay" onClick={onClose}>
      <aside className="admin-audit-drawer" role="dialog" aria-modal="true" aria-label="Histórico do pedido" onClick={event => event.stopPropagation()}>
        <header className="admin-audit-header">
          <div>
            <span className="admin-cms-kicker">AUDITORIA DO PEDIDO</span>
            <h2>#{orderId.slice(-8).toUpperCase()}</h2>
          </div>
          <div className="admin-audit-header-actions">
            <button type="button" className="admin-secondary-button" onClick={() => void load()} disabled={loading}>{loading ? 'Atualizando…' : 'Atualizar'}</button>
            <button type="button" className="admin-audit-close" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
          </div>
        </header>

        {error && <div className="admin-cms-message error">{error}</div>}
        {loading && !data && <p className="admin-audit-empty">Carregando histórico…</p>}

        {data && <>
          <section className={`admin-audit-diagnosis is-${data.diagnosis.tone}`}>
            <strong>{data.diagnosis.title}</strong>
            <p>{data.diagnosis.detail}</p>
          </section>

          <section className="admin-audit-grid">
            <div className="admin-audit-card">
              <h3>Pedido</h3>
              <dl>
                <dt>Status</dt><dd><span className={`admin-order-status ${data.order.status.toLowerCase()}`}>{data.order.status}</span></dd>
                <dt>Produto</dt><dd>{data.order.product}{data.order.providerProduct ? <small>{data.order.providerProduct}</small> : <small className="admin-audit-alert">sem consulta Company vinculada</small>}</dd>
                <dt>Placa</dt><dd>{data.order.plate}{data.order.chassi ? <small>Chassi {data.order.chassi}</small> : null}</dd>
                <dt>Total</dt><dd>{currency(data.order.totalCents)}{data.order.coupon ? <small>Cupom {data.order.coupon}</small> : null}</dd>
                <dt>Cliente</dt><dd>{data.order.customer?.name || '—'}<small>{data.order.customer?.email || '—'}{data.order.customer?.phone ? ` · ${data.order.customer.phone}` : ''}</small></dd>
                <dt>Criado em</dt><dd>{dateTime(data.order.createdAt)}</dd>
              </dl>
            </div>
            <div className="admin-audit-card">
              <h3>Consulta Company</h3>
              {data.query ? (
                <dl>
                  <dt>Status</dt><dd>{data.query.companyStatus || '—'}</dd>
                  <dt>Tentativas</dt><dd>{data.query.attempts}</dd>
                  <dt>Enviada</dt><dd>{dateTime(data.query.requestSentAt)}</dd>
                  <dt>Resposta</dt><dd>{dateTime(data.query.responseReceivedAt)}</dd>
                  <dt>Código</dt><dd>{data.query.codigoConsulta || '—'}</dd>
                  <dt>PDF</dt><dd>{data.query.reportPdfGeneratedAt ? dateTime(data.query.reportPdfGeneratedAt) : 'não gerado'}</dd>
                  {(data.query.lastError || data.query.providerMessage) && <><dt>Mensagem</dt><dd className={data.query.lastError ? 'admin-audit-alert' : undefined}>{data.query.lastError || data.query.providerMessage}</dd></>}
                </dl>
              ) : <p className="admin-audit-empty">Nenhuma consulta enviada.</p>}
            </div>
          </section>

          <section className="admin-audit-card">
            <h3>Pagamentos ({data.payments.length})</h3>
            {data.payments.length === 0 && <p className="admin-audit-empty">Nenhuma cobrança gerada.</p>}
            {data.payments.map(payment => (
              <div className="admin-audit-payment" key={payment.id}>
                <div>
                  <strong>{payment.method}</strong>
                  <small>{payment.provider} · {dateTime(payment.createdAt)}</small>
                  <small className="admin-audit-mono">{payment.externalId || 'sem id no provedor'}{payment.providerOrderId ? ` · ${payment.providerOrderId}` : ''}</small>
                </div>
                <div className="admin-audit-payment-status">
                  <span className={`admin-audit-pill is-${payment.status === 'APPROVED' ? 'success' : ['REJECTED', 'CANCELLED', 'EXPIRED', 'CHARGEBACK', 'REFUNDED'].includes(payment.status) ? 'error' : 'warn'}`}>{payment.statusLabel}</span>
                  {payment.statusDetail && <small>{payment.statusDetail}</small>}
                  <small>{currency(payment.amountCents)} · sincronizado {dateTime(payment.lastSyncedAt)}</small>
                </div>
              </div>
            ))}
          </section>

          <section className="admin-audit-card">
            <h3>Linha do tempo</h3>
            <ol className="admin-audit-timeline">
              {[...data.timeline].reverse().map((item, index) => (
                <li key={`${item.at}-${index}`} className={`is-${item.level}`}>
                  <div className="admin-audit-meta">
                    <time>{dateTime(item.at)}</time>
                    <span className="admin-audit-source">{SOURCE_LABEL[item.source] || item.source}</span>
                    {item.actor && item.actor !== 'sistema' && <span className="admin-audit-actor">{item.actor}</span>}
                  </div>
                  <p>{item.title}</p>
                  {item.detail && <small>{item.detail}</small>}
                  {item.data != null && <details><summary>Dados técnicos</summary><pre>{JSON.stringify(item.data, null, 2)}</pre></details>}
                </li>
              ))}
            </ol>
            <p className="admin-audit-footnote">Eventos detalhados (tentativas de pagamento, erros e ações do admin) são registrados a partir desta versão. Pedidos antigos mostram o histórico reconstruído dos pagamentos e da consulta.</p>
          </section>
        </>}
      </aside>
    </div>
  );
}
