import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getCatalogProduct } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage({ searchParams }: { searchParams: { produto?: string; placa?: string } }) {
  const user = await getCurrentUser();
  const product = searchParams.produto ? await getCatalogProduct(searchParams.produto) : null;
  if (!product) redirect('/consultas');
  const plate = (searchParams.placa || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 7);
  const accountCheckoutUrl = `/minha-conta?checkout=1&produto=${encodeURIComponent(product.slug)}&placa=${encodeURIComponent(plate)}`;
  if (!user || user.role !== 'CUSTOMER') redirect(`/login?next=${encodeURIComponent(accountCheckoutUrl)}`);
  redirect(accountCheckoutUrl);
}
