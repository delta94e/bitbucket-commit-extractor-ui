import { createServerFn } from '@tanstack/react-start'
import {
  fetchCommits,
  fetchProjects,
  fetchRepos,
  fetchBranches,
  fetchCommitChanges,
  type FetchOptions,
  type CommitData,
  type BitbucketProject,
  type BitbucketRepo,
  type BitbucketBranch,
} from '~/lib/bitbucket-api'
import { generateExcelBuffer } from '~/lib/excel-export'
import { optimizeCommitTitles } from '~/lib/ai'

// ── Connection options shared by project/repo/branch fetchers ──

interface ConnectInput {
  baseUrl: string
  token: string
  proxy?: string
}

// ── Fetch projects ──

export const fetchProjectsAction = createServerFn({ method: 'POST' })
  .validator((data: ConnectInput) => data)
  .handler(async ({ data }): Promise<BitbucketProject[]> => {
    return fetchProjects(data)
  })

// ── Fetch repos ──

export const fetchReposAction = createServerFn({ method: 'POST' })
  .validator((data: ConnectInput & { project: string }) => data)
  .handler(async ({ data }): Promise<BitbucketRepo[]> => {
    return fetchRepos(data)
  })

// ── Fetch branches ──

export const fetchBranchesAction = createServerFn({ method: 'POST' })
  .validator((data: ConnectInput & { project: string; repo: string }) => data)
  .handler(async ({ data }): Promise<BitbucketBranch[]> => {
    return fetchBranches(data)
  })

// ── Fetch commits ──

export const fetchCommitsAction = createServerFn({ method: 'POST' })
  .validator((data: FetchOptions) => data)
  .handler(async ({ data }): Promise<CommitData[]> => {
    const commits = await fetchCommits(data)
    return commits
  })

// ── Export to Excel ──

interface ExportInput {
  commits: CommitData[]
  meta: { project: string; repo: string; branch: string }
}

export const exportToExcelAction = createServerFn({ method: 'POST' })
  .validator((data: ExportInput) => data)
  .handler(async ({ data }): Promise<string> => {
    const buffer = await generateExcelBuffer(data.commits, data.meta)
    return buffer.toString('base64')
  })

// ── AI: Optimize commit titles to Karma convention ──

interface OptimizeInput {
  apiKey: string
  commits: { hash: string; message: string; taskId?: string }[]
  baseUrl: string
  token: string
  project: string
  repo: string
  proxy?: string
}

// Simple Union-Find for clustering commits by shared files
class UnionFind {
  private parent: Map<string, string> = new Map()
  find(x: string): string {
    if (!this.parent.has(x)) this.parent.set(x, x)
    if (this.parent.get(x) !== x) this.parent.set(x, this.find(this.parent.get(x)!))
    return this.parent.get(x)!
  }
  union(a: string, b: string) {
    const ra = this.find(a), rb = this.find(b)
    if (ra !== rb) this.parent.set(ra, rb)
  }
}

export const optimizeTitlesAction = createServerFn({ method: 'POST' })
  .validator((data: OptimizeInput) => data)
  .handler(async ({ data }) => {
    const { apiKey, commits, baseUrl, token, project, repo, proxy } = data

    // Step 1: Fetch changes for each commit
    const changesMap = new Map<string, { path: string; type: string; diff?: string }[]>()
    const fetchBatch = 5
    for (let i = 0; i < commits.length; i += fetchBatch) {
      const batch = commits.slice(i, i + fetchBatch)
      const results = await Promise.allSettled(
        batch.map(async (c) => {
          const changes = await fetchCommitChanges(baseUrl, token, project, repo, c.hash, proxy)
          return { hash: c.hash, changes }
        })
      )
      for (const r of results) {
        if (r.status === 'fulfilled') changesMap.set(r.value.hash, r.value.changes)
      }
    }

    // Step 2: Cluster commits by shared files using Union-Find
    const uf = new UnionFind()
    const fileToCommit = new Map<string, string>() // file path → first commit hash

    for (const c of commits) {
      const changes = changesMap.get(c.hash) || []
      for (const ch of changes) {
        if (fileToCommit.has(ch.path)) {
          // This file was also changed by another commit → union them
          uf.union(c.hash, fileToCommit.get(ch.path)!)
        } else {
          fileToCommit.set(ch.path, c.hash)
        }
      }
    }

    // Step 3: Build groups from clusters
    const clusters = new Map<string, typeof commits>()
    for (const c of commits) {
      const root = uf.find(c.hash)
      const group = clusters.get(root) || []
      group.push(c)
      clusters.set(root, group)
    }

    // Step 4: Build grouped AI entries
    const groupedEntries: { groupKey: string; hashes: string[]; message: string; changes: { path: string; type: string; diff?: string }[] }[] = []
    for (const [root, group] of clusters) {
      const combinedMessage = group.length === 1
        ? group[0].message
        : group.map((c) => c.message).join(' | ')

      // Merge all file changes (deduplicated, keep diff)
      const allChanges = new Map<string, { type: string; diff?: string }>()
      for (const c of group) {
        for (const ch of (changesMap.get(c.hash) || [])) {
          const existing = allChanges.get(ch.path)
          allChanges.set(ch.path, {
            type: ch.type,
            diff: existing?.diff ? existing.diff + '\n' + (ch.diff || '') : ch.diff,
          })
        }
      }

      groupedEntries.push({
        groupKey: root,
        hashes: group.map((c) => c.hash),
        message: combinedMessage,
        changes: Array.from(allChanges).map(([path, { type, diff }]) => ({ path, type, diff })),
      })
    }

    // Step 5: Send grouped entries to AI
    const aiInput = groupedEntries.map((g) => ({
      hash: g.groupKey,
      message: g.message,
      changes: g.changes,
    }))

    const aiResults = await optimizeCommitTitles(apiKey, aiInput)

    // Step 6: Map AI results back to all original commits
    const aiMap = new Map<string, string>()
    for (const r of aiResults) aiMap.set(r.hash, r.optimizedTitle)

    return commits.map((c) => ({
      hash: c.hash,
      optimizedTitle: aiMap.get(uf.find(c.hash)) || c.message,
    }))
  })
