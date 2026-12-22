import { escapeHtml } from '@/utils/share';

export interface PdfRow {
  label: string;
  value: string;
  strong?: boolean;
}

export interface PdfSection {
  title?: string;
  rows: PdfRow[];
}

export interface PdfDocumentOptions {
  brand: string;
  title: string;
  subtitle?: string;
  meta?: string;
  sections: PdfSection[];
  footer: string;
}

/** Self-contained A4-friendly HTML for expo-print. All dynamic strings are escaped. */
export function buildDocumentHtml(options: PdfDocumentOptions): string {
  const sections = options.sections
    .map(
      (section) => `
        ${section.title ? `<h2>${escapeHtml(section.title)}</h2>` : ''}
        <table>
          ${section.rows
            .map(
              (row) => `<tr class="${row.strong ? 'strong' : ''}"><td>${escapeHtml(row.label)}</td><td>${escapeHtml(row.value)}</td></tr>`,
            )
            .join('')}
        </table>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(options.title)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 36px 40px; color: #1A1815; background: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Arial, sans-serif; font-size: 12.5px; line-height: 1.5; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; border-bottom: 2px solid #1A1815; padding-bottom: 18px; margin-bottom: 22px; }
  .brand { font-size: 20px; font-weight: 800; letter-spacing: 1.2px; }
  .company { color: #6E675D; font-size: 11px; margin-top: 3px; }
  .doc-type { text-align: right; color: #9C4E2C; font-size: 10.5px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; }
  h1 { font-size: 24px; line-height: 1.22; margin: 0 0 8px; letter-spacing: -0.5px; }
  .subtitle { color: #6E675D; margin: 0 0 6px; }
  .meta { color: #9B9388; font-size: 11px; margin-bottom: 22px; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; color: #6E675D; margin: 22px 0 8px; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 7px 0; border-bottom: 1px solid #ECE7DF; vertical-align: top; }
  td:first-child { color: #4E4942; padding-right: 20px; }
  td:last-child { text-align: right; white-space: nowrap; font-weight: 600; }
  tr.strong td { font-weight: 800; color: #1A1815; }
  .footer { margin-top: 28px; padding-top: 14px; border-top: 1px solid #ECE7DF; color: #8A8378; font-size: 10.5px; line-height: 1.55; }
  @page { margin: 12mm; }
</style>
</head>
<body>
  <div class="top">
    <div>
      <div class="brand">${escapeHtml(options.brand)}</div>
      <div class="company">MEbelON · NOVA MEBEL · Khujand, Tajikistan</div>
    </div>
    <div class="doc-type">MEbelON</div>
  </div>
  <h1>${escapeHtml(options.title)}</h1>
  ${options.subtitle ? `<p class="subtitle">${escapeHtml(options.subtitle)}</p>` : ''}
  ${options.meta ? `<div class="meta">${escapeHtml(options.meta)}</div>` : ''}
  ${sections}
  <div class="footer">${escapeHtml(options.footer)}</div>
</body>
</html>`;
}
