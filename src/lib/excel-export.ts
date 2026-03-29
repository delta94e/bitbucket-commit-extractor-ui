import ExcelJS from 'exceljs'
import type { CommitData } from './bitbucket-api'

function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export async function generateExcelBuffer(
  commits: CommitData[],
  meta: { project: string; repo: string; branch: string }
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Bitbucket Commit Extractor'
  workbook.created = new Date()

  const sheet = workbook.addWorksheet('Commits')

  // Header info
  const titleRow = sheet.addRow([
    `Commits: ${meta.project} / ${meta.repo} — Branch: ${meta.branch}`,
  ])
  titleRow.font = { bold: true, size: 14 }
  sheet.mergeCells('A1:G1')

  const dateRow = sheet.addRow([
    `Exported: ${new Date().toLocaleString('vi-VN')}  |  Total commits: ${commits.length}`,
  ])
  dateRow.font = { italic: true, color: { argb: 'FF666666' } }
  sheet.mergeCells('A2:G2')

  sheet.addRow([])

  // Column headers
  const headers = ['Task ID', 'Title', 'Sprint', 'Owner', 'Status', 'Start Date', 'End Date']
  const headerRow = sheet.addRow(headers)

  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0052CC' },
    }
    cell.alignment = { vertical: 'middle', horizontal: 'center' }
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF333333' } },
    }
  })

  // Data rows
  commits.forEach((commit, index) => {
    const row = sheet.addRow([
      commit.taskId,
      commit.title,
      '',
      commit.author,
      '',
      formatDate(commit.date),
      '',
    ])

    if (index % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF5F5F5' },
        }
      })
    }

    row.getCell(2).alignment = { wrapText: true, vertical: 'top' }
  })

  // Column widths
  sheet.getColumn(1).width = 16
  sheet.getColumn(2).width = 60
  sheet.getColumn(3).width = 14
  sheet.getColumn(4).width = 28
  sheet.getColumn(5).width = 14
  sheet.getColumn(6).width = 20
  sheet.getColumn(7).width = 20

  sheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4 + commits.length, column: 7 },
  }

  const buffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(buffer)
}
