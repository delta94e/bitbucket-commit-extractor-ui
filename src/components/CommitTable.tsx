import { useState, useMemo } from 'react'
import Box from '@mui/material/Box'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TableSortLabel from '@mui/material/TableSortLabel'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import InboxIcon from '@mui/icons-material/Inbox'
import type { CommitData } from '~/lib/bitbucket-api'

type SortKey = 'taskId' | 'title' | 'author' | 'date'
type SortDir = 'asc' | 'desc'

interface CommitTableProps {
  commits: CommitData[]
  optimizedTitles?: Map<string, string>
}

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

// Extract Karma type and render as colored chip
function KarmaTitle({ text }: { text: string }) {
  const match = text.match(/^(feat|fix|docs|style|refactor|test|chore|perf|ci|build)(\([^)]+\))?:\s*(.*)/)
  if (!match) return <>{text}</>

  const type = match[1]
  const scope = match[2] || ''
  const subject = match[3]

  const typeColors: Record<string, 'success' | 'error' | 'info' | 'warning' | 'secondary' | 'primary' | 'default'> = {
    feat: 'success',
    fix: 'error',
    docs: 'info',
    refactor: 'warning',
    style: 'secondary',
    test: 'primary',
    chore: 'default',
    perf: 'warning',
    ci: 'info',
    build: 'default',
  }

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
      <Chip
        label={type}
        size="small"
        color={typeColors[type] || 'default'}
        sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase' }}
      />
      {scope && (
        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
          {scope}
        </Typography>
      )}
      <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
        {subject}
      </Typography>
    </Box>
  )
}

interface HeadCell {
  id: SortKey | null
  label: string
  sortable: boolean
  width?: string | number
}

const baseHeadCells: HeadCell[] = [
  { id: 'taskId', label: 'Task ID', sortable: true, width: 120 },
  { id: 'title', label: 'Title', sortable: true },
  { id: null, label: 'Sprint', sortable: false, width: 100 },
  { id: 'author', label: 'Owner', sortable: true, width: 160 },
  { id: null, label: 'Status', sortable: false, width: 100 },
  { id: 'date', label: 'Start Date', sortable: true, width: 160 },
  { id: null, label: 'End Date', sortable: false, width: 120 },
]

export function CommitTable({ commits, optimizedTitles }: CommitTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('date')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  const hasOptimized = optimizedTitles && optimizedTitles.size > 0

  const headCells = useMemo(() => {
    if (!hasOptimized) return baseHeadCells
    // Insert "Optimized Title" after "Title"
    const cells = [...baseHeadCells]
    const titleIdx = cells.findIndex((c) => c.id === 'title')
    cells.splice(titleIdx + 1, 0, {
      id: null,
      label: '✨ Optimized Title',
      sortable: false,
    })
    return cells
  }, [hasOptimized])

  const sorted = useMemo(() => {
    return [...commits].sort((a, b) => {
      let cmp = 0
      switch (sortKey) {
        case 'taskId':
          cmp = a.taskId.localeCompare(b.taskId)
          break
        case 'title':
          cmp = a.title.localeCompare(b.title)
          break
        case 'author':
          cmp = a.author.localeCompare(b.author)
          break
        case 'date':
          cmp = new Date(a.date).getTime() - new Date(b.date).getTime()
          break
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [commits, sortKey, sortDir])

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  if (commits.length === 0) {
    return (
      <Box
        sx={{
          textAlign: 'center',
          py: 8,
          px: 3,
          color: 'text.secondary',
        }}
      >
        <InboxIcon sx={{ fontSize: 56, mb: 2, opacity: 0.3, color: 'text.secondary' }} />
        <Typography variant="h6" sx={{ mb: 0.5, color: 'text.secondary', fontWeight: 500 }}>
          No commits yet
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', opacity: 0.7 }}>
          Configure the form above and click "Fetch Commits" to get started.
        </Typography>
      </Box>
    )
  }

  return (
    <TableContainer
      component={Paper}
      sx={{
        background: 'transparent',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        maxHeight: 600,
        '&::-webkit-scrollbar': {
          width: 6,
          height: 6,
        },
        '&::-webkit-scrollbar-thumb': {
          backgroundColor: 'rgba(255,255,255,0.1)',
          borderRadius: 3,
        },
      }}
    >
      <Table stickyHeader size="small">
        <TableHead>
          <TableRow>
            {headCells.map((cell, idx) => (
              <TableCell
                key={idx}
                sx={{ width: cell.width }}
              >
                {cell.sortable && cell.id ? (
                  <TableSortLabel
                    active={sortKey === cell.id}
                    direction={sortKey === cell.id ? sortDir : 'asc'}
                    onClick={() => handleSort(cell.id as SortKey)}
                    sx={{
                      color: 'inherit !important',
                      '& .MuiTableSortLabel-icon': {
                        color: 'primary.light !important',
                      },
                    }}
                  >
                    {cell.label}
                  </TableSortLabel>
                ) : (
                  cell.label
                )}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {sorted.map((commit) => (
            <TableRow key={commit.hash} hover>
              <TableCell
                sx={{
                  color: 'primary.light',
                  fontWeight: 600,
                  fontFamily: "'SF Mono', 'Fira Code', monospace",
                  fontSize: '0.8rem',
                  whiteSpace: 'nowrap',
                }}
              >
                {commit.taskId || '—'}
              </TableCell>
              <TableCell sx={{ maxWidth: 400, wordBreak: 'break-word' }}>
                {commit.title}
              </TableCell>
              {hasOptimized && (
                <TableCell sx={{ maxWidth: 400, wordBreak: 'break-word' }}>
                  <KarmaTitle text={optimizedTitles.get(commit.hash) || commit.title} />
                </TableCell>
              )}
              <TableCell />
              <TableCell>{commit.author}</TableCell>
              <TableCell />
              <TableCell
                sx={{
                  whiteSpace: 'nowrap',
                  fontFamily: "'SF Mono', 'Fira Code', monospace",
                  fontSize: '0.8rem',
                }}
              >
                {formatDate(commit.date)}
              </TableCell>
              <TableCell />
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}
