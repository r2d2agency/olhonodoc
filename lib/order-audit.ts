import { prisma } from '@/lib/prisma';

export type AuditSource = 'checkout' | 'payment' | 'webhook' | 'company' | 'admin' | 'system';
export type AuditLevel = 'info' | 'warn' | 'error';

type AuditInput = {
  source: AuditSource;
  type: string;
  message: string;
  level?: AuditLevel;
  data?: Record<string, unknown>;
  actor?: string;
  /**
   * Não grava de novo o mesmo `type` + `message` dentro desta janela. Evita que
   * a consulta automática do Pix (a cada 5s) encha a trilha com o mesmo erro.
   */
  dedupeMs?: number;
};

const MAX_DATA_CHARS = 4000;

/** Remove o que nunca deve ir para a auditoria e limita o tamanho do payload. */
function sanitize(data?: Record<string, unknown>) {
  if (!data) return undefined;
  const blocked = /token|secret|password|senha|authorization|card_?number|security_?code|cvv/i;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    clean[key] = blocked.test(key) ? '[removido]' : value;
  }
  const json = JSON.stringify(clean);
  if (json.length <= MAX_DATA_CHARS) return clean;
  return { truncated: true, preview: json.slice(0, MAX_DATA_CHARS) };
}

/**
 * Registra um passo na trilha do pedido. Nunca lança: auditoria não pode
 * derrubar checkout, webhook ou envio para a Company.
 */
export async function recordOrderEvent(orderId: string | null | undefined, input: AuditInput) {
  if (!orderId) return;
  try {
    if (input.dedupeMs) {
      const recent = await prisma.orderAuditEvent.findFirst({
        where: { orderId, type: input.type, message: input.message, createdAt: { gte: new Date(Date.now() - input.dedupeMs) } },
        select: { id: true },
      });
      if (recent) return;
    }
    await prisma.orderAuditEvent.create({
      data: {
        orderId,
        source: input.source,
        type: input.type,
        level: input.level || 'info',
        message: input.message.slice(0, 500),
        data: sanitize(input.data) as object | undefined,
        actor: input.actor,
      },
    });
  } catch (error) {
    console.error('[order-audit] falha ao registrar evento', input.type, error instanceof Error ? error.message : error);
  }
}

/** Atalho para registrar a partir do id do pagamento no provedor (webhook). */
export async function recordEventByExternalPayment(provider: string, externalIds: string[], input: AuditInput) {
  try {
    const ids = externalIds.filter(Boolean);
    if (!ids.length) return;
    const payment = await prisma.payment.findFirst({
      where: { provider, OR: [{ externalId: { in: ids } }, { providerOrderId: { in: ids } }] },
      select: { orderId: true },
    });
    await recordOrderEvent(payment?.orderId, input);
  } catch { /* ver recordOrderEvent */ }
}
