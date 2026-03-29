// ── Bitbucket Commit Extractor — Chrome Extension Popup ──
import { loadSettings, saveSettings } from '../lib/storage.js';
import { optimizeCommitTitles } from '../lib/ai.js';
import { exportToExcel } from '../lib/excel-export.js';

// ═══════════════════════════════════════════
// State
// ═══════════════════════════════════════════
const state = {
  // Connection
  baseUrl: 'https://bitbucket.dev.aws.singtel.com',
  token: '',
  geminiApiKey: '',

  // Cascading data
  projects: [],
  repos: [],
  branches: [],

  // Selected values (manual input)
  project: 'GEITESHOP3',
  repo: 'astron-eshop-web',
  branch: 'nonprod-release',

  // Filters
  since: '',
  until: '',
  author: '',

  // UI State
  isConnecting: false,
  isConnected: false,
  isLoadingRepos: false,
  isLoadingBranches: false,
  isLoading: false,
  connectError: null,

  // Results
  commits: [],
  meta: null,
  error: null,

  // AI
  optimizedTitles: new Map(),
  isOptimizing: false,
  optimizeError: null,

  // Table sort
  sortKey: 'date',
  sortDir: 'desc',
};

// ═══════════════════════════════════════════
// DOM References
// ═══════════════════════════════════════════
const $ = (id) => document.getElementById(id);
const el = {
  form: $('commit-form'),
  baseUrl: $('baseUrl'),
  token: $('token'),
  geminiApiKey: $('geminiApiKey'),
  tokenHelper: $('token-helper'),

  connectBtn: $('connectBtn'),
  connectSpinner: $('connectSpinner'),
  connectIcon: $('connectIcon'),
  connectedIcon: $('connectedIcon'),
  connectText: $('connectText'),
  connectError: $('connectError'),
  projectCount: $('projectCount'),

  project: $('project'),
  repo: $('repo'),
  branch: $('branch'),
  projectDropdown: $('projectDropdown'),
  repoDropdown: $('repoDropdown'),
  branchDropdown: $('branchDropdown'),
  repoSpinner: $('repoSpinner'),
  branchSpinner: $('branchSpinner'),

  quickFilters: $('quickFilters'),
  since: $('since'),
  until: $('until'),
  author: $('author'),

  fetchBtn: $('fetchBtn'),
  fetchSpinner: $('fetchSpinner'),

  errorAlert: $('errorAlert'),
  errorText: $('errorText'),
  errorClose: $('errorClose'),

  loadingPanel: $('loadingPanel'),
  resultsPanel: $('resultsPanel'),
  emptyPanel: $('emptyPanel'),

  commitCount: $('commitCount'),
  commitCountText: $('commitCountText'),
  optimizeBtn: $('optimizeBtn'),
  optimizeText: $('optimizeText'),
  optimizeSpinner: $('optimizeSpinner'),
  exportBtn: $('exportBtn'),

  optimizeError: $('optimizeError'),
  optimizeErrorText: $('optimizeErrorText'),
  optimizeErrorClose: $('optimizeErrorClose'),

  tableHead: $('tableHead'),
  tableBody: $('tableBody'),

  toast: $('toast'),
  toastText: $('toastText'),
};

// ═══════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════

function sendMessage(action, data) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ action, data }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (response?.error) {
        reject(new Error(response.error));
        return;
      }
      resolve(response?.result);
    });
  });
}

function showToast(message, type = 'success') {
  el.toast.className = `toast show toast-${type}`;
  el.toastText.textContent = message;
  setTimeout(() => {
    el.toast.className = 'toast';
  }, 4000);
}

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

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ═══════════════════════════════════════════
// Autocomplete System
// ═══════════════════════════════════════════

function setupAutocomplete(inputEl, dropdownEl, getItems, onSelect) {
  let activeIndex = -1;

  function render(items) {
    dropdownEl.innerHTML = '';
    if (items.length === 0) {
      dropdownEl.classList.remove('open');
      return;
    }

    items.forEach((item, idx) => {
      const div = document.createElement('div');
      div.className = 'autocomplete-item' + (idx === activeIndex ? ' active' : '');
      div.innerHTML = item.html;
      div.addEventListener('mousedown', (e) => {
        e.preventDefault();
        onSelect(item.value);
        dropdownEl.classList.remove('open');
        inputEl.value = item.displayValue;
      });
      dropdownEl.appendChild(div);
    });

    dropdownEl.classList.add('open');
  }

  function filterAndRender() {
    const query = inputEl.value.toLowerCase();
    const allItems = getItems();
    const filtered = query
      ? allItems.filter((item) => item.searchText.toLowerCase().includes(query))
      : allItems;
    activeIndex = -1;
    render(filtered);
  }

  inputEl.addEventListener('focus', filterAndRender);
  inputEl.addEventListener('input', filterAndRender);

  inputEl.addEventListener('keydown', (e) => {
    const items = dropdownEl.querySelectorAll('.autocomplete-item');
    if (!items.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = Math.min(activeIndex + 1, items.length - 1);
      items.forEach((el, i) => el.classList.toggle('active', i === activeIndex));
      items[activeIndex]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = Math.max(activeIndex - 1, 0);
      items.forEach((el, i) => el.classList.toggle('active', i === activeIndex));
      items[activeIndex]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      items[activeIndex]?.dispatchEvent(new Event('mousedown'));
    } else if (e.key === 'Escape') {
      dropdownEl.classList.remove('open');
    }
  });

  inputEl.addEventListener('blur', () => {
    setTimeout(() => dropdownEl.classList.remove('open'), 200);
  });
}

// ═══════════════════════════════════════════
// Connection & Cascading
// ═══════════════════════════════════════════

function updateConnectButtonState() {
  const canConnect = !!el.baseUrl.value && !!el.token.value;
  el.connectBtn.disabled = canConnect ? false : true;

  const canFetch = !!el.token.value && !!el.project.value && !!el.repo.value && !!el.branch.value;
  el.fetchBtn.disabled = canFetch ? state.isLoading : true;
}

function setConnectState(connecting, connected, error) {
  state.isConnecting = connecting;
  state.isConnected = connected;
  state.connectError = error;

  el.connectSpinner.style.display = connecting ? 'block' : 'none';
  el.connectIcon.style.display = connecting || connected ? 'none' : 'block';
  el.connectedIcon.style.display = connected && !connecting ? 'block' : 'none';
  el.connectText.textContent = connecting
    ? 'Connecting...'
    : connected
      ? 'Connected'
      : 'Connect & Load Projects';
  el.connectBtn.disabled = connecting || !el.baseUrl.value || !el.token.value;
  el.connectBtn.classList.toggle('connected', connected);
  el.connectError.textContent = error || '';
  el.projectCount.style.display = connected && state.projects.length > 0 ? 'inline-flex' : 'none';
  if (state.projects.length > 0) {
    el.projectCount.textContent = `${state.projects.length} projects`;
  }
}

async function handleConnect() {
  if (!el.baseUrl.value || !el.token.value) return;

  setConnectState(true, false, null);

  try {
    state.projects = await sendMessage('FETCH_PROJECTS', {
      baseUrl: el.baseUrl.value,
      token: el.token.value,
    });
    setConnectState(false, true, null);

    // Auto-match existing project
    if (el.project.value) {
      const match = state.projects.find(
        (p) => p.key.toLowerCase() === el.project.value.toLowerCase()
      );
      if (match) {
        el.project.value = match.key;
        state.project = match.key;
        await loadReposForProject(match.key);

        // Auto-match existing repo
        if (el.repo.value) {
          const repoMatch = state.repos.find(
            (r) => r.slug.toLowerCase() === el.repo.value.toLowerCase()
          );
          if (repoMatch) {
            el.repo.value = repoMatch.slug;
            state.repo = repoMatch.slug;
            await loadBranchesForRepo(match.key, repoMatch.slug);
          }
        }
      }
    }
  } catch (err) {
    setConnectState(false, false, err.message);
  }
}

async function loadReposForProject(projectKey) {
  state.isLoadingRepos = true;
  el.repoSpinner.style.display = 'block';
  state.repos = [];
  state.branches = [];

  try {
    state.repos = await sendMessage('FETCH_REPOS', {
      baseUrl: el.baseUrl.value,
      token: el.token.value,
      project: projectKey,
    });
  } catch (err) {
    console.error('Failed to load repos:', err);
  } finally {
    state.isLoadingRepos = false;
    el.repoSpinner.style.display = 'none';
  }
}

async function loadBranchesForRepo(projectKey, repoSlug) {
  state.isLoadingBranches = true;
  el.branchSpinner.style.display = 'block';
  state.branches = [];

  try {
    state.branches = await sendMessage('FETCH_BRANCHES', {
      baseUrl: el.baseUrl.value,
      token: el.token.value,
      project: projectKey,
      repo: repoSlug,
    });

    // Auto-select default branch or match existing
    const branchVal = el.branch.value.toLowerCase();
    const match = state.branches.find((b) => b.displayId.toLowerCase() === branchVal);
    if (match) {
      el.branch.value = match.displayId;
      state.branch = match.displayId;
    } else {
      const defaultBranch = state.branches.find((b) => b.isDefault);
      if (defaultBranch) {
        el.branch.value = defaultBranch.displayId;
        state.branch = defaultBranch.displayId;
      }
    }
  } catch (err) {
    console.error('Failed to load branches:', err);
  } finally {
    state.isLoadingBranches = false;
    el.branchSpinner.style.display = 'none';
  }
  updateConnectButtonState();
}

// ═══════════════════════════════════════════
// Fetch Commits
// ═══════════════════════════════════════════

async function handleFetchCommits() {
  state.isLoading = true;
  state.error = null;
  state.commits = [];
  state.optimizedTitles = new Map();
  state.optimizeError = null;

  el.loadingPanel.style.display = 'block';
  el.resultsPanel.style.display = 'none';
  el.emptyPanel.style.display = 'none';
  el.errorAlert.style.display = 'none';
  el.fetchBtn.disabled = true;
  el.fetchSpinner.style.display = 'block';

  // Save settings
  saveSettings({
    baseUrl: el.baseUrl.value,
    project: el.project.value,
    repo: el.repo.value,
    branch: el.branch.value,
    token: el.token.value,
    geminiApiKey: el.geminiApiKey.value,
  });

  try {
    state.commits = await sendMessage('FETCH_COMMITS', {
      baseUrl: el.baseUrl.value,
      project: el.project.value,
      repo: el.repo.value,
      branch: el.branch.value,
      token: el.token.value,
      since: el.since.value || undefined,
      until: el.until.value || undefined,
      author: el.author.value || undefined,
      excludeMerges: true,
      limit: 0,
    });

    state.meta = {
      project: el.project.value,
      repo: el.repo.value,
      branch: el.branch.value,
    };

    state.geminiApiKey = el.geminiApiKey.value;

    renderResults();
  } catch (err) {
    state.error = err.message;
    el.errorText.textContent = err.message;
    el.errorAlert.style.display = 'flex';
    el.emptyPanel.style.display = 'block';
  } finally {
    state.isLoading = false;
    el.loadingPanel.style.display = 'none';
    el.fetchBtn.disabled = false;
    el.fetchSpinner.style.display = 'none';
  }
}

// ═══════════════════════════════════════════
// AI Optimization
// ═══════════════════════════════════════════

async function handleOptimize() {
  const apiKey = el.geminiApiKey.value || state.geminiApiKey;
  if (!apiKey) {
    state.optimizeError = 'Please enter your Gemini/Groq API Key in the Connection section above.';
    el.optimizeErrorText.textContent = state.optimizeError;
    el.optimizeError.style.display = 'flex';
    return;
  }

  state.isOptimizing = true;
  state.optimizeError = null;
  el.optimizeError.style.display = 'none';
  el.optimizeBtn.disabled = true;
  el.optimizeSpinner.style.display = 'block';
  el.optimizeText.textContent = 'Optimizing...';

  try {
    // Step 1: Fetch changes for each commit via background
    const changesMap = new Map();
    const fetchBatch = 5;
    for (let i = 0; i < state.commits.length; i += fetchBatch) {
      const batch = state.commits.slice(i, i + fetchBatch);
      const results = await Promise.allSettled(
        batch.map(async (c) => {
          const changes = await sendMessage('FETCH_COMMIT_CHANGES', {
            baseUrl: el.baseUrl.value,
            token: el.token.value,
            project: el.project.value,
            repo: el.repo.value,
            commitId: c.hash,
          });
          return { hash: c.hash, changes };
        })
      );
      for (const r of results) {
        if (r.status === 'fulfilled') changesMap.set(r.value.hash, r.value.changes);
      }
    }

    // Step 2: Cluster commits by shared files (Union-Find)
    const parent = new Map();
    function find(x) {
      if (!parent.has(x)) parent.set(x, x);
      if (parent.get(x) !== x) parent.set(x, find(parent.get(x)));
      return parent.get(x);
    }
    function union(a, b) {
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent.set(ra, rb);
    }

    const fileToCommit = new Map();
    for (const c of state.commits) {
      const changes = changesMap.get(c.hash) || [];
      for (const ch of changes) {
        if (fileToCommit.has(ch.path)) {
          union(c.hash, fileToCommit.get(ch.path));
        } else {
          fileToCommit.set(ch.path, c.hash);
        }
      }
    }

    // Step 3: Build groups
    const clusters = new Map();
    for (const c of state.commits) {
      const root = find(c.hash);
      const group = clusters.get(root) || [];
      group.push(c);
      clusters.set(root, group);
    }

    // Step 4: Build grouped AI entries
    const groupedEntries = [];
    for (const [root, group] of clusters) {
      const combinedMessage =
        group.length === 1 ? group[0].message : group.map((c) => c.message).join(' | ');

      const allChanges = new Map();
      for (const c of group) {
        for (const ch of changesMap.get(c.hash) || []) {
          const existing = allChanges.get(ch.path);
          allChanges.set(ch.path, {
            type: ch.type,
            diff: existing?.diff ? existing.diff + '\n' + (ch.diff || '') : ch.diff,
          });
        }
      }

      groupedEntries.push({
        groupKey: root,
        hashes: group.map((c) => c.hash),
        message: combinedMessage,
        changes: Array.from(allChanges).map(([path, { type, diff }]) => ({ path, type, diff })),
      });
    }

    // Step 5: Send to AI
    const aiInput = groupedEntries.map((g) => ({
      hash: g.groupKey,
      message: g.message,
      changes: g.changes,
    }));

    const aiResults = await optimizeCommitTitles(apiKey, aiInput);

    // Step 6: Map back
    const aiMap = new Map();
    for (const r of aiResults) aiMap.set(r.hash, r.optimizedTitle);

    state.optimizedTitles = new Map();
    for (const c of state.commits) {
      const title = aiMap.get(find(c.hash));
      if (title) state.optimizedTitles.set(c.hash, title);
    }

    renderResults();
    el.optimizeText.textContent = `✓ ${state.optimizedTitles.size} Optimized`;
    el.optimizeBtn.classList.add('optimized');
  } catch (err) {
    state.optimizeError = err.message;
    el.optimizeErrorText.textContent = err.message;
    el.optimizeError.style.display = 'flex';
    el.optimizeText.textContent = '✨ Optimize Titles (AI)';
  } finally {
    state.isOptimizing = false;
    el.optimizeBtn.disabled = false;
    el.optimizeSpinner.style.display = 'none';
  }
}

// ═══════════════════════════════════════════
// Render Results Table
// ═══════════════════════════════════════════

function renderResults() {
  if (state.commits.length === 0) {
    el.resultsPanel.style.display = 'none';
    el.emptyPanel.style.display = 'block';
    return;
  }

  el.resultsPanel.style.display = 'block';
  el.emptyPanel.style.display = 'none';

  // Commit count
  el.commitCountText.textContent = `${state.commits.length} commits found`;

  // AI button
  el.optimizeBtn.style.display = 'inline-flex';
  if (state.optimizedTitles.size === 0) {
    el.optimizeText.textContent = '✨ Optimize Titles (AI)';
    el.optimizeBtn.classList.remove('optimized');
  }

  // Sort
  const sorted = [...state.commits].sort((a, b) => {
    let cmp = 0;
    switch (state.sortKey) {
      case 'taskId': cmp = a.taskId.localeCompare(b.taskId); break;
      case 'title': cmp = a.title.localeCompare(b.title); break;
      case 'author': cmp = a.author.localeCompare(b.author); break;
      case 'date': cmp = new Date(a.date).getTime() - new Date(b.date).getTime(); break;
    }
    return state.sortDir === 'asc' ? cmp : -cmp;
  });

  const hasOptimized = state.optimizedTitles.size > 0;

  // Render header
  const headCells = [
    { id: 'taskId', label: 'Task ID', sortable: true, width: '120px' },
    { id: 'title', label: 'Title', sortable: true },
    ...(hasOptimized ? [{ id: null, label: '✨ Optimized Title', sortable: false }] : []),
    { id: null, label: 'Sprint', sortable: false, width: '100px' },
    { id: 'author', label: 'Owner', sortable: true, width: '160px' },
    { id: null, label: 'Status', sortable: false, width: '100px' },
    { id: 'date', label: 'Start Date', sortable: true, width: '160px' },
    { id: null, label: 'End Date', sortable: false, width: '120px' },
  ];

  el.tableHead.innerHTML = headCells
    .map((cell) => {
      const sortClass = cell.sortable ? 'sortable' : '';
      const sortedClass = cell.id === state.sortKey ? ' sorted' : '';
      const arrow =
        cell.id === state.sortKey
          ? state.sortDir === 'asc'
            ? '▲'
            : '▼'
          : '▲';
      const style = cell.width ? ` style="width:${cell.width}"` : '';
      return `<th class="${sortClass}${sortedClass}"${style} ${cell.sortable ? `data-sort="${cell.id}"` : ''}>${escapeHtml(cell.label)}${cell.sortable ? `<span class="sort-arrow">${arrow}</span>` : ''}</th>`;
    })
    .join('');

  // Render body
  el.tableBody.innerHTML = sorted
    .map((commit) => {
      const optimizedTitle = hasOptimized
        ? state.optimizedTitles.get(commit.hash) || commit.title
        : null;

      return `<tr>
        <td class="td-task-id">${escapeHtml(commit.taskId || '—')}</td>
        <td class="td-title">${escapeHtml(commit.title)}</td>
        ${hasOptimized ? `<td class="td-title">${renderKarmaTitle(optimizedTitle)}</td>` : ''}
        <td></td>
        <td>${escapeHtml(commit.author)}</td>
        <td></td>
        <td class="td-date">${formatDate(commit.date)}</td>
        <td></td>
      </tr>`;
    })
    .join('');

  // Bind sort clicks
  el.tableHead.querySelectorAll('th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortKey = key;
        state.sortDir = 'asc';
      }
      renderResults();
    });
  });
}

function renderKarmaTitle(text) {
  const match = text.match(
    /^(feat|fix|docs|style|refactor|test|chore|perf|ci|build)(\([^)]+\))?:\s*(.*)/
  );
  if (!match) return escapeHtml(text);

  const type = match[1];
  const scope = match[2] || '';
  const subject = match[3];

  return `<div class="karma-title-row">
    <span class="karma-chip karma-${type}">${type}</span>
    ${scope ? `<span class="karma-scope">${escapeHtml(scope)}</span>` : ''}
    <span class="karma-subject">${escapeHtml(subject)}</span>
  </div>`;
}

// ═══════════════════════════════════════════
// Quick Filters
// ═══════════════════════════════════════════

function setupQuickFilters() {
  el.quickFilters.querySelectorAll('.chip-filter').forEach((chip) => {
    chip.addEventListener('click', () => {
      const months = parseInt(chip.dataset.months);
      const now = new Date();
      let start;

      if (months === -1) {
        start = `${now.getFullYear()}-01-01`;
      } else if (months === 0) {
        start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      } else {
        const d = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);
        start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
      }

      const end = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      el.since.value = start;
      el.until.value = end;
      state.since = start;
      state.until = end;

      // Update active chip
      el.quickFilters.querySelectorAll('.chip-filter').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
    });
  });
}

// ═══════════════════════════════════════════
// Export
// ═══════════════════════════════════════════

async function handleExport() {
  if (state.commits.length === 0) return;

  try {
    await exportToExcel(state.commits, state.meta, state.optimizedTitles);
    showToast('Excel file exported successfully!', 'success');
  } catch (err) {
    console.error('Export failed:', err);
    showToast('Failed to export. Check console for details.', 'error');
  }
}

// ═══════════════════════════════════════════
// Initialize
// ═══════════════════════════════════════════

async function init() {
  // Load saved settings
  const saved = await loadSettings();
  if (saved.baseUrl) { el.baseUrl.value = saved.baseUrl; state.baseUrl = saved.baseUrl; }
  if (saved.token) { el.token.value = saved.token; state.token = saved.token; }
  if (saved.project) { el.project.value = saved.project; state.project = saved.project; }
  if (saved.repo) { el.repo.value = saved.repo; state.repo = saved.repo; }
  if (saved.branch) { el.branch.value = saved.branch; state.branch = saved.branch; }
  if (saved.geminiApiKey) { el.geminiApiKey.value = saved.geminiApiKey; state.geminiApiKey = saved.geminiApiKey; }

  // Setup autocomplete
  setupAutocomplete(
    el.project,
    el.projectDropdown,
    () =>
      state.projects.map((p) => ({
        value: p,
        displayValue: p.key,
        searchText: `${p.key} ${p.name}`,
        html: `<div class="autocomplete-item-title">${escapeHtml(p.key)}</div><div class="autocomplete-item-sub">${escapeHtml(p.name)}</div>`,
      })),
    async (project) => {
      el.project.value = project.key;
      state.project = project.key;
      state.repos = [];
      state.branches = [];
      el.repo.value = '';
      el.branch.value = '';
      await loadReposForProject(project.key);
      updateConnectButtonState();
    }
  );

  setupAutocomplete(
    el.repo,
    el.repoDropdown,
    () =>
      state.repos.map((r) => ({
        value: r,
        displayValue: r.slug,
        searchText: `${r.slug} ${r.name}`,
        html: `<div class="autocomplete-item-title">${escapeHtml(r.name)}</div><div class="autocomplete-item-sub">${escapeHtml(r.slug)}</div>`,
      })),
    async (repo) => {
      el.repo.value = repo.slug;
      state.repo = repo.slug;
      state.branches = [];
      el.branch.value = '';
      const projectKey = el.project.value;
      if (projectKey) {
        await loadBranchesForRepo(projectKey, repo.slug);
      }
      updateConnectButtonState();
    }
  );

  setupAutocomplete(
    el.branch,
    el.branchDropdown,
    () =>
      state.branches.map((b) => ({
        value: b,
        displayValue: b.displayId,
        searchText: b.displayId,
        html: `<div class="autocomplete-item-title">${escapeHtml(b.displayId)}${b.isDefault ? '<span class="autocomplete-item-badge">default</span>' : ''}</div>`,
      })),
    (branch) => {
      el.branch.value = branch.displayId;
      state.branch = branch.displayId;
      updateConnectButtonState();
    }
  );

  // Setup quick filters
  setupQuickFilters();

  // Event listeners
  el.baseUrl.addEventListener('input', () => {
    state.isConnected = false;
    setConnectState(false, false, null);
    updateConnectButtonState();
  });

  el.token.addEventListener('input', () => {
    state.isConnected = false;
    setConnectState(false, false, null);
    el.tokenHelper.textContent = el.token.value ? '' : 'Required to connect';
    updateConnectButtonState();
  });

  el.project.addEventListener('input', () => {
    state.project = el.project.value;
    updateConnectButtonState();
  });
  el.repo.addEventListener('input', () => {
    state.repo = el.repo.value;
    updateConnectButtonState();
  });
  el.branch.addEventListener('input', () => {
    state.branch = el.branch.value;
    updateConnectButtonState();
  });

  el.connectBtn.addEventListener('click', handleConnect);

  el.form.addEventListener('submit', (e) => {
    e.preventDefault();
    handleFetchCommits();
  });

  el.errorClose.addEventListener('click', () => {
    el.errorAlert.style.display = 'none';
  });

  el.optimizeBtn.addEventListener('click', handleOptimize);
  el.optimizeErrorClose.addEventListener('click', () => {
    el.optimizeError.style.display = 'none';
  });

  el.exportBtn.addEventListener('click', handleExport);

  // Initial button state
  updateConnectButtonState();
}

// Start
init();
