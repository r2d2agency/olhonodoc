import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { renderReportForProduct } from '@/lib/report-renderer';
import { getCompanySettings, requestCompany, companyAction, validWebhookToken, type CompanyProduct } from '@/lib/company-conferi';
import { MAX_ATTEMPTS, notifyQueryCompleted } from '@/lib/company-query';
import { completeOrder } from '@/lib/order-lifecycle';

async function processWebhook(codigo: string, request: Request) {
  if (!codigo) return NextResponse.json({ error: 'codigo_consulta obrigatório.' }, { status: 400 });
  let configured;
  try { configured = await getCompanySettings(); } catch { return NextResponse.json({ error: 'Webhook não configurado.' }, { status: 503 }); }
  const providedToken = new URL(request.url).searchParams.get('token') || request.headers.get('x-company-webhook-token');
  if (!validWebhookToken(providedToken, configured.webhookToken)) return NextResponse.json({ error: 'Webhook não autorizado.' }, { status: 401 });
  const query = await prisma.vehicleQuery.findFirst({ where: { codigoConsulta: codigo }, orderBy: { queriedAt: 'desc' }, include: { order: { include: { product: true } } } });
  if (!query) return NextResponse.json({ error: 'Consulta não encontrada.' }, { status: 404 });
  if (query.order.status !== 'PAID' && query.order.status !== 'COMPLETED' && !query.order.isBonus) return NextResponse.json({ error: 'Consulta ainda não liberada.' }, { status: 409 });
  if (query.companyStatus === 'COMPLETED' || query.companyStatus === 'NOT_FOUND') {
    if (query.companyStatus === 'COMPLETED') await notifyQueryCompleted(query.orderId);
    return NextResponse.json({ ok: true, duplicate: true });
  }
  if ((query.attempts || 0) >= MAX_ATTEMPTS) return NextResponse.json({ error: 'Limite de tentativas atingido para esta consulta.' }, { status: 429 });
  if (!query.providerProduct) return NextResponse.json({ error: 'Produto ausente.' }, { status: 503 });
  try {
    const savedParams = query.requestParams && typeof query.requestParams === 'object' ? query.requestParams as Record<string, string> : { placa: query.normalizedPlate };
    const response = await requestCompany(query.providerProduct as CompanyProduct, configured.environment, { usuario: configured.usuario, senha: configured.senha }, { ...savedParams, codigo_consulta: codigo }, query.order.product?.providerEndpointKey);
    const result = companyAction(response);
    // O layout do laudo é genérico (módulos por base consultada): gera o PDF
    // para todos os produtos, não só para a Perícia Gold. Uma falha no PDF
    // não pode bloquear a gravação do retorno da Company.
    let rendered: { pdf: Buffer; hash: string } | null = null;
    try { rendered = await renderReportForProduct({ providerProduct: query.providerProduct, report: response, plate: query.normalizedPlate, status: result.status, message: response.solicitacao?.mensagem || '' }); }
    catch (error) { console.error('Company webhook: falha ao gerar PDF', error); }
    await prisma.vehicleQuery.update({ where: { id: query.id }, data: { report: response as object, companyStatus: result.status, providerAction: result.action, providerMessage: response.solicitacao?.mensagem, providerStatusText: response.solicitacao?.status, hashPesquisa: response.hashPesquisa, responseReceivedAt: new Date(), attempts: { increment: 1 }, ...(rendered ? { reportPdf: rendered.pdf, reportPdfHash: rendered.hash, reportPdfGeneratedAt: new Date() } : {}) } });
    if (result.status === 'COMPLETED') {
      await completeOrder(query.orderId);
      await notifyQueryCompleted(query.orderId);
    }
    return NextResponse.json({ ok: true, status: result.status });
  } catch (error) { await prisma.vehicleQuery.update({ where: { id: query.id }, data: { lastError: error instanceof Error ? error.message : 'Falha no re-fetch', attempts: { increment: 1 } } }); return NextResponse.json({ error: 'Re-fetch agendado para nova tentativa.' }, { status: 503 }); }
}

export async function GET(request: Request) { const url = new URL(request.url); return processWebhook(url.searchParams.get('codigo_consulta') || url.searchParams.get('codigoConsulta') || '', request); }
export async function POST(request: Request) { const body = await request.json().catch(() => null); return processWebhook(typeof body?.codigo_consulta === 'string' ? body.codigo_consulta : typeof body?.codigoConsulta === 'string' ? body.codigoConsulta : '', request); }
