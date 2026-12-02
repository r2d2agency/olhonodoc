import { prisma } from '@/lib/prisma';
import { ContentStatus } from '@prisma/client';

export type FaqItem = { q: string; a: string };

/** FAQ publicado no admin. Ordem: sortOrder crescente, depois mais recentes. */
export async function getPublishedFaqs(): Promise<FaqItem[]> {
  try {
    const entries = await prisma.faqEntry.findMany({
      where: { status: ContentStatus.PUBLISHED },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
    return entries.map(e => ({ q: e.question, a: e.answer }));
  } catch {
    return [];
  }
}
