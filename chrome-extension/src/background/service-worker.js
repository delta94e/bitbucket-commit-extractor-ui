// ── Background Service Worker ──
// Handles all Bitbucket API calls to bypass CORS restrictions

// ── Merge detection ──
const MERGE_PATTERNS = [
  /^Pull request #\d+/i,
  /^Merge pull request/i,
  /^Merge branch/i,
  /^Merge remote/i,
  /^Merged in /i,
];

function isMergeCommit(message) {
  return MERGE_PATTERNS.some((p) => p.test(message));
}

function extractTaskId(message) {
  const match = message.match(/^([A-Z][A-Z0-9]+-\d+)/);
  return match ? match[1] : '';
}

function extractTitle(message) {
  const cleaned = message.replace(/^[A-Z][A-Z0-9]+-\d+[\s:.\-–—]*/, '').trim();
  return cleaned.split('\n')[0];
}

// ── Generic Bitbucket API request ──
async function makeRequest(url, token) {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });

  if (response.status === 401) {
    throw new Error('Authentication failed (401). Check your Personal Access Token.');
  }
  if (response.status === 404) {
    throw new Error('Not found (404). Check project key, repo slug, and branch name.');
  }
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`API error (${response.status}): ${text.substring(0, 300)}`);
  }

  return response.json();
}

// ── Fetch all projects ──
async function fetchProjects({ baseUrl, token }) {
  const all = [];
  let start = 0;
  let isLastPage = false;

  while (!isLastPage) {
    const url = `${baseUrl}/rest/api/1.0/projects?start=${start}&limit=100`;
    const data = await makeRequest(url, token);
    if (data?.values) {
      for (const p of data.values) {
        all.push({ key: p.key, name: p.name });
      }
    }
    isLastPage = data?.isLastPage ?? true;
    start = data?.nextPageStart ?? start + 100;
  }

  return all.sort((a, b) => a.key.localeCompare(b.key));
}

// ── Fetch repos for a project ──
async function fetchRepos({ baseUrl, token, project }) {
  const all = [];
  let start = 0;
  let isLastPage = false;

  while (!isLastPage) {
    const url = `${baseUrl}/rest/api/1.0/projects/${project}/repos?start=${start}&limit=100`;
    const data = await makeRequest(url, token);
    if (data?.values) {
      for (const r of data.values) {
        all.push({ slug: r.slug, name: r.name });
      }
    }
    isLastPage = data?.isLastPage ?? true;
    start = data?.nextPageStart ?? start + 100;
  }

  return all.sort((a, b) => a.name.localeCompare(b.name));
}

// ── Fetch branches for a repo ──
async function fetchBranches({ baseUrl, token, project, repo }) {
  const all = [];
  let start = 0;
  let isLastPage = false;

  while (!isLastPage) {
    const url = `${baseUrl}/rest/api/1.0/projects/${project}/repos/${repo}/branches?start=${start}&limit=100`;
    const data = await makeRequest(url, token);
    if (data?.values) {
      for (const b of data.values) {
        all.push({
          id: b.id,
          displayId: b.displayId,
          isDefault: b.isDefault ?? false,
        });
      }
    }
    isLastPage = data?.isLastPage ?? true;
    start = data?.nextPageStart ?? start + 100;
  }

  return all.sort((a, b) => {
    if (a.isDefault) return -1;
    if (b.isDefault) return 1;
    return a.displayId.localeCompare(b.displayId);
  });
}

// ── Fetch commits ──
async function fetchCommits(options) {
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
  } = options;

  const maxLimit = limit === 0 ? Infinity : limit;
  const allCommits = [];
  let start = 0;
  const pageSize = 100;
  let isLastPage = false;

  const sinceDate = since ? new Date(since) : null;
  const untilDate = until ? new Date(until + 'T23:59:59') : null;
  const authorLower = author?.toLowerCase() || null;

  while (!isLastPage && allCommits.length < maxLimit) {
    const queryParams = new URLSearchParams({
      until: `refs/heads/${branch}`,
      start: start.toString(),
      limit: pageSize.toString(),
      merges: 'include',
    });

    const url = `${baseUrl}/rest/api/1.0/projects/${project}/repos/${repo}/commits?${queryParams.toString()}`;
    const data = await makeRequest(url, token);

    if (!data || !data.values) {
      throw new Error(
        `Unexpected API response. Check credentials and URL.\nResponse: ${JSON.stringify(data).substring(0, 200)}`
      );
    }

    for (const commit of data.values) {
      const commitDate = new Date(commit.authorTimestamp);
      const message = (commit.message || '').trim();
      const commitAuthor = commit.author?.displayName || commit.author?.name || 'Unknown';

      if (sinceDate && commitDate < sinceDate) {
        isLastPage = true;
        break;
      }
      if (untilDate && commitDate > untilDate) continue;
      if (excludeMerges && isMergeCommit(message)) continue;
      if (authorLower && !commitAuthor.toLowerCase().includes(authorLower)) continue;

      allCommits.push({
        hash: commit.id,
        shortHash: commit.displayId,
        message,
        author: commitAuthor,
        authorEmail: commit.author?.emailAddress || '',
        date: commitDate.toISOString(),
        taskId: extractTaskId(message),
        title: extractTitle(message),
      });

      if (allCommits.length >= maxLimit) break;
    }

    isLastPage = isLastPage || data.isLastPage;
    start = data.nextPageStart || start + pageSize;
  }

  return allCommits;
}

// ── Fetch commit changes + diff ──
async function fetchCommitChanges({ baseUrl, token, project, repo, commitId }) {
  const changesUrl = `${baseUrl}/rest/api/1.0/projects/${project}/repos/${repo}/commits/${commitId}/changes?limit=20`;
  const changesData = await makeRequest(changesUrl, token);

  if (!changesData || !changesData.values) return [];

  const files = changesData.values.map((v) => ({
    path: v.path?.toString || v.path?.name || v.path || '',
    type: v.type || 'MODIFY',
  }));

  // Fetch diff content
  const diffUrl = `${baseUrl}/rest/api/1.0/projects/${project}/repos/${repo}/commits/${commitId}/diff?contextLines=0&whitespace=IGNORE_ALL`;
  try {
    const diffData = await makeRequest(diffUrl, token);

    if (diffData && diffData.diffs) {
      const MAX_FILES = 5;
      const MAX_LINES_PER_FILE = 20;

      for (const diff of diffData.diffs.slice(0, MAX_FILES)) {
        const filePath = diff.destination?.toString || diff.source?.toString || '';
        const file = files.find(
          (f) => f.path === filePath || filePath.includes(f.path) || f.path.includes(filePath)
        );

        if (file && diff.hunks) {
          const lines = [];
          for (const hunk of diff.hunks) {
            for (const seg of hunk.segments || []) {
              const prefix = seg.type === 'ADDED' ? '+' : seg.type === 'REMOVED' ? '-' : ' ';
              for (const line of seg.lines || []) {
                if (lines.length < MAX_LINES_PER_FILE) {
                  lines.push(`${prefix} ${line.line}`);
                }
              }
            }
          }
          if (lines.length > 0) {
            file.diff = lines.join('\n');
          }
        }
      }
    }
  } catch {
    // Diff fetch failed — continue with file list only
  }

  return files;
}

// ── Message handler ──
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const { action, data } = request;

  const handlers = {
    FETCH_PROJECTS: () => fetchProjects(data),
    FETCH_REPOS: () => fetchRepos(data),
    FETCH_BRANCHES: () => fetchBranches(data),
    FETCH_COMMITS: () => fetchCommits(data),
    FETCH_COMMIT_CHANGES: () => fetchCommitChanges(data),
  };

  const handler = handlers[action];
  if (!handler) {
    sendResponse({ error: `Unknown action: ${action}` });
    return false;
  }

  handler()
    .then((result) => sendResponse({ result }))
    .catch((err) => sendResponse({ error: err.message || 'Unknown error' }));

  return true; // Keep message channel open for async response
});

// ── Open new tab on extension icon click ──
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('src/popup/popup.html') });
});
