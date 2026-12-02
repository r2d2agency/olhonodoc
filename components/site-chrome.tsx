'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Header } from '@/components/site';

export function SiteChrome({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const pathname = usePathname();

  // A home e a área do cliente têm cabeçalho/rodapé próprios.
  if (pathname === '/' || pathname.startsWith('/minha-conta')) return children;

  return (
    <div className={pathname === '/login' ? 'auth-site-chrome' : undefined}>
      <Header />
      <main>{children}</main>
      {footer}
    </div>
  );
}
