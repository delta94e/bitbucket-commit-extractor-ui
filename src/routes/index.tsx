import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import Container from '@mui/material/Container'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Paper from '@mui/material/Paper'
import Alert from '@mui/material/Alert'
import LinearProgress from '@mui/material/LinearProgress'
import Chip from '@mui/material/Chip'
import Fade from '@mui/material/Fade'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import CommitIcon from '@mui/icons-material/Commit'
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh'
import { CommitForm } from '../components/CommitForm'
import { CommitTable } from '../components/CommitTable'
import { ExportButton } from '../components/ExportButton'
import { fetchCommitsAction, optimizeTitlesAction } from '../server/bitbucket'
import type { CommitData, FetchOptions } from '../lib/bitbucket-api'

export const Route = createFileRoute('/')(
  {
  component: Home,
})

function Home() {
  const [commits, setCommits] = useState<CommitData[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [meta, setMeta] = useState<{ project: string; repo: string; branch: string } | null>(null)

  // AI optimization state
  const [optimizedTitles, setOptimizedTitles] = useState<Map<string, string>>(new Map())
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [optimizeError, setOptimizeError] = useState<string | null>(null)
  const [geminiKey, setGeminiKey] = useState('')
  const [connectionInfo, setConnectionInfo] = useState<{ baseUrl: string; token: string; project: string; repo: string; proxy?: string } | null>(null)

  const handleFetch = async (options: FetchOptions & { geminiApiKey?: string }) => {
    setIsLoading(true)
    setError(null)
    setCommits([])
    setOptimizedTitles(new Map())
    setOptimizeError(null)
    if (options.geminiApiKey) setGeminiKey(options.geminiApiKey)
    setConnectionInfo({
      baseUrl: options.baseUrl,
      token: options.token,
      project: options.project,
      repo: options.repo,
      proxy: options.proxy,
    })

    try {
      const result = await fetchCommitsAction({ data: options })
      setCommits(result)
      setMeta({
        project: options.project,
        repo: options.repo,
        branch: options.branch,
      })
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  const handleOptimize = async () => {
    if (!geminiKey) {
      setOptimizeError('Please enter your Gemini API Key in the Connection section above.')
      return
    }
    if (!connectionInfo) {
      setOptimizeError('Please fetch commits first.')
      return
    }
    setIsOptimizing(true)
    setOptimizeError(null)

    try {
      const result = await optimizeTitlesAction({
        data: {
          apiKey: geminiKey,
          commits: commits.map((c) => ({ hash: c.hash, message: c.message, taskId: c.taskId })),
          ...connectionInfo,
        },
      })
      const map = new Map<string, string>()
      for (const item of result) {
        map.set(item.hash, item.optimizedTitle)
      }
      setOptimizedTitles(map)
    } catch (err: any) {
      setOptimizeError(err?.message || 'Failed to optimize titles')
    } finally {
      setIsOptimizing(false)
    }
  }

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 4 } }}>
      {/* Header */}
      <Box sx={{ textAlign: 'center', mb: 4 }}>
        <Typography
          variant="h4"
          component="h1"
          sx={{
            background: 'linear-gradient(135deg, #6366f1 0%, #a78bfa 50%, #ec4899 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            mb: 1,
          }}
        >
          ⚡ Bitbucket Commit Extractor
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Extract commit messages from Bitbucket Server and export to Excel
        </Typography>
      </Box>

      {/* Form */}
      <CommitForm onSubmit={handleFetch} isLoading={isLoading} />

      {/* Error Alert */}
      <Fade in={!!error}>
        <Box>
          {error && (
            <Alert
              severity="error"
              variant="outlined"
              sx={{ mb: 2 }}
              onClose={() => setError(null)}
            >
              {error}
            </Alert>
          )}
        </Box>
      </Fade>

      {/* Loading */}
      {isLoading && (
        <Paper sx={{ p: 4, mb: 2, textAlign: 'center', background: 'rgba(17,24,39,0.85)' }}>
          <LinearProgress
            sx={{
              mb: 2,
              borderRadius: 1,
              backgroundColor: 'rgba(99,102,241,0.12)',
              '& .MuiLinearProgress-bar': {
                background: 'linear-gradient(90deg, #6366f1, #a78bfa)',
              },
            }}
          />
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Fetching commits from Bitbucket Server...
          </Typography>
        </Paper>
      )}

      {/* Results */}
      {!isLoading && commits.length > 0 && (
        <Fade in>
          <Paper sx={{ p: { xs: 2, md: 3 }, background: 'rgba(17,24,39,0.85)' }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 1.5,
                mb: 2,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                <Chip
                  icon={<CommitIcon />}
                  label={`${commits.length} commits found`}
                  color="primary"
                  variant="outlined"
                  sx={{ fontWeight: 600 }}
                />
                <Button
                  variant={optimizedTitles.size > 0 ? 'outlined' : 'contained'}
                  size="small"
                  startIcon={isOptimizing ? <CircularProgress size={16} /> : <AutoFixHighIcon />}
                  onClick={handleOptimize}
                  disabled={isOptimizing}
                  color={optimizedTitles.size > 0 ? 'success' : 'secondary'}
                  sx={{
                    background: optimizedTitles.size > 0 ? undefined : 'linear-gradient(135deg, #a78bfa, #ec4899)',
                    '&:hover': optimizedTitles.size > 0 ? undefined : {
                      background: 'linear-gradient(135deg, #818cf8, #db2777)',
                    },
                  }}
                >
                  {isOptimizing
                    ? 'Optimizing...'
                    : optimizedTitles.size > 0
                      ? `✓ ${optimizedTitles.size} Optimized`
                      : '✨ Optimize Titles (AI)'}
                </Button>
              </Box>
              {meta && <ExportButton commits={commits} meta={meta} optimizedTitles={optimizedTitles} />}
            </Box>

            {/* Optimize Error */}
            {optimizeError && (
              <Alert severity="warning" variant="outlined" sx={{ mb: 2 }} onClose={() => setOptimizeError(null)}>
                {optimizeError}
              </Alert>
            )}

            <CommitTable commits={commits} optimizedTitles={optimizedTitles} />
          </Paper>
        </Fade>
      )}

      {/* Empty State */}
      {!isLoading && !error && commits.length === 0 && !meta && (
        <Paper sx={{ background: 'rgba(17,24,39,0.85)' }}>
          <CommitTable commits={[]} />
        </Paper>
      )}
    </Container>
  )
}
