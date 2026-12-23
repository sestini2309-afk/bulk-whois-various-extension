import ExcelJS from 'exceljs';
import { formatClientWhoisText, getClientCategoryLabel } from '../src/shared/tlds.ts';
import type { DomainStatus, ScanJob } from '../src/shared/types.ts';

function statusLabelIt(status: DomainStatus): string {
  switch (status) {
    case 'available':
      return 'Libero';
    case 'registered':
      return 'Occupato';
    case 'manual_review':
      return 'Da verificare';
    case 'reserved':
      return 'Riservato';
  }
}

export async function generateExcelBuffer(job: ScanJob): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = job.createdBy.company || 'Meridiana WHOIS';
  workbook.created = new Date();

  const included = job.results.filter((r) => r.includeInExport);

  // ==========================================================================
  // FOGLIO 1 (CLIENTE): REPORT DOMINI — COLONNE ESATTE A–E
  // Col A: Dominio | Col B: Categoria | Col C: Stato | Col D: WHOIS | Col E: Note
  // ==========================================================================
  const reportSheet = workbook.addWorksheet('Report Domini', {
    views: [{ state: 'frozen', ySplit: 1, showGridLines: true }],
  });

  reportSheet.columns = [
    { header: 'Dominio', key: 'domain', width: 30 },
    { header: 'Categoria', key: 'category', width: 16 },
    { header: 'Stato', key: 'status', width: 16 },
    { header: 'WHOIS', key: 'whois', width: 56 },
    { header: 'Note', key: 'notes', width: 42 },
  ];

  const headerRow = reportSheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF334155' } },
    };
  });

  for (let i = 0; i < included.length; i++) {
    const r = included[i];
    const whoisText = formatClientWhoisText(r);
    const notesText = (r.operatorNotes || '').trim();

    const row = reportSheet.addRow({
      domain: r.domain,
      category: getClientCategoryLabel(r.category),
      status: statusLabelIt(r.status),
      whois: whoisText,
      notes: notesText,
    });

    const maxChars = Math.max(whoisText.length, notesText.length);
    row.height = maxChars > 60 ? Math.min(72, Math.ceil(maxChars / 52) * 18) : 22;

    row.eachCell((cell, colNumber) => {
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: colNumber === 1,
        color: { argb: 'FF0F172A' },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 3 ? 'center' : 'left',
        wrapText: colNumber >= 4,
      };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
      if (i % 2 === 1 && colNumber !== 3) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
    });

    const statusCell = row.getCell('status');
    if (r.status === 'available') {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF166534' } };
    } else if (r.status === 'registered') {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF991B1B' } };
    } else if (r.status === 'manual_review') {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF92400E' } };
    } else {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E7FF' } };
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF3730A3' } };
    }
  }

  reportSheet.autoFilter = {
    from: 'A1',
    to: `E${Math.max(2, included.length + 1)}`,
  };

  // ==========================================================================
  // FOGLIO 2 (OPZIONALE): REPORT STRATEGICO AI — solo se generato dall'operatore
  // ==========================================================================
  if (job.aiReport) {
    const aiSheet = workbook.addWorksheet('Report Strategico');
    aiSheet.columns = [
      { width: 28 },
      { width: 88 },
    ];

    const h = aiSheet.addRow([`Analisi Brand — ${job.brandName}`]);
    aiSheet.mergeCells('A1:B1');
    h.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FF0F172A' } };
    h.height = 28;

    aiSheet.addRow(['Data report', new Date(job.aiReport.generatedAt).toLocaleDateString('it-IT')]);
    aiSheet.addRow([]);

    const sections: Array<[string, string]> = [
      ['Sintesi Esecutiva', job.aiReport.executiveSummary],
      ['Valutazione Rischi Brand', job.aiReport.riskAssessment],
      ['Analisi Domini Occupati', job.aiReport.occupiedAnalysis],
      ['Strategia New gTLD', job.aiReport.newGtldStrategy],
    ];
    if (job.aiReport.operatorCommentary?.trim()) {
      sections.push(['Note Aggiuntive', job.aiReport.operatorCommentary.trim()]);
    }

    for (const [label, content] of sections) {
      const row = aiSheet.addRow([label, content]);
      row.getCell(1).font = { name: 'Calibri', bold: true, color: { argb: 'FF1E293B' } };
      row.getCell(1).alignment = { vertical: 'top', wrapText: true };
      row.getCell(2).font = { name: 'Calibri', color: { argb: 'FF0F172A' } };
      row.getCell(2).alignment = { vertical: 'top', wrapText: true };
      row.height = Math.max(40, Math.ceil(content.length / 80) * 18);
    }

    if (job.aiReport.priorityRecommendations.length > 0) {
      aiSheet.addRow([]);
      const recHeader = aiSheet.addRow(['Domini Consigliati', 'Priorità e Motivazione']);
      recHeader.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
        cell.font = { name: 'Calibri', bold: true, color: { argb: 'FFFFFFFF' } };
      });
      for (const rec of job.aiReport.priorityRecommendations) {
        const rRow = aiSheet.addRow([rec.domain, `[${rec.urgency}] ${rec.rationale}`]);
        rRow.getCell(1).font = { name: 'Calibri', bold: true };
        rRow.getCell(2).alignment = { wrapText: true };
      }
    }
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
