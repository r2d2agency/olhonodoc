import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!await requireAdmin()) return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 403 });
  const products = await prisma.product.findMany({
    select: { id: true, slug: true, name: true, shortName: true, status: true, sortOrder: true, priceCents: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  return NextResponse.json({ data: products });
}

export async function PUT(request: Request) {
  if (!await requireAdmin()) return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 403 });
  const body = await request.json().catch(() => null);
  const ids = body?.ids;
  if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string') || ids.length > 100) {
    return NextResponse.json({ error: 'Lista de ordem inválida.' }, { status: 400 });
  }
  await prisma.$transaction(ids.map((id, index) => prisma.product.update({ where: { id }, data: { sortOrder: index } })));
  return NextResponse.json({ ok: true });
}
