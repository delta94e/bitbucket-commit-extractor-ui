import { useState } from 'react'
import LoadingButton from '@mui/lab/LoadingButton'
import FileDownloadIcon from '@mui/icons-material/FileDownload'
import Snackbar from '@mui/material/Snackbar'
import Alert from '@mui/material/Alert'
import type { CommitData } from '~/lib/bitbucket-api'
import { exportToExcelAction } from '~/server/bitbucket'

interface ExportButtonProps {
  commits: CommitData[]
  meta: { project: string; repo: string; branch: string }
  optimizedTitles?: Map<string, string>
}

export function ExportButton({ commits, meta, optimizedTitles }: ExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false)
  const [snackbar, setSnackbar] = useState<{ open: boolean; severity: 'success' | 'error'; message: string }>({
    open: false,
    severity: 'success',
    message: '',
  })

  const handleExport = async () => {
    setIsExporting(true)
    try {
      // If optimized titles exist, merge them into commits for export
      const exportCommits = optimizedTitles && optimizedTitles.size > 0
        ? commits.map((c) => ({
            ...c,
            title: optimizedTitles.get(c.hash) || c.title,
          }))
        : commits
      const base64 = await exportToExcelAction({ data: { commits: exportCommits, meta } })

      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
      const blob = new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `commits-${meta.project}-${meta.repo}.xlsx`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      setSnackbar({ open: true, severity: 'success', message: 'Excel file exported successfully!' })
    } catch (err) {
      console.error('Export failed:', err)
      setSnackbar({ open: true, severity: 'error', message: 'Failed to export. Check console for details.' })
    } finally {
      setIsExporting(false)
    }
  }

  if (commits.length === 0) return null

  return (
    <>
      <LoadingButton
        variant="outlined"
        loading={isExporting}
        startIcon={<FileDownloadIcon />}
        onClick={handleExport}
        sx={{
          borderColor: 'divider',
          color: 'text.primary',
          '&:hover': {
            borderColor: 'rgba(255,255,255,0.2)',
            backgroundColor: 'rgba(255,255,255,0.05)',
          },
        }}
      >
        Export Excel
      </LoadingButton>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={snackbar.severity}
          variant="filled"
          onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  )
}
