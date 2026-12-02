import { NextResponse } from 'next/server';
import { getCurrentUser, normalizeEmail } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Histórico de tentativas de pagamento da conta do cliente. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user?.email) return NextResponse.json({ error: 'Faça login para continuar.' }, { status: 401 });
  const [payments, checkoutOrders] = await Promise.all([prisma.payment.findMany({
    where: { order: { customer: { email: normalizeEmail(user.email) } } },
    include: {
      order: {
        select: {
          id: true, plate: true, status: true, createdAt: true,
          product: { select: { name: true, slug: true } },
          totalCents: true, amountCents: true,
        },
      },
      events: { select: { externalEventId: true, eventType: true, status: true, createdAt: true, processedAt: true }, orderBy: { createdAt: 'desc' }, take: 5 },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  }), prisma.order.findMany({
    where: {
      status: 'PENDING',
      customer: { email: normalizeEmail(user.email) },
      payments: { none: {} },
    },
    select: {
      id: true,
      plate: true,
      status: true,
      createdAt: true,
      totalCents: true,
      amountCents: true,
      product: { select: { name: true, slug: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })]);
  const paymentHistory = [
    ...payments.map(p => ({
    id: p.id,
    provider: p.provider,
    method: p.method,
    status: p.status,
    checkoutRequired: false,
    amountCents: p.amountCents,
    installments: p.installments,
    attempts: p.attempts,
    externalId: p.externalId,
    providerOrderId: p.providerOrderId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    lastSyncedAt: p.lastSyncedAt,
    order: p.order,
    events: p.events,
  })),
    ...checkoutOrders.map(order => ({
      id: `checkout-${order.id}`,
      provider: 'checkout',
      method: null,
      status: 'PENDING',
      checkoutRequired: true,
      amountCents: order.totalCents ?? order.amountCents,
      installments: null,
      attempts: 0,
      externalId: null,
      providerOrderId: null,
      createdAt: order.createdAt,
      updatedAt: order.createdAt,
      lastSyncedAt: null,
      order: {
        id: order.id,
        plate: order.plate,
        status: order.status,
        createdAt: order.createdAt,
        product: order.product,
      },
      events: [],
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return NextResponse.json({ data: paymentHistory });
}
