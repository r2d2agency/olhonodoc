import { renderGoldPdf, goldReportHtml, renderEssentialPdf, essentialReportHtml, reportHash } from '@/lib/gold-report';
import { renderGravamePdf, gravameReportHtml, gravameReportHash } from '@/lib/gravame-report';
import { renderBinPdf, binReportHtml, binReportHash } from '@/lib/bin-report';
import { renderEstadualPdf, estadualReportHtml, estadualReportHash } from '@/lib/estadual-report';
import { addReportGlossary } from '@/lib/report-glossary';

/** HTML da consulta interna conforme o produto da consulta. */
export async function renderReportHtmlForProduct(options: {
  providerProduct: string | null | undefined;
  report: unknown;
  plate: string;
  status: string;
  message: string;
  customerName?: string | null;
}): Promise<string> {
  const { providerProduct, report, plate, status, message, customerName } = options;
  let html: string;
  if (providerProduct === 'conferi-gravame') html = await gravameReportHtml(report, plate, customerName || undefined);
  else if (providerProduct === 'conferi-bin') html = await binReportHtml(report, plate, customerName || undefined);
  else if (providerProduct === 'conferi-estadual') html = await estadualReportHtml(report, plate, customerName || undefined);
  else if (providerProduct === 'conferi-auto-veiculo') html = await essentialReportHtml(report as any, plate, status, message);
  else html = await goldReportHtml(report as any, plate, status, message);
  return addReportGlossary(html);
}

/** Escolhe o renderer correto conforme o produto da consulta. */
export async function renderReportForProduct(options: {
  providerProduct: string | null | undefined;
  report: unknown;
  plate: string;
  status: string;
  message: string;
  customerName?: string | null;
}): Promise<{ pdf: Buffer; hash: string }> {
  const { providerProduct, report, plate, status, message, customerName } = options;
  if (providerProduct === 'conferi-gravame') {
    const pdf = Buffer.from(await renderGravamePdf(report, plate, customerName || undefined));
    return { pdf, hash: gravameReportHash(pdf) };
  }
  if (providerProduct === 'conferi-bin') {
    const pdf = Buffer.from(await renderBinPdf(report, plate, customerName || undefined));
    return { pdf, hash: binReportHash(pdf) };
  }
  if (providerProduct === 'conferi-estadual') {
    const pdf = Buffer.from(await renderEstadualPdf(report, plate, customerName || undefined));
    return { pdf, hash: estadualReportHash(pdf) };
  }
  if (providerProduct === 'conferi-auto-veiculo') {
    const pdf = Buffer.from(await renderEssentialPdf(report as any, plate, status, message));
    return { pdf, hash: reportHash(pdf) };
  }
  const pdf = Buffer.from(await renderGoldPdf(report as any, plate, status, message));
  return { pdf, hash: reportHash(pdf) };
}
