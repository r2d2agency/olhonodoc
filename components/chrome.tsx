'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Header } from '@/components/site';

export function Chrome({ footer }: { footer: ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/') return null;
  return (
    <>
      <Header />
      {footer}
    </>
  );
}
