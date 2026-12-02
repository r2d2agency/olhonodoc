import { prisma } from '@/lib/prisma';

const SETTING_KEY = 'company-response-field-baseline';
const MAX_DEPTH = 10;

type Baseline = {
  version: 1;
  initializedAt: string;
  fieldsByProduct: Record<string, string[]>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function parseBaseline(value: unknown): Baseline | null {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.fieldsByProduct)) return null;
  const fieldsByProduct: Record<string, string[]> = {};
  for (const [product, fields] of Object.entries(value.fieldsByProduct)) {
    if (Array.isArray(fields) && fields.every(field => typeof field === 'string')) fieldsByProduct[product] = fields;
  }
  return { version: 1, initializedAt: typeof value.initializedAt === 'string' ? value.initializedAt : '', fieldsByProduct };
}

function collectPaths(value: unknown, prefix = '', paths = new Set<string>(), depth = 0): Set<string> {
  if (depth >= MAX_DEPTH || value === null || typeof value !== 'object') return paths;
  if (prefix) paths.add(prefix);
  if (Array.isArray(value)) {
    for (const item of value.slice(0, 100)) collectPaths(item, prefix ? `${prefix}[]` : '[]', paths, depth + 1);
    return paths;
  }
  for (const [key, child] of Object.entries(value)) {
    collectPaths(child, prefix ? `${prefix}.${key}` : key, paths, depth + 1);
  }
  return paths;
}

async function initializeBaseline(currentProduct?: string, currentReport?: unknown): Promise<Baseline> {
  const saved = await prisma.setting.findUnique({ where: { key: SETTING_KEY }, select: { value: true } });
  const parsed = parseBaseline(saved?.value);
  if (parsed) {
    if (currentProduct && currentReport && !parsed.fieldsByProduct[currentProduct]?.length) {
      const baseline = {
        ...parsed,
        fieldsByProduct: { ...parsed.fieldsByProduct, [currentProduct]: [...collectPaths(currentReport)].sort() },
      };
      await prisma.setting.update({ where: { key: SETTING_KEY }, data: { value: baseline } });
      return baseline;
    }
    return parsed;
  }

  const historical = await prisma.vehicleQuery.findMany({
    where: { providerProduct: { not: null } },
    select: { providerProduct: true, report: true },
  });
  const fieldsByProduct: Record<string, Set<string>> = {};
  for (const query of historical) {
    if (!query.providerProduct || query.report === null) continue;
    const fields = fieldsByProduct[query.providerProduct] ?? new Set<string>();
    for (const path of collectPaths(query.report)) fields.add(path);
    fieldsByProduct[query.providerProduct] = fields;
  }

  if (currentProduct && currentReport && !fieldsByProduct[currentProduct]?.size) {
    fieldsByProduct[currentProduct] = collectPaths(currentReport);
  }

  const baseline: Baseline = {
    version: 1,
    initializedAt: new Date().toISOString(),
    fieldsByProduct: Object.fromEntries(Object.entries(fieldsByProduct).map(([product, paths]) => [product, [...paths].sort()])),
  };
  try {
    await prisma.setting.create({ data: { key: SETTING_KEY, value: baseline } });
    return baseline;
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
    if (code !== 'P2002') throw error;
    const concurrent = await prisma.setting.findUnique({ where: { key: SETTING_KEY }, select: { value: true } });
    const concurrentBaseline = parseBaseline(concurrent?.value);
    if (!concurrentBaseline) throw new Error('COMPANY_RESPONSE_BASELINE_INVALID');
    return concurrentBaseline;
  }
}

export async function initializeCompanyResponseBaseline(product: string, report: unknown) {
  return initializeBaseline(product, report);
}

export async function getCompanyResponseBaseline() {
  return initializeBaseline();
}

export function findUnexpectedCompanyResponseFields(product: string | null | undefined, report: unknown, baseline: Baseline) {
  if (!product || !report) return [];
  const known = new Set(baseline.fieldsByProduct[product] || []);
  return [...collectPaths(report)].filter(path => !known.has(path)).sort();
}
