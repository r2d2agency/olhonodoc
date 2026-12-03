/** Converte um valor digitado em reais para centavos, aceitando vírgula ou ponto. */
export function reaisToCents(value: string): number | null {
  const normalized = value.trim().replace(/\./g, '').replace(',', '.');
  if (!normalized) return null;
  const amount = Number(normalized);
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : null;
}

/** Formata centavos para exibição em campos de preço em reais. */
export function centsToReais(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}
