'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, Clock3, CreditCard, LoaderCircle, QrCode, Receipt, RefreshCw } from 'lucide-react';
import { readJson } from '@/lib/client-response';

type Payment = {
  id: string; provider: string; method: string | null; status: string; checkoutRequired: boolean;
  amountCents: number; installments: number | null; attempts: number;
  externalId: string | null; createdAt: string; updatedAt: string;
  order: { id: string; plate: string; status: string; createdAt: string; product: { name: string; slug: string } };
  events: { externalEventId: string; eventType: string | null; status: string; createdAt: string; processedAt: string | null }[];
};

const statusLabel: Record<string, string> = {
  APPROVED: 'Pago', AUTHORIZED: 'Autorizado', IN_PROCESS: 'Processando',
  PENDING: 'Pendente', REJECTED: 'Recusado', CANCELLED: 'Cancelado',
  REFUNDED: 'Reembolsado', CHARGEBACK: 'Chargeback', EXPIRED: 'Expirado',
};
const methodLabel: Record<string, string> = { card: 'Cartão', pix: 'Pix', bolbradesco: 'Boleto', boleto: 'Boleto', free: 'Gratuito' };
const eventTypeLabel: Record<string, string> = {
  order: 'Notificação de pedido', payment: 'Notificação de pagamento', status_check: 'Consulta de status',
  card_checkout: 'Pagamento com cartão', checkout: 'Checkout', card: 'Cartão',
};
const eventStatusLabel: Record<string, string> = {
  RECEIVED: 'Recebido', PROCESSED: 'Processado', IGNORED: 'Ignorado', FAILED: 'Falhou', ERROR: 'Erro',
};
const eventTypeText = (type: string | null) => type ? (eventTypeLabel[type] || type.replace(/_/g, ' ')) : 'Webhook';
const eventStatusText = (status: string) => eventStatusLabel[status] || status.toLowerCase();
const methodIcon = (method: string | null) => method === 'pix' ? <QrCode size={16} /> : method === 'card' ? <CreditCard size={16} /> : <Receipt size={16} />;

export default function PaymentsTab() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedPaymentId, setExpandedPaymentId] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/account/payments', { cache: 'no-store' });
      const body = await readJson(response);
      if (!response.ok) throw new Error(body.error || 'Não foi possível carregar o histórico.');
      setPayments(body.data || []);
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha ao carregar.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const approvedCount = payments.filter(payment => ['APPROVED', 'AUTHORIZED'].includes(payment.status)).length;
  const pendingCount = payments.filter(payment => ['PENDING', 'IN_PROCESS'].includes(payment.status)).length;

  return <section className="customer-tab-content">
    <div className="customer-payment-heading">
      <div><span className="customer-eyebrow">FINANCEIRO</span><h1>Histórico de pagamentos</h1><p>Acompanhe pagamentos, valores e atualizações dos seus pedidos.</p></div>
      <button className="customer-secondary-button" onClick={() => void load()} disabled={loading}>{loading ? <LoaderCircle size={15} className="spin" /> : <RefreshCw size={15} />} Atualizar</button>
    </div>
    {error && <p className="customer-inline-error">{error}</p>}
    {loading ? <div className="customer-empty-card"><Clock3 size={22} /> Carregando histórico…</div>
      : payments.length === 0 ? <div className="customer-payment-empty"><span><CreditCard size={23}/></span><h3>Nenhum pagamento registrado</h3><p>Quando você iniciar uma consulta, as tentativas de pagamento aparecerão aqui.</p></div>
      : <>
        <div className="customer-payment-summary">
          <div><span className="customer-payment-summary-icon is-total"><CreditCard size={17}/></span><span><small>Tentativas registradas</small><strong>{payments.length}</strong></span></div>
          <div><span className="customer-payment-summary-icon is-approved"><CheckCircle2 size={17}/></span><span><small>Pagamentos aprovados</small><strong>{approvedCount}</strong></span></div>
          <div><span className="customer-payment-summary-icon is-pending"><Clock3 size={17}/></span><span><small>Em andamento</small><strong>{pendingCount}</strong></span></div>
        </div>
        <div className="customer-payment-list">
          {payments.map(p => {
            const expanded = expandedPaymentId === p.id;
            const tone = ['APPROVED', 'AUTHORIZED'].includes(p.status) ? 'approved' : ['PENDING', 'IN_PROCESS'].includes(p.status) ? 'pending' : ['REJECTED', 'CANCELLED', 'EXPIRED', 'CHARGEBACK'].includes(p.status) ? 'failed' : 'neutral';
            return <article className="customer-payment-card" key={p.id}>
              <div className="customer-payment-card-main">
                <span className={`customer-payment-method-icon is-${tone}`}>{methodIcon(p.method)}</span>
                <div className="customer-payment-description">
                  <span className="customer-payment-method">{p.checkoutRequired ? 'Pedido aguardando pagamento' : `${methodLabel[p.method || ''] || 'Pagamento'} · ${p.provider}`}</span>
                  <h2>{p.order.product.name} <span>— {p.order.plate}</span></h2>
                  <small>Pedido {p.order.id.slice(-8).toUpperCase()} <i>·</i> {new Date(p.createdAt).toLocaleString('pt-BR')}</small>
                  {p.checkoutRequired && <Link className="customer-payment-pay-now customer-primary-button" href={`/minha-conta?checkout=1&produto=${encodeURIComponent(p.order.product.slug)}&placa=${encodeURIComponent(p.order.plate)}`}><CreditCard size={14}/> Pagar agora</Link>}
                </div>
                <div className="customer-payment-value"><strong>{(p.amountCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>{p.installments && p.installments > 1 && <small>{p.installments} parcelas</small>}</div>
                <span className={`customer-payment-status is-${tone}`}>{statusLabel[p.status] || p.status}</span>
                <button className="customer-payment-details-toggle" type="button" aria-expanded={expanded} onClick={() => setExpandedPaymentId(expanded ? '' : p.id)}>{expanded ? 'Ocultar' : 'Detalhes'} <ChevronDown size={15} className={expanded ? 'is-expanded' : ''}/></button>
              </div>
              {expanded && <div className="customer-payment-details">
                <div><span><small>Atualizado em</small><strong>{new Date(p.updatedAt).toLocaleString('pt-BR')}</strong></span><span><small>Tentativas</small><strong>{p.attempts}</strong></span>{p.externalId && <span><small>ID da transação</small><strong>{p.externalId}</strong></span>}</div>
                {p.events.length > 0 && <section className="customer-payment-events"><h3><AlertCircle size={15}/> Atividades do provedor</h3>{p.events.map(ev => <p key={ev.externalEventId}><span>{eventTypeText(ev.eventType)} — {eventStatusText(ev.status)}</span><time>{new Date(ev.createdAt).toLocaleString('pt-BR')}</time></p>)}</section>}
              </div>}
            </article>;
          })}
        </div>
      </>}
  </section>;
}
