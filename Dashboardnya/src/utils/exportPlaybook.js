import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { calcRegionGap, fmtDec, fmtInt, fmtRpShort } from './analytics.js';

function safeSlug(name) {
  return String(name || 'daerah').replace(/[^a-zA-Z0-9_-]+/g, '_');
}

export function downloadPlaybookCsv({ activeReg, classified, playbook, roleModel, modelSummary }) {
  const esc = val => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const econVal = activeReg.wasted?.wasted_value_rp || 0;
  const gapVal = calcRegionGap(activeReg, modelSummary);
  const lines = [
    ['Playbook Aksi Pemprov Jawa Barat 2025', activeReg.name],
    ['Kuadran', classified.q.label],
    ['Makna Kuadran', classified.q.shortDesc],
    ['Skor Kesiapan 5 Pilar', `${classified.q.readiness}/100`],
    ['Wisatawan 2025', fmtInt(activeReg.y_total)],
    ['Potensi Ekonomi', econVal > 0 ? fmtRpShort(econVal) : 'Optimal'],
    ['Potensi Tambahan Wisatawan', gapVal > 0 ? `+${fmtDec(gapVal / 1e6, 2)} jt` : 'Optimal'],
    ['Benchmark Daerah Acuan', roleModel?.isTopPerformer ? 'Posisi Acuan Provinsi' : (roleModel?.peer?.name || '-')],
    ['Ringkasan Benchmark', roleModel?.summary || '-'],
    [],
    ['Pilar', 'Kondisi Saat Ini', 'Prioritas', 'Fokus Masalah', 'Aksi Pemprov', 'Kewenangan', 'Target 2025'],
    ...playbook.map(item => [
      item.pillar,
      item.metricSummary,
      item.statusLabel,
      item.headline,
      item.action,
      item.agency,
      item.target
    ])
  ];

  const csvContent = '\uFEFF' + lines.map(row => row.map(esc).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `Playbook_${safeSlug(activeReg.name)}_2025.csv`);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadPlaybookPdf({ activeReg, classified, playbook, roleModel, modelSummary }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentW = pageW - margin * 2;

  const econVal = activeReg.wasted?.wasted_value_rp || 0;
  const gapVal = calcRegionGap(activeReg, modelSummary);
  const rScore = classified.q.readiness;
  const rCtx = rScore >= 60 ? 'Sudah mantap' : rScore >= classified.q.medReadiness ? 'Relatif siap' : 'Perlu dibangun';

  // Header Banner (Atmospheric Sage)
  doc.setFillColor(86, 106, 90);
  doc.roundedRect(margin, 12, contentW, 24, 3, 3, 'F');
  doc.setTextColor(225, 232, 224);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('PLAYBOOK AKSI PEMPROV JAWA BARAT 2025', margin + 5, 19);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.text(activeReg.name, margin + 5, 29);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Wisatawan 2025: ${fmtInt(activeReg.y_total)}`, pageW - margin - 5, 29, { align: 'right' });

  // 3 KPI Highlight Cards
  const cardGap = 4;
  const cardW = (contentW - cardGap * 2) / 3;
  const cardY = 40;
  const kpis = [
    {
      label: 'SKOR KESIAPAN 5 PILAR',
      val: `${rScore}/100`,
      sub: rCtx,
      valColor: [24, 25, 24]
    },
    {
      label: 'POTENSI EKONOMI',
      val: econVal > 0 ? fmtRpShort(econVal) : 'Optimal',
      sub: econVal > 0 ? 'Bisa diraih' : 'Melampaui target',
      valColor: econVal > 0 ? [180, 35, 24] : [21, 128, 61]
    },
    {
      label: 'POTENSI WISATAWAN',
      val: gapVal > 0 ? `+${fmtDec(gapVal / 1e6, 2)} jt` : 'Optimal',
      sub: `Saat ini ${fmtInt(activeReg.y_total)}`,
      valColor: gapVal > 0 ? [24, 25, 24] : [21, 128, 61]
    }
  ];

  kpis.forEach((k, idx) => {
    const x = margin + idx * (cardW + cardGap);
    doc.setFillColor(246, 247, 245);
    doc.setDrawColor(214, 220, 212);
    doc.roundedRect(x, cardY, cardW, 20, 2.5, 2.5, 'FD');

    doc.setTextColor(90, 95, 91);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.text(k.label, x + 4, cardY + 5.5);

    doc.setTextColor(...k.valColor);
    doc.setFontSize(13);
    doc.text(k.val, x + 4, cardY + 12.5);

    doc.setTextColor(90, 95, 91);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(k.sub, x + 4, cardY + 17.5);
  });

  // Kuadran & Benchmark Box
  let cursorY = 64;
  const quadText = `${classified.q.label}: ${classified.q.shortDesc}`;
  const bmText = roleModel?.summary
    ? (roleModel.isTopPerformer
        ? `Posisi Acuan Provinsi: ${roleModel.summary}`
        : `Benchmark Acuan (${roleModel.peer?.name || '-'}): ${roleModel.summary}`)
    : '';
  const quadLines = doc.splitTextToSize(quadText, contentW - 8);
  const bmLines = bmText ? doc.splitTextToSize(bmText, contentW - 8) : [];
  const boxH = 6 + quadLines.length * 4 + (bmLines.length ? bmLines.length * 4 + 2 : 0);

  doc.setFillColor(239, 243, 238);
  doc.setDrawColor(196, 208, 194);
  doc.roundedRect(margin, cursorY, contentW, boxH, 2.5, 2.5, 'FD');

  doc.setTextColor(24, 25, 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(quadLines, margin + 4, cursorY + 5.5);

  if (bmLines.length) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(65, 72, 66);
    doc.text(bmLines, margin + 4, cursorY + 5.5 + quadLines.length * 4 + 1.5);
  }

  cursorY += boxH + 5;

  // 5-Pillar Action Table
  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    head: [['Pilar', 'Kondisi Saat Ini', 'Prioritas', 'Aksi Pemprov', 'Kewenangan & Target 2025']],
    body: playbook.map(item => [
      item.pillar,
      item.metricSummary,
      item.statusLabel,
      `${item.headline}\n${item.action}`,
      `Kewenangan: ${item.agency}\nTarget: ${item.target}`
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 3,
      textColor: [24, 25, 24],
      lineColor: [222, 226, 220],
      lineWidth: 0.25,
      valign: 'top'
    },
    headStyles: {
      fillColor: [86, 106, 90],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8
    },
    columnStyles: {
      0: { cellWidth: 28, fontStyle: 'bold' },
      1: { cellWidth: 32 },
      2: { cellWidth: 24, fontStyle: 'bold' },
      3: { cellWidth: 58 },
      4: { cellWidth: 40 }
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 2) {
        const v = String(data.cell.raw || '');
        if (v.includes('Tinggi')) {
          data.cell.styles.textColor = [180, 35, 24];
          data.cell.styles.fillColor = [254, 228, 226];
        } else if (v.includes('Ditingkatkan')) {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fillColor = [254, 243, 199];
        } else {
          data.cell.styles.textColor = [21, 128, 61];
          data.cell.styles.fillColor = [220, 252, 231];
        }
      }
    }
  });

  // Footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(120, 126, 121);
    doc.text(
      `Dashboard Pariwisata Jawa Barat 2025 | Halaman ${i} dari ${totalPages}`,
      pageW / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  doc.save(`Playbook_${safeSlug(activeReg.name)}_2025.pdf`);
}
