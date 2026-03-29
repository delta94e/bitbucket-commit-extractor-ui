// ── Excel Export (Browser-compatible using ExcelJS) ──
// ExcelJS is loaded via <script> tag in popup.html, available as window.ExcelJS

function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export async function exportToExcel(commits, meta, optimizedTitles) {
  const ExcelJS = window.ExcelJS;
  if (!ExcelJS) {
    throw new Error('ExcelJS library not loaded');
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Bitbucket Commit Extractor';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Commits');

  // Header info
  const titleRow = sheet.addRow([
    `Commits: ${meta.project} / ${meta.repo} — Branch: ${meta.branch}`,
  ]);
  titleRow.font = { bold: true, size: 14 };
  sheet.mergeCells('A1:G1');

  const dateRow = sheet.addRow([
    `Exported: ${new Date().toLocaleString('vi-VN')}  |  Total commits: ${commits.length}`,
  ]);
  dateRow.font = { italic: true, color: { argb: 'FF666666' } };
  sheet.mergeCells('A2:G2');

  sheet.addRow([]);

  // Column headers
  const headers = ['Task ID', 'Title', 'Sprint', 'Owner', 'Status', 'Start Date', 'End Date'];
  const headerRow = sheet.addRow(headers);

  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0052CC' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF333333' } },
    };
  });

  // Data rows
  commits.forEach((commit, index) => {
    const title =
      optimizedTitles && optimizedTitles.has(commit.hash)
        ? optimizedTitles.get(commit.hash)
        : commit.title;

    const row = sheet.addRow([
      commit.taskId,
      title,
      '',
      commit.author,
      '',
      formatDate(commit.date),
      '',
    ]);

    if (index % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF5F5F5' },
        };
      });
    }

    row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  });

  // Column widths
  sheet.getColumn(1).width = 16;
  sheet.getColumn(2).width = 60;
  sheet.getColumn(3).width = 14;
  sheet.getColumn(4).width = 28;
  sheet.getColumn(5).width = 14;
  sheet.getColumn(6).width = 20;
  sheet.getColumn(7).width = 20;

  sheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4 + commits.length, column: 7 },
  };

  // Generate blob and download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `commits-${meta.project}-${meta.repo}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
