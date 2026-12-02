import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { activePriceCents } from '@/lib/pricing';
import { logger, logRequest } from '@/lib/logger';
import { prisma } from '@/lib/prisma';

export const POST = logRequest('checkout.start', async (request: Request) => {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== 'CUSTOMER' || !user.email) {
      return NextResponse.json({ error: 'Faça login para continuar.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const productSlug = typeof body?.productSlug === 'string' ? body.productSlug : '';
    const plate = typeof body?.plate === 'string' ? body.plate.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() : '';
    if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(plate) && !/^[A-Z]{3}[0-9]{4}$/.test(plate)) {
      return NextResponse.json({ error: 'Placa inválida.' }, { status: 400 });
    }

    const product = await prisma.product.findFirst({ where: { slug: productSlug, status: 'ACTIVE' } });
    if (!product) return NextResponse.json({ error: 'Produto indisponível.' }, { status: 404 });

    const customer = await prisma.customer.upsert({
      where: { email: user.email },
      update: { userId: user.id, name: user.name || undefined },
      create: { email: user.email, userId: user.id, name: user.name },
      select: { id: true },
    });

    const existing = await prisma.order.findFirst({
      where: { customerId: customer.id, plate, productId: product.id, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true, totalCents: true, amountCents: true },
    });
    if (existing) {
      return NextResponse.json({ data: { orderId: existing.id, status: existing.status } });
    }

    const priceCents = activePriceCents(product);
    let order;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        order = await prisma.$transaction(async tx => {
          const pendingOrder = await tx.order.findFirst({
            where: { customerId: customer.id, plate, productId: product.id, status: 'PENDING' },
            orderBy: { createdAt: 'desc' },
            select: { id: true, status: true },
          });
          if (pendingOrder) return pendingOrder;
          return tx.order.create({
            data: {
              plate,
              productId: product.id,
              customerId: customer.id,
              amountCents: priceCents,
              subtotalCents: priceCents,
              totalCents: priceCents,
              status: 'PENDING',
            },
            select: { id: true, status: true },
          });
        }, { isolationLevel: 'Serializable' });
        break;
      } catch (error) {
        const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
        if (code !== 'P2034' || attempt === 1) throw error;
      }
    }

    if (!order) throw new Error('CHECKOUT_ORDER_NOT_CREATED');
    void logger.info('checkout.start.success', { orderId: order.id, productId: product.id });
    return NextResponse.json({ data: { orderId: order.id, status: order.status } }, { status: 201 });
  } catch (error) {
    void logger.error('checkout.start.failed', {
      message: error instanceof Error ? error.message : 'unknown',
      stack: error instanceof Error ? (error.stack || '').slice(0, 300) : '',
    });
    return NextResponse.json({ error: 'Não foi possível iniciar o pedido. Tente novamente.' }, { status: 500 });
  }
});
