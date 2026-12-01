import { NextResponse } from 'next/server';
import { getCatalogProducts } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export async function GET() {
  const products = await getCatalogProducts();
  return NextResponse.json({ data: products });
}
