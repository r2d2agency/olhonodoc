import fs from 'node:fs/promises';
import path from 'node:path';

export type ReportIconKey = 'collision' | 'judicial' | 'vehicleRisk' | 'commercial' | 'auction' | 'warning' | 'siren';
export type ReportIconUrls = Record<ReportIconKey, string>;

const iconFiles: Record<ReportIconKey, string> = {
  collision: 'collision.png',
  judicial: 'judicial.png',
  vehicleRisk: 'vehicle-risk.png',
  commercial: 'commercial.png',
  auction: 'auction.png',
  warning: 'warning.png',
  siren: 'siren.png',
};

async function loadIcon(key: ReportIconKey, fileName: string): Promise<[ReportIconKey, string]> {
  const file = path.join(process.cwd(), 'public', 'report-icons', fileName);
  const image = await fs.readFile(file);
  return [key, `data:image/png;base64,${image.toString('base64')}`];
}

export async function resolveReportIconDataUrls(): Promise<ReportIconUrls> {
  const entries = await Promise.all(
    (Object.entries(iconFiles) as [ReportIconKey, string][]).map(([key, file]) => loadIcon(key, file)),
  );
  return Object.fromEntries(entries) as ReportIconUrls;
}
