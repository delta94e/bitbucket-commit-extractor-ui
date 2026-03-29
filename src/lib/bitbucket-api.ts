import * as https from 'node:https'
import * as http from 'node:http'
import * as tls from 'node:tls'

// ── Types ──

export interface CommitData {
  hash: string
  shortHash: string
  message: string
  author: string
  authorEmail: string
  date: string // ISO string for serialization
  taskId: string
  title: string
}

export interface FetchOptions {
  baseUrl: string
  project: string
  repo: string
  branch: string
  token: string
  limit?: number
  since?: string
  until?: string
  author?: string
  excludeMerges?: boolean
  proxy?: string
}

// ── Merge detection ──

const MERGE_PATTERNS = [
  /^Pull request #\d+/i,
  /^Merge pull request/i,
  /^Merge branch/i,
  /^Merge remote/i,
  /^Merged in /i,
]

function isMergeCommit(message: string): boolean {
  return MERGE_PATTERNS.some((p) => p.test(message))
}

// ── Task ID extraction ──

function extractTaskId(message: string): string {
  const match = message.match(/^([A-Z][A-Z0-9]+-\d+)/)
  return match ? match[1] : ''
}

function extractTitle(message: string): string {
  const cleaned = message.replace(/^[A-Z][A-Z0-9]+-\d+[\s:.\-–—]*/, '').trim()
  return cleaned.split('\n')[0]
}

// ── Main fetch function ──

export async function fetchCommits(options: FetchOptions): Promise<CommitData[]> {
  const {
    baseUrl,
    project,
    repo,
    branch,
    token,
    limit = 0,
    since,
    until,
    author,
    excludeMerges = true,
    proxy,
  } = options

  const maxLimit = limit === 0 ? Infinity : limit
  const allCommits: CommitData[] = []
  let start = 0
  const pageSize = 100
  let isLastPage = false

  // TanStack Start serializes `undefined` as `{$undefined: 0}` — normalize back
  const clean = (v: any): string | undefined =>
    typeof v === 'string' && v ? v : undefined

  const sinceDate = clean(since) ? new Date(since!) : null
  const untilDate = clean(until) ? new Date(until + 'T23:59:59') : null
  const authorLower = clean(author)?.toLowerCase() || null

  while (!isLastPage && allCommits.length < maxLimit) {
    const queryParams = new URLSearchParams({
      until: `refs/heads/${branch}`,
      start: start.toString(),
      limit: pageSize.toString(),
      merges: 'include',
    })

    const apiPath = `/rest/api/1.0/projects/${project}/repos/${repo}/commits?${queryParams.toString()}`
    const url = `${baseUrl}${apiPath}`

    const data = await makeRequest(url, token, proxy)

    if (!data || !data.values) {
      throw new Error(
        `Unexpected API response. Check credentials and URL.\nResponse: ${JSON.stringify(data).substring(0, 200)}`
      )
    }

    for (const commit of data.values) {
      const commitDate = new Date(commit.authorTimestamp)
      const message = (commit.message || '').trim()
      const commitAuthor = commit.author?.displayName || commit.author?.name || 'Unknown'

      if (sinceDate && commitDate < sinceDate) {
        isLastPage = true
        break
      }

      if (untilDate && commitDate > untilDate) continue
      if (excludeMerges && isMergeCommit(message)) continue
      if (authorLower && !commitAuthor.toLowerCase().includes(authorLower)) continue

      allCommits.push({
        hash: commit.id,
        shortHash: commit.displayId,
        message,
        author: commitAuthor,
        authorEmail: commit.author?.emailAddress || '',
        date: commitDate.toISOString(),
        taskId: extractTaskId(message),
        title: extractTitle(message),
      })

      if (allCommits.length >= maxLimit) break
    }

    isLastPage = isLastPage || data.isLastPage
    start = data.nextPageStart || start + pageSize
  }

  return allCommits
}

// ── Types for projects / repos / branches ──

export interface BitbucketProject {
  key: string
  name: string
}

export interface BitbucketRepo {
  slug: string
  name: string
}

export interface BitbucketBranch {
  id: string
  displayId: string
  isDefault: boolean
}

interface ConnectionOptions {
  baseUrl: string
  token: string
  proxy?: string
}

// ── Fetch all projects ──

export async function fetchProjects(opts: ConnectionOptions): Promise<BitbucketProject[]> {
  const { baseUrl, token, proxy } = opts
  const all: BitbucketProject[] = []
  let start = 0
  let isLastPage = false

  while (!isLastPage) {
    const url = `${baseUrl}/rest/api/1.0/projects?start=${start}&limit=100`
    const data = await makeRequest(url, token, proxy)
    if (data?.values) {
      for (const p of data.values) {
        all.push({ key: p.key, name: p.name })
      }
    }
    isLastPage = data?.isLastPage ?? true
    start = data?.nextPageStart ?? start + 100
  }

  return all.sort((a, b) => a.key.localeCompare(b.key))
}

// ── Fetch repos for a project ──

export async function fetchRepos(
  opts: ConnectionOptions & { project: string }
): Promise<BitbucketRepo[]> {
  const { baseUrl, token, proxy, project } = opts
  const all: BitbucketRepo[] = []
  let start = 0
  let isLastPage = false

  while (!isLastPage) {
    const url = `${baseUrl}/rest/api/1.0/projects/${project}/repos?start=${start}&limit=100`
    const data = await makeRequest(url, token, proxy)
    if (data?.values) {
      for (const r of data.values) {
        all.push({ slug: r.slug, name: r.name })
      }
    }
    isLastPage = data?.isLastPage ?? true
    start = data?.nextPageStart ?? start + 100
  }

  return all.sort((a, b) => a.name.localeCompare(b.name))
}

// ── Fetch branches for a repo ──

export async function fetchBranches(
  opts: ConnectionOptions & { project: string; repo: string }
): Promise<BitbucketBranch[]> {
  const { baseUrl, token, proxy, project, repo } = opts
  const all: BitbucketBranch[] = []
  let start = 0
  let isLastPage = false

  while (!isLastPage) {
    const url = `${baseUrl}/rest/api/1.0/projects/${project}/repos/${repo}/branches?start=${start}&limit=100`
    const data = await makeRequest(url, token, proxy)
    if (data?.values) {
      for (const b of data.values) {
        all.push({
          id: b.id,
          displayId: b.displayId,
          isDefault: b.isDefault ?? false,
        })
      }
    }
    isLastPage = data?.isLastPage ?? true
    start = data?.nextPageStart ?? start + 100
  }

  // Put default branch first
  return all.sort((a, b) => {
    if (a.isDefault) return -1
    if (b.isDefault) return 1
    return a.displayId.localeCompare(b.displayId)
  })
}

// ── Fetch commit changes (files added/modified/deleted) + diff content ──

export interface CommitChange {
  path: string
  type: 'ADD' | 'MODIFY' | 'DELETE' | 'MOVE' | 'COPY'
  diff?: string // truncated diff content
}

export async function fetchCommitChanges(
  baseUrl: string,
  token: string,
  project: string,
  repo: string,
  commitId: string,
  proxyUrl?: string,
): Promise<CommitChange[]> {
  // Fetch file list
  const changesUrl = `${baseUrl}/rest/api/1.0/projects/${project}/repos/${repo}/commits/${commitId}/changes?limit=20`
  const changesData = await makeRequest(changesUrl, token, proxyUrl)

  if (!changesData || !changesData.values) return []

  const files: CommitChange[] = changesData.values.map((v: any) => ({
    path: v.path?.toString || v.path?.name || v.path || '',
    type: v.type || 'MODIFY',
  }))

  // Fetch diff content (limit to first 5 files to save tokens)
  const diffUrl = `${baseUrl}/rest/api/1.0/projects/${project}/repos/${repo}/commits/${commitId}/diff?contextLines=0&whitespace=IGNORE_ALL`
  try {
    const diffData = await makeRequest(diffUrl, token, proxyUrl)

    if (diffData && diffData.diffs) {
      const MAX_FILES = 5
      const MAX_LINES_PER_FILE = 20

      for (const diff of diffData.diffs.slice(0, MAX_FILES)) {
        const filePath = diff.destination?.toString || diff.source?.toString || ''
        const file = files.find((f) => f.path === filePath || filePath.includes(f.path) || f.path.includes(filePath))

        if (file && diff.hunks) {
          const lines: string[] = []
          for (const hunk of diff.hunks) {
            for (const seg of (hunk.segments || [])) {
              const prefix = seg.type === 'ADDED' ? '+' : seg.type === 'REMOVED' ? '-' : ' '
              for (const line of (seg.lines || [])) {
                if (lines.length < MAX_LINES_PER_FILE) {
                  lines.push(`${prefix} ${line.line}`)
                }
              }
            }
          }
          if (lines.length > 0) {
            file.diff = lines.join('\n')
          }
        }
      }
    }
  } catch {
    // Diff fetch failed — continue with file list only
  }

  return files
}

// ── HTTP request helpers ──

function makeRequest(url: string, token: string, proxyUrl?: string): Promise<any> {
  const parsedUrl = new URL(url)
  const isHttps = parsedUrl.protocol === 'https:'
  const targetHost = parsedUrl.hostname
  const targetPort = parseInt(parsedUrl.port) || (isHttps ? 443 : 80)

  const requestHeaders = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  }

  function handleResponse(statusCode: number, body: string): any {
    if (statusCode === 401) {
      throw new Error('Authentication failed (401). Check your Personal Access Token.')
    }
    if (statusCode === 404) {
      throw new Error('Not found (404). Check project key, repo slug, and branch name.')
    }
    if (statusCode >= 400) {
      throw new Error(`API error (${statusCode}): ${body.substring(0, 300)}`)
    }
    try {
      return JSON.parse(body)
    } catch {
      throw new Error(`Failed to parse API response: ${body.substring(0, 200)}`)
    }
  }

  // Direct request (no proxy)
  if (!proxyUrl) {
    return new Promise((resolve, reject) => {
      const client = isHttps ? https : http
      const req = client.request(
        {
          hostname: targetHost,
          port: targetPort,
          path: parsedUrl.pathname + parsedUrl.search,
          method: 'GET',
          headers: requestHeaders,
          rejectUnauthorized: false,
        },
        (res) => {
          const chunks: Buffer[] = []
          res.on('data', (chunk: Buffer) => chunks.push(chunk))
          res.on('end', () => {
            const body = Buffer.concat(chunks).toString('utf-8')
            try {
              resolve(handleResponse(res.statusCode || 500, body))
            } catch (err) {
              reject(err)
            }
          })
        }
      )
      req.on('error', (err) => reject(new Error(`Request failed: ${err.message}`)))
      req.end()
    })
  }

  // Proxied request via HTTP CONNECT tunnel
  return new Promise((resolve, reject) => {
    const proxy = new URL(proxyUrl)
    const proxyAuth = proxy.username
      ? `${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`
      : null

    const connectHeaders: Record<string, string> = {
      Host: `${targetHost}:${targetPort}`,
    }
    if (proxyAuth) {
      connectHeaders['Proxy-Authorization'] = 'Basic ' + Buffer.from(proxyAuth).toString('base64')
    }

    const connectReq = http.request({
      hostname: proxy.hostname,
      port: parseInt(proxy.port) || 9090,
      method: 'CONNECT',
      path: `${targetHost}:${targetPort}`,
      headers: connectHeaders,
    })

    connectReq.on('connect', (_res, socket) => {
      if (_res.statusCode !== 200) {
        reject(new Error(`Proxy CONNECT failed (${_res.statusCode}). Check proxy credentials.`))
        socket.destroy()
        return
      }

      // Use Node's https.request over the tunneled socket — Node handles
      // chunked transfer-encoding, content-length, and encoding natively.
      const tunnelReq = https.request(
        {
          hostname: targetHost,
          port: targetPort,
          path: parsedUrl.pathname + parsedUrl.search,
          method: 'GET',
          headers: requestHeaders,
          createConnection: () => tls.connect({
            host: targetHost,
            socket: socket as any,
            rejectUnauthorized: false,
            servername: targetHost,
          }),
        },
        (res) => {
          const chunks: Buffer[] = []
          res.on('data', (chunk: Buffer) => chunks.push(chunk))
          res.on('end', () => {
            const body = Buffer.concat(chunks).toString('utf-8')
            try {
              resolve(handleResponse(res.statusCode || 500, body))
            } catch (err) {
              reject(err)
            }
          })
        }
      )

      tunnelReq.on('error', (err) => reject(new Error(`TLS tunnel error: ${err.message}`)))
      tunnelReq.end()
    })

    connectReq.on('error', (err) => reject(new Error(`Proxy connection failed: ${err.message}`)))
    connectReq.end()
  })
}
