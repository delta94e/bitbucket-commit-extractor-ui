import { jsxs, jsx, Fragment } from 'react/jsx-runtime';
import { useState, useEffect, useMemo } from 'react';
import Container from '@mui/material/Container';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import Alert from '@mui/material/Alert';
import LinearProgress from '@mui/material/LinearProgress';
import Chip from '@mui/material/Chip';
import Fade from '@mui/material/Fade';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import CommitIcon from '@mui/icons-material/Commit';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import Grid from '@mui/material/Grid';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import Autocomplete from '@mui/material/Autocomplete';
import Divider from '@mui/material/Divider';
import LoadingButton from '@mui/lab/LoadingButton';
import LinkIcon from '@mui/icons-material/Link';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import PublicIcon from '@mui/icons-material/Public';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import PersonIcon from '@mui/icons-material/Person';
import SearchIcon from '@mui/icons-material/Search';
import SyncIcon from '@mui/icons-material/Sync';
import CloudDoneIcon from '@mui/icons-material/CloudDone';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import { f as fetchCommits, a as fetchCommitChanges, o as optimizeCommitTitles, b as fetchProjects, c as fetchRepos, d as createServerRpc, g as generateExcelBuffer, e as fetchBranches } from './ai-BBxnSM1d.mjs';
import { c as createServerFn } from './ssr.mjs';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TableSortLabel from '@mui/material/TableSortLabel';
import InboxIcon from '@mui/icons-material/Inbox';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import Snackbar from '@mui/material/Snackbar';
import 'tiny-invariant';
import 'node:https';
import 'node:http';
import 'node:tls';
import 'exceljs';
import '@tanstack/react-router';
import '@mui/material/styles';
import '@mui/material/CssBaseline';
import '@tanstack/history';
import '@tanstack/router-core/ssr/client';
import 'tiny-warning';
import '@tanstack/router-core';
import 'node:async_hooks';
import '@tanstack/router-core/ssr/server';
import '@tanstack/react-router/ssr/server';

var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, key + "" , value);
const fetchProjectsAction_createServerFn_handler = createServerRpc("src_server_bitbucket_ts--fetchProjectsAction_createServerFn_handler", "/_serverFn", (opts, signal) => {
  return fetchProjectsAction.__executeServer(opts, signal);
});
const fetchProjectsAction = createServerFn({
  method: "POST"
}).validator((data) => data).handler(fetchProjectsAction_createServerFn_handler, async ({
  data
}) => {
  return fetchProjects(data);
});
const fetchReposAction_createServerFn_handler = createServerRpc("src_server_bitbucket_ts--fetchReposAction_createServerFn_handler", "/_serverFn", (opts, signal) => {
  return fetchReposAction.__executeServer(opts, signal);
});
const fetchReposAction = createServerFn({
  method: "POST"
}).validator((data) => data).handler(fetchReposAction_createServerFn_handler, async ({
  data
}) => {
  return fetchRepos(data);
});
const fetchBranchesAction_createServerFn_handler = createServerRpc("src_server_bitbucket_ts--fetchBranchesAction_createServerFn_handler", "/_serverFn", (opts, signal) => {
  return fetchBranchesAction.__executeServer(opts, signal);
});
const fetchBranchesAction = createServerFn({
  method: "POST"
}).validator((data) => data).handler(fetchBranchesAction_createServerFn_handler, async ({
  data
}) => {
  return fetchBranches(data);
});
const fetchCommitsAction_createServerFn_handler = createServerRpc("src_server_bitbucket_ts--fetchCommitsAction_createServerFn_handler", "/_serverFn", (opts, signal) => {
  return fetchCommitsAction.__executeServer(opts, signal);
});
const fetchCommitsAction = createServerFn({
  method: "POST"
}).validator((data) => data).handler(fetchCommitsAction_createServerFn_handler, async ({
  data
}) => {
  const commits = await fetchCommits(data);
  return commits;
});
const exportToExcelAction_createServerFn_handler = createServerRpc("src_server_bitbucket_ts--exportToExcelAction_createServerFn_handler", "/_serverFn", (opts, signal) => {
  return exportToExcelAction.__executeServer(opts, signal);
});
const exportToExcelAction = createServerFn({
  method: "POST"
}).validator((data) => data).handler(exportToExcelAction_createServerFn_handler, async ({
  data
}) => {
  const buffer = await generateExcelBuffer(data.commits, data.meta);
  return buffer.toString("base64");
});
class UnionFind {
  constructor() {
    __publicField(this, "parent", /* @__PURE__ */ new Map());
  }
  find(x) {
    if (!this.parent.has(x)) this.parent.set(x, x);
    if (this.parent.get(x) !== x) this.parent.set(x, this.find(this.parent.get(x)));
    return this.parent.get(x);
  }
  union(a, b) {
    const ra = this.find(a), rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}
const optimizeTitlesAction_createServerFn_handler = createServerRpc("src_server_bitbucket_ts--optimizeTitlesAction_createServerFn_handler", "/_serverFn", (opts, signal) => {
  return optimizeTitlesAction.__executeServer(opts, signal);
});
const optimizeTitlesAction = createServerFn({
  method: "POST"
}).validator((data) => data).handler(optimizeTitlesAction_createServerFn_handler, async ({
  data
}) => {
  const {
    apiKey,
    commits,
    baseUrl,
    token,
    project,
    repo,
    proxy
  } = data;
  const changesMap = /* @__PURE__ */ new Map();
  const fetchBatch = 5;
  for (let i = 0; i < commits.length; i += fetchBatch) {
    const batch = commits.slice(i, i + fetchBatch);
    const results = await Promise.allSettled(batch.map(async (c) => {
      const changes = await fetchCommitChanges(baseUrl, token, project, repo, c.hash, proxy);
      return {
        hash: c.hash,
        changes
      };
    }));
    for (const r of results) {
      if (r.status === "fulfilled") changesMap.set(r.value.hash, r.value.changes);
    }
  }
  const uf = new UnionFind();
  const fileToCommit = /* @__PURE__ */ new Map();
  for (const c of commits) {
    const changes = changesMap.get(c.hash) || [];
    for (const ch of changes) {
      if (fileToCommit.has(ch.path)) {
        uf.union(c.hash, fileToCommit.get(ch.path));
      } else {
        fileToCommit.set(ch.path, c.hash);
      }
    }
  }
  const clusters = /* @__PURE__ */ new Map();
  for (const c of commits) {
    const root = uf.find(c.hash);
    const group = clusters.get(root) || [];
    group.push(c);
    clusters.set(root, group);
  }
  const groupedEntries = [];
  for (const [root, group] of clusters) {
    const combinedMessage = group.length === 1 ? group[0].message : group.map((c) => c.message).join(" | ");
    const allChanges = /* @__PURE__ */ new Map();
    for (const c of group) {
      for (const ch of changesMap.get(c.hash) || []) {
        const existing = allChanges.get(ch.path);
        allChanges.set(ch.path, {
          type: ch.type,
          diff: (existing == null ? void 0 : existing.diff) ? existing.diff + "\n" + (ch.diff || "") : ch.diff
        });
      }
    }
    groupedEntries.push({
      groupKey: root,
      hashes: group.map((c) => c.hash),
      message: combinedMessage,
      changes: Array.from(allChanges).map(([path, {
        type,
        diff
      }]) => ({
        path,
        type,
        diff
      }))
    });
  }
  const aiInput = groupedEntries.map((g) => ({
    hash: g.groupKey,
    message: g.message,
    changes: g.changes
  }));
  const aiResults = await optimizeCommitTitles(apiKey, aiInput);
  const aiMap = /* @__PURE__ */ new Map();
  for (const r of aiResults) aiMap.set(r.hash, r.optimizedTitle);
  return commits.map((c) => ({
    hash: c.hash,
    optimizedTitle: aiMap.get(uf.find(c.hash)) || c.message
  }));
});
const STORAGE_KEY = "bce-settings";
function loadSaved() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
}
function saveSettings(opts) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(opts));
  } catch {
  }
}
function CommitForm({ onSubmit, isLoading }) {
  const [baseUrl, setBaseUrl] = useState(
    "https://bitbucket.dev.aws.singtel.com"
  );
  const [token, setToken] = useState("");
  const [proxy, setProxy] = useState("");
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [projects, setProjects] = useState([]);
  const [repos, setRepos] = useState([]);
  const [branches, setBranches] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedRepo, setSelectedRepo] = useState(null);
  const [selectedBranch, setSelectedBranch] = useState(
    null
  );
  const [manualProject, setManualProject] = useState("GEITESHOP3");
  const [manualRepo, setManualRepo] = useState("astron-eshop-web");
  const [manualBranch, setManualBranch] = useState("nonprod-release");
  const [isConnecting, setIsConnecting] = useState(false);
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  const [isLoadingBranches, setIsLoadingBranches] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [connectError, setConnectError] = useState(null);
  const [since, setSince] = useState("");
  const [until, setUntil] = useState("");
  const [author, setAuthor] = useState("");
  useEffect(() => {
    const saved = loadSaved();
    if (saved.baseUrl) setBaseUrl(saved.baseUrl);
    if (saved.token) setToken(saved.token);
    if (saved.proxy) setProxy(saved.proxy);
    if (saved.project) setManualProject(saved.project);
    if (saved.repo) setManualRepo(saved.repo);
    if (saved.branch) setManualBranch(saved.branch);
    try {
      const gk = localStorage.getItem("geminiApiKey");
      if (gk) setGeminiApiKey(gk);
    } catch {
    }
  }, []);
  const handleConnect = async () => {
    if (!baseUrl || !token) return;
    setIsConnecting(true);
    setConnectError(null);
    setProjects([]);
    setRepos([]);
    setBranches([]);
    setSelectedProject(null);
    setSelectedRepo(null);
    setSelectedBranch(null);
    setIsConnected(false);
    try {
      const result = await fetchProjectsAction({
        data: { baseUrl, token, proxy: proxy || void 0 }
      });
      setProjects(result);
      setIsConnected(true);
      if (manualProject) {
        const match = result.find(
          (p) => p.key.toLowerCase() === manualProject.toLowerCase()
        );
        if (match) {
          setSelectedProject(match);
          setManualProject(match.key);
          setIsLoadingRepos(true);
          try {
            const repoResult = await fetchReposAction({
              data: { baseUrl, token, proxy: proxy || void 0, project: match.key }
            });
            setRepos(repoResult);
            if (manualRepo) {
              const repoMatch = repoResult.find(
                (r) => r.slug.toLowerCase() === manualRepo.toLowerCase()
              );
              if (repoMatch) {
                setSelectedRepo(repoMatch);
                setManualRepo(repoMatch.slug);
                await loadBranchesForRepo(match.key, repoMatch.slug);
              }
            }
          } catch (err) {
            console.error("Failed to auto-load repos:", err);
          } finally {
            setIsLoadingRepos(false);
          }
        }
      }
    } catch (err) {
      setConnectError((err == null ? void 0 : err.message) || "Failed to connect");
    } finally {
      setIsConnecting(false);
    }
  };
  const loadReposForProject = async (projectKey2) => {
    setIsLoadingRepos(true);
    try {
      const result = await fetchReposAction({
        data: { baseUrl, token, proxy: proxy || void 0, project: projectKey2 }
      });
      setRepos(result);
      setManualRepo("");
    } catch (err) {
      console.error("Failed to load repos:", err);
    } finally {
      setIsLoadingRepos(false);
    }
  };
  const handleProjectSelect = async (_, value) => {
    setRepos([]);
    setBranches([]);
    setSelectedRepo(null);
    setSelectedBranch(null);
    if (!value) {
      setSelectedProject(null);
      return;
    }
    let project = null;
    if (typeof value === "string") {
      project = projects.find((p) => p.key === value || p.name === value || `${p.key} \u2014 ${p.name}` === value) || null;
      setManualProject((project == null ? void 0 : project.key) || value);
    } else {
      project = value;
      setManualProject(value.key);
    }
    setSelectedProject(project);
    const projectKey2 = (project == null ? void 0 : project.key) || (typeof value === "string" ? value : "");
    if (projectKey2) {
      await loadReposForProject(projectKey2);
    }
  };
  const loadBranchesForRepo = async (projectKey2, repoSlug2) => {
    setIsLoadingBranches(true);
    try {
      const result = await fetchBranchesAction({
        data: { baseUrl, token, proxy: proxy || void 0, project: projectKey2, repo: repoSlug2 }
      });
      setBranches(result);
      setManualBranch("");
      const defaultBranch = result.find((b) => b.isDefault);
      if (defaultBranch) {
        setSelectedBranch(defaultBranch);
        setManualBranch(defaultBranch.displayId);
      }
    } catch (err) {
      console.error("Failed to load branches:", err);
    } finally {
      setIsLoadingBranches(false);
    }
  };
  const handleRepoSelect = async (_, value) => {
    setBranches([]);
    setSelectedBranch(null);
    if (!value) {
      setSelectedRepo(null);
      return;
    }
    let repo = null;
    if (typeof value === "string") {
      repo = repos.find((r) => r.slug === value || r.name === value) || null;
      setManualRepo((repo == null ? void 0 : repo.slug) || value);
    } else {
      repo = value;
      setManualRepo(value.slug);
    }
    setSelectedRepo(repo);
    const repoSlug2 = (repo == null ? void 0 : repo.slug) || (typeof value === "string" ? value : "");
    const projectKey2 = (selectedProject == null ? void 0 : selectedProject.key) || manualProject;
    if (repoSlug2 && projectKey2) {
      await loadBranchesForRepo(projectKey2, repoSlug2);
    }
  };
  const handleBranchSelect = (_, value) => {
    if (!value) {
      setSelectedBranch(null);
      return;
    }
    if (typeof value === "string") {
      const found = branches.find((b) => b.displayId === value) || null;
      setSelectedBranch(found);
      setManualBranch((found == null ? void 0 : found.displayId) || value);
      return;
    }
    setSelectedBranch(value);
    setManualBranch(value.displayId);
  };
  const projectKey = (selectedProject == null ? void 0 : selectedProject.key) || manualProject;
  const repoSlug = (selectedRepo == null ? void 0 : selectedRepo.slug) || manualRepo;
  const branchName = (selectedBranch == null ? void 0 : selectedBranch.displayId) || manualBranch;
  const handleSubmit = (e) => {
    e.preventDefault();
    saveSettings({
      baseUrl,
      project: projectKey,
      repo: repoSlug,
      branch: branchName,
      token,
      proxy
    });
    try {
      localStorage.setItem("geminiApiKey", geminiApiKey);
    } catch {
    }
    onSubmit({
      baseUrl,
      project: projectKey,
      repo: repoSlug,
      branch: branchName,
      token,
      proxy: proxy || void 0,
      since: since || void 0,
      until: until || void 0,
      author: author || void 0,
      excludeMerges: true,
      limit: 0,
      geminiApiKey: geminiApiKey || void 0
    });
  };
  return /* @__PURE__ */ jsxs(
    Paper,
    {
      sx: {
        p: { xs: 2.5, md: 3.5 },
        mb: 2.5,
        background: "rgba(17,24,39,0.85)"
      },
      children: [
        /* @__PURE__ */ jsx(
          Typography,
          {
            variant: "h6",
            sx: {
              mb: 2.5,
              display: "flex",
              alignItems: "center",
              gap: 1,
              fontSize: "1rem"
            },
            children: "\u2699\uFE0F Configuration"
          }
        ),
        /* @__PURE__ */ jsxs(Box, { component: "form", onSubmit: handleSubmit, children: [
          /* @__PURE__ */ jsx(
            Typography,
            {
              variant: "caption",
              sx: {
                color: "text.secondary",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                mb: 1.5,
                display: "block"
              },
              children: "Server Connection"
            }
          ),
          /* @__PURE__ */ jsxs(Grid, { container: true, spacing: 2, sx: { mb: 1 }, children: [
            /* @__PURE__ */ jsx(Grid, { size: { xs: 12, sm: 5 }, children: /* @__PURE__ */ jsx(
              TextField,
              {
                label: "Server URL",
                type: "url",
                value: baseUrl,
                onChange: (e) => {
                  setBaseUrl(e.target.value);
                  setIsConnected(false);
                },
                placeholder: "https://bitbucket.example.com",
                required: true,
                slotProps: {
                  input: {
                    startAdornment: /* @__PURE__ */ jsx(InputAdornment, { position: "start", children: /* @__PURE__ */ jsx(
                      LinkIcon,
                      {
                        fontSize: "small",
                        sx: { color: "text.secondary" }
                      }
                    ) })
                  }
                }
              }
            ) }),
            /* @__PURE__ */ jsx(Grid, { size: { xs: 12, sm: 4 }, children: /* @__PURE__ */ jsx(
              TextField,
              {
                label: "Personal Access Token",
                type: "password",
                value: token,
                onChange: (e) => {
                  setToken(e.target.value);
                  setIsConnected(false);
                },
                placeholder: "Your Bitbucket PAT",
                required: true,
                helperText: !token ? "Required to connect" : "",
                slotProps: {
                  input: {
                    startAdornment: /* @__PURE__ */ jsx(InputAdornment, { position: "start", children: /* @__PURE__ */ jsx(
                      VpnKeyIcon,
                      {
                        fontSize: "small",
                        sx: { color: "text.secondary" }
                      }
                    ) })
                  }
                }
              }
            ) }),
            /* @__PURE__ */ jsx(Grid, { size: { xs: 12, sm: 3 }, children: /* @__PURE__ */ jsx(
              TextField,
              {
                label: "Proxy (optional)",
                value: proxy,
                onChange: (e) => setProxy(e.target.value),
                placeholder: "http://proxy:9090",
                slotProps: {
                  input: {
                    startAdornment: /* @__PURE__ */ jsx(InputAdornment, { position: "start", children: /* @__PURE__ */ jsx(
                      PublicIcon,
                      {
                        fontSize: "small",
                        sx: { color: "text.secondary" }
                      }
                    ) })
                  }
                }
              }
            ) }),
            /* @__PURE__ */ jsx(Grid, { size: { xs: 12, sm: 3 }, children: /* @__PURE__ */ jsx(
              TextField,
              {
                label: "AI API Key (Gemini / Groq)",
                type: "password",
                value: geminiApiKey,
                onChange: (e) => setGeminiApiKey(e.target.value),
                placeholder: "Gemini or Groq (gsk_...)",
                helperText: !geminiApiKey ? "Free: aistudio.google.com or console.groq.com" : "",
                slotProps: {
                  input: {
                    startAdornment: /* @__PURE__ */ jsx(InputAdornment, { position: "start", children: /* @__PURE__ */ jsx(
                      SmartToyIcon,
                      {
                        fontSize: "small",
                        sx: { color: geminiApiKey ? "#a78bfa" : "text.secondary" }
                      }
                    ) })
                  }
                }
              }
            ) })
          ] }),
          /* @__PURE__ */ jsxs(Box, { sx: { display: "flex", alignItems: "center", gap: 1.5, mb: 2.5 }, children: [
            /* @__PURE__ */ jsx(
              Button,
              {
                variant: "outlined",
                onClick: handleConnect,
                disabled: !baseUrl || !token || isConnecting,
                startIcon: isConnecting ? /* @__PURE__ */ jsx(CircularProgress, { size: 16 }) : isConnected ? /* @__PURE__ */ jsx(CloudDoneIcon, {}) : /* @__PURE__ */ jsx(SyncIcon, {}),
                color: isConnected ? "success" : "primary",
                size: "small",
                children: isConnecting ? "Connecting..." : isConnected ? "Connected" : "Connect & Load Projects"
              }
            ),
            connectError && /* @__PURE__ */ jsx(Typography, { variant: "caption", color: "error", children: connectError }),
            isConnected && projects.length > 0 && /* @__PURE__ */ jsx(
              Chip,
              {
                label: `${projects.length} projects`,
                size: "small",
                color: "primary",
                variant: "outlined"
              }
            )
          ] }),
          /* @__PURE__ */ jsx(Divider, { sx: { mb: 2.5, borderColor: "divider" } }),
          /* @__PURE__ */ jsx(
            Typography,
            {
              variant: "caption",
              sx: {
                color: "text.secondary",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                mb: 1.5,
                display: "block"
              },
              children: "Repository Selection"
            }
          ),
          /* @__PURE__ */ jsxs(Grid, { container: true, spacing: 2, children: [
            /* @__PURE__ */ jsx(Grid, { size: { xs: 12, sm: 4 }, children: /* @__PURE__ */ jsx(
              Autocomplete,
              {
                freeSolo: true,
                options: projects,
                filterOptions: (options, state) => {
                  const q = state.inputValue.toLowerCase();
                  if (!q) return options;
                  return options.filter((o) => typeof o === "string" ? o.toLowerCase().includes(q) : o.key.toLowerCase().includes(q) || o.name.toLowerCase().includes(q));
                },
                getOptionLabel: (opt) => typeof opt === "string" ? opt : `${opt.key} \u2014 ${opt.name}`,
                value: selectedProject,
                inputValue: manualProject,
                onInputChange: (_, v) => setManualProject(v),
                onChange: handleProjectSelect,
                loading: isConnecting,
                renderInput: (params) => /* @__PURE__ */ jsx(
                  TextField,
                  {
                    ...params,
                    label: "Project",
                    required: true,
                    placeholder: projects.length > 0 ? "Select or type..." : "Type project key",
                    slotProps: {
                      input: {
                        ...params.InputProps,
                        endAdornment: /* @__PURE__ */ jsxs(Fragment, { children: [
                          isConnecting ? /* @__PURE__ */ jsx(CircularProgress, { color: "inherit", size: 18 }) : null,
                          params.InputProps.endAdornment
                        ] })
                      }
                    }
                  }
                ),
                renderOption: (props, option) => {
                  if (typeof option === "string") return /* @__PURE__ */ jsx("li", { ...props, children: option });
                  const { key, ...rest } = props;
                  return /* @__PURE__ */ jsx("li", { ...rest, children: /* @__PURE__ */ jsxs(Box, { children: [
                    /* @__PURE__ */ jsx(Typography, { variant: "body2", fontWeight: 600, children: option.key }),
                    /* @__PURE__ */ jsx(Typography, { variant: "caption", color: "text.secondary", children: option.name })
                  ] }) }, option.key);
                }
              }
            ) }),
            /* @__PURE__ */ jsx(Grid, { size: { xs: 12, sm: 4 }, children: /* @__PURE__ */ jsx(
              Autocomplete,
              {
                freeSolo: true,
                options: repos,
                filterOptions: (options, state) => {
                  const q = state.inputValue.toLowerCase();
                  if (!q) return options;
                  return options.filter((o) => typeof o === "string" ? o.toLowerCase().includes(q) : o.slug.toLowerCase().includes(q) || o.name.toLowerCase().includes(q));
                },
                getOptionLabel: (opt) => typeof opt === "string" ? opt : opt.name,
                value: selectedRepo,
                inputValue: manualRepo,
                onInputChange: (_, v) => setManualRepo(v),
                onChange: handleRepoSelect,
                loading: isLoadingRepos,
                disabled: !projectKey,
                renderInput: (params) => /* @__PURE__ */ jsx(
                  TextField,
                  {
                    ...params,
                    label: "Repository",
                    required: true,
                    placeholder: repos.length > 0 ? "Select or type..." : "Type repo slug",
                    slotProps: {
                      input: {
                        ...params.InputProps,
                        endAdornment: /* @__PURE__ */ jsxs(Fragment, { children: [
                          isLoadingRepos ? /* @__PURE__ */ jsx(CircularProgress, { color: "inherit", size: 18 }) : null,
                          params.InputProps.endAdornment
                        ] })
                      }
                    }
                  }
                ),
                renderOption: (props, option) => {
                  if (typeof option === "string") return /* @__PURE__ */ jsx("li", { ...props, children: option });
                  const { key, ...rest } = props;
                  return /* @__PURE__ */ jsx("li", { ...rest, children: /* @__PURE__ */ jsxs(Box, { children: [
                    /* @__PURE__ */ jsx(Typography, { variant: "body2", children: option.name }),
                    /* @__PURE__ */ jsx(Typography, { variant: "caption", color: "text.secondary", children: option.slug })
                  ] }) }, option.slug);
                }
              }
            ) }),
            /* @__PURE__ */ jsx(Grid, { size: { xs: 12, sm: 4 }, children: /* @__PURE__ */ jsx(
              Autocomplete,
              {
                freeSolo: true,
                options: branches,
                filterOptions: (options, state) => {
                  const q = state.inputValue.toLowerCase();
                  if (!q) return options;
                  return options.filter((o) => typeof o === "string" ? o.toLowerCase().includes(q) : o.displayId.toLowerCase().includes(q));
                },
                getOptionLabel: (opt) => typeof opt === "string" ? opt : opt.displayId,
                value: selectedBranch,
                inputValue: manualBranch,
                onInputChange: (_, v) => setManualBranch(v),
                onChange: handleBranchSelect,
                loading: isLoadingBranches,
                disabled: !repoSlug,
                renderInput: (params) => /* @__PURE__ */ jsx(
                  TextField,
                  {
                    ...params,
                    label: "Branch",
                    required: true,
                    placeholder: branches.length > 0 ? "Select or type..." : "Type branch name",
                    slotProps: {
                      input: {
                        ...params.InputProps,
                        endAdornment: /* @__PURE__ */ jsxs(Fragment, { children: [
                          isLoadingBranches ? /* @__PURE__ */ jsx(CircularProgress, { color: "inherit", size: 18 }) : null,
                          params.InputProps.endAdornment
                        ] })
                      }
                    }
                  }
                ),
                renderOption: (props, option) => {
                  if (typeof option === "string") return /* @__PURE__ */ jsx("li", { ...props, children: option });
                  const { key, ...rest } = props;
                  return /* @__PURE__ */ jsx("li", { ...rest, children: /* @__PURE__ */ jsxs(Box, { sx: { display: "flex", alignItems: "center", gap: 1 }, children: [
                    /* @__PURE__ */ jsx(Typography, { variant: "body2", children: option.displayId }),
                    option.isDefault && /* @__PURE__ */ jsx(
                      Chip,
                      {
                        label: "default",
                        size: "small",
                        color: "success",
                        variant: "outlined",
                        sx: { height: 20, fontSize: "0.7rem" }
                      }
                    )
                  ] }) }, option.id);
                }
              }
            ) })
          ] }),
          /* @__PURE__ */ jsx(Divider, { sx: { my: 2.5, borderColor: "divider" } }),
          /* @__PURE__ */ jsx(
            Typography,
            {
              variant: "caption",
              sx: {
                color: "text.secondary",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                mb: 1.5,
                display: "block"
              },
              children: "Filters"
            }
          ),
          /* @__PURE__ */ jsx(Box, { sx: { display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }, children: [
            { label: "This Month", months: 0 },
            { label: "Last 2 Months", months: 2 },
            { label: "Last 3 Months", months: 3 },
            { label: "Last 6 Months", months: 6 },
            { label: "This Year", months: -1 }
          ].map(({ label, months }) => {
            const now = /* @__PURE__ */ new Date();
            let start;
            if (months === -1) {
              start = `${now.getFullYear()}-01-01`;
            } else if (months === 0) {
              start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
            } else {
              const d = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);
              start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
            }
            const end = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
            const isActive = since === start && until === end;
            return /* @__PURE__ */ jsx(
              Chip,
              {
                label,
                size: "small",
                variant: isActive ? "filled" : "outlined",
                color: isActive ? "primary" : "default",
                onClick: () => {
                  setSince(start);
                  setUntil(end);
                },
                sx: { cursor: "pointer" }
              },
              label
            );
          }) }),
          /* @__PURE__ */ jsxs(Grid, { container: true, spacing: 2, children: [
            /* @__PURE__ */ jsx(Grid, { size: { xs: 12, sm: 4 }, children: /* @__PURE__ */ jsx(
              TextField,
              {
                label: "Since (from date)",
                type: "date",
                value: since,
                onChange: (e) => setSince(e.target.value),
                slotProps: {
                  inputLabel: { shrink: true },
                  input: {
                    startAdornment: /* @__PURE__ */ jsx(InputAdornment, { position: "start", children: /* @__PURE__ */ jsx(
                      CalendarTodayIcon,
                      {
                        fontSize: "small",
                        sx: { color: "text.secondary" }
                      }
                    ) })
                  }
                }
              }
            ) }),
            /* @__PURE__ */ jsx(Grid, { size: { xs: 12, sm: 4 }, children: /* @__PURE__ */ jsx(
              TextField,
              {
                label: "Until (to date)",
                type: "date",
                value: until,
                onChange: (e) => setUntil(e.target.value),
                slotProps: {
                  inputLabel: { shrink: true },
                  input: {
                    startAdornment: /* @__PURE__ */ jsx(InputAdornment, { position: "start", children: /* @__PURE__ */ jsx(
                      CalendarTodayIcon,
                      {
                        fontSize: "small",
                        sx: { color: "text.secondary" }
                      }
                    ) })
                  }
                }
              }
            ) }),
            /* @__PURE__ */ jsx(Grid, { size: { xs: 12, sm: 4 }, children: /* @__PURE__ */ jsx(
              TextField,
              {
                label: "Author (optional)",
                value: author,
                onChange: (e) => setAuthor(e.target.value),
                placeholder: "e.g. Jun Nguyen",
                slotProps: {
                  input: {
                    startAdornment: /* @__PURE__ */ jsx(InputAdornment, { position: "start", children: /* @__PURE__ */ jsx(
                      PersonIcon,
                      {
                        fontSize: "small",
                        sx: { color: "text.secondary" }
                      }
                    ) })
                  }
                }
              }
            ) })
          ] }),
          /* @__PURE__ */ jsx(Box, { sx: { mt: 3, display: "flex", justifyContent: "flex-end" }, children: /* @__PURE__ */ jsx(
            LoadingButton,
            {
              type: "submit",
              variant: "contained",
              size: "large",
              loading: isLoading,
              disabled: !token || !projectKey || !repoSlug || !branchName,
              startIcon: /* @__PURE__ */ jsx(SearchIcon, {}),
              sx: { px: 4, py: 1.2 },
              children: "Fetch Commits"
            }
          ) })
        ] })
      ]
    }
  );
}
function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString("vi-VN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}
function KarmaTitle({ text }) {
  const match = text.match(/^(feat|fix|docs|style|refactor|test|chore|perf|ci|build)(\([^)]+\))?:\s*(.*)/);
  if (!match) return /* @__PURE__ */ jsx(Fragment, { children: text });
  const type = match[1];
  const scope = match[2] || "";
  const subject = match[3];
  const typeColors = {
    feat: "success",
    fix: "error",
    docs: "info",
    refactor: "warning",
    style: "secondary",
    test: "primary",
    chore: "default",
    perf: "warning",
    ci: "info",
    build: "default"
  };
  return /* @__PURE__ */ jsxs(Box, { sx: { display: "flex", alignItems: "center", gap: 0.75 }, children: [
    /* @__PURE__ */ jsx(
      Chip,
      {
        label: type,
        size: "small",
        color: typeColors[type] || "default",
        sx: { height: 20, fontSize: "0.65rem", fontWeight: 700, textTransform: "uppercase" }
      }
    ),
    scope && /* @__PURE__ */ jsx(Typography, { variant: "caption", sx: { color: "text.secondary", fontWeight: 600 }, children: scope }),
    /* @__PURE__ */ jsx(Typography, { variant: "body2", sx: { wordBreak: "break-word" }, children: subject })
  ] });
}
const baseHeadCells = [
  { id: "taskId", label: "Task ID", sortable: true, width: 120 },
  { id: "title", label: "Title", sortable: true },
  { id: null, label: "Sprint", sortable: false, width: 100 },
  { id: "author", label: "Owner", sortable: true, width: 160 },
  { id: null, label: "Status", sortable: false, width: 100 },
  { id: "date", label: "Start Date", sortable: true, width: 160 },
  { id: null, label: "End Date", sortable: false, width: 120 }
];
function CommitTable({ commits, optimizedTitles }) {
  const [sortKey, setSortKey] = useState("date");
  const [sortDir, setSortDir] = useState("desc");
  const hasOptimized = optimizedTitles && optimizedTitles.size > 0;
  const headCells = useMemo(() => {
    if (!hasOptimized) return baseHeadCells;
    const cells = [...baseHeadCells];
    const titleIdx = cells.findIndex((c) => c.id === "title");
    cells.splice(titleIdx + 1, 0, {
      id: null,
      label: "\u2728 Optimized Title",
      sortable: false
    });
    return cells;
  }, [hasOptimized]);
  const sorted = useMemo(() => {
    return [...commits].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "taskId":
          cmp = a.taskId.localeCompare(b.taskId);
          break;
        case "title":
          cmp = a.title.localeCompare(b.title);
          break;
        case "author":
          cmp = a.author.localeCompare(b.author);
          break;
        case "date":
          cmp = new Date(a.date).getTime() - new Date(b.date).getTime();
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [commits, sortKey, sortDir]);
  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };
  if (commits.length === 0) {
    return /* @__PURE__ */ jsxs(
      Box,
      {
        sx: {
          textAlign: "center",
          py: 8,
          px: 3,
          color: "text.secondary"
        },
        children: [
          /* @__PURE__ */ jsx(InboxIcon, { sx: { fontSize: 56, mb: 2, opacity: 0.3, color: "text.secondary" } }),
          /* @__PURE__ */ jsx(Typography, { variant: "h6", sx: { mb: 0.5, color: "text.secondary", fontWeight: 500 }, children: "No commits yet" }),
          /* @__PURE__ */ jsx(Typography, { variant: "body2", sx: { color: "text.secondary", opacity: 0.7 }, children: 'Configure the form above and click "Fetch Commits" to get started.' })
        ]
      }
    );
  }
  return /* @__PURE__ */ jsx(
    TableContainer,
    {
      component: Paper,
      sx: {
        background: "transparent",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 2,
        maxHeight: 600,
        "&::-webkit-scrollbar": {
          width: 6,
          height: 6
        },
        "&::-webkit-scrollbar-thumb": {
          backgroundColor: "rgba(255,255,255,0.1)",
          borderRadius: 3
        }
      },
      children: /* @__PURE__ */ jsxs(Table, { stickyHeader: true, size: "small", children: [
        /* @__PURE__ */ jsx(TableHead, { children: /* @__PURE__ */ jsx(TableRow, { children: headCells.map((cell, idx) => /* @__PURE__ */ jsx(
          TableCell,
          {
            sx: { width: cell.width },
            children: cell.sortable && cell.id ? /* @__PURE__ */ jsx(
              TableSortLabel,
              {
                active: sortKey === cell.id,
                direction: sortKey === cell.id ? sortDir : "asc",
                onClick: () => handleSort(cell.id),
                sx: {
                  color: "inherit !important",
                  "& .MuiTableSortLabel-icon": {
                    color: "primary.light !important"
                  }
                },
                children: cell.label
              }
            ) : cell.label
          },
          idx
        )) }) }),
        /* @__PURE__ */ jsx(TableBody, { children: sorted.map((commit) => /* @__PURE__ */ jsxs(TableRow, { hover: true, children: [
          /* @__PURE__ */ jsx(
            TableCell,
            {
              sx: {
                color: "primary.light",
                fontWeight: 600,
                fontFamily: "'SF Mono', 'Fira Code', monospace",
                fontSize: "0.8rem",
                whiteSpace: "nowrap"
              },
              children: commit.taskId || "\u2014"
            }
          ),
          /* @__PURE__ */ jsx(TableCell, { sx: { maxWidth: 400, wordBreak: "break-word" }, children: commit.title }),
          hasOptimized && /* @__PURE__ */ jsx(TableCell, { sx: { maxWidth: 400, wordBreak: "break-word" }, children: /* @__PURE__ */ jsx(KarmaTitle, { text: optimizedTitles.get(commit.hash) || commit.title }) }),
          /* @__PURE__ */ jsx(TableCell, {}),
          /* @__PURE__ */ jsx(TableCell, { children: commit.author }),
          /* @__PURE__ */ jsx(TableCell, {}),
          /* @__PURE__ */ jsx(
            TableCell,
            {
              sx: {
                whiteSpace: "nowrap",
                fontFamily: "'SF Mono', 'Fira Code', monospace",
                fontSize: "0.8rem"
              },
              children: formatDate(commit.date)
            }
          ),
          /* @__PURE__ */ jsx(TableCell, {})
        ] }, commit.hash)) })
      ] })
    }
  );
}
function ExportButton({ commits, meta, optimizedTitles }) {
  const [isExporting, setIsExporting] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    severity: "success",
    message: ""
  });
  const handleExport = async () => {
    setIsExporting(true);
    try {
      const exportCommits = optimizedTitles && optimizedTitles.size > 0 ? commits.map((c) => ({
        ...c,
        title: optimizedTitles.get(c.hash) || c.title
      })) : commits;
      const base64 = await exportToExcelAction({ data: { commits: exportCommits, meta } });
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `commits-${meta.project}-${meta.repo}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSnackbar({ open: true, severity: "success", message: "Excel file exported successfully!" });
    } catch (err) {
      console.error("Export failed:", err);
      setSnackbar({ open: true, severity: "error", message: "Failed to export. Check console for details." });
    } finally {
      setIsExporting(false);
    }
  };
  if (commits.length === 0) return null;
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx(
      LoadingButton,
      {
        variant: "outlined",
        loading: isExporting,
        startIcon: /* @__PURE__ */ jsx(FileDownloadIcon, {}),
        onClick: handleExport,
        sx: {
          borderColor: "divider",
          color: "text.primary",
          "&:hover": {
            borderColor: "rgba(255,255,255,0.2)",
            backgroundColor: "rgba(255,255,255,0.05)"
          }
        },
        children: "Export Excel"
      }
    ),
    /* @__PURE__ */ jsx(
      Snackbar,
      {
        open: snackbar.open,
        autoHideDuration: 4e3,
        onClose: () => setSnackbar((s) => ({ ...s, open: false })),
        anchorOrigin: { vertical: "bottom", horizontal: "center" },
        children: /* @__PURE__ */ jsx(
          Alert,
          {
            severity: snackbar.severity,
            variant: "filled",
            onClose: () => setSnackbar((s) => ({ ...s, open: false })),
            children: snackbar.message
          }
        )
      }
    )
  ] });
}
function Home() {
  const [commits, setCommits] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [meta, setMeta] = useState(null);
  const [optimizedTitles, setOptimizedTitles] = useState(/* @__PURE__ */ new Map());
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizeError, setOptimizeError] = useState(null);
  const [geminiKey, setGeminiKey] = useState("");
  const [connectionInfo, setConnectionInfo] = useState(null);
  const handleFetch = async (options) => {
    setIsLoading(true);
    setError(null);
    setCommits([]);
    setOptimizedTitles(/* @__PURE__ */ new Map());
    setOptimizeError(null);
    if (options.geminiApiKey) setGeminiKey(options.geminiApiKey);
    setConnectionInfo({
      baseUrl: options.baseUrl,
      token: options.token,
      project: options.project,
      repo: options.repo,
      proxy: options.proxy
    });
    try {
      const result = await fetchCommitsAction({
        data: options
      });
      setCommits(result);
      setMeta({
        project: options.project,
        repo: options.repo,
        branch: options.branch
      });
    } catch (err) {
      setError((err == null ? void 0 : err.message) || "An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };
  const handleOptimize = async () => {
    if (!geminiKey) {
      setOptimizeError("Please enter your Gemini API Key in the Connection section above.");
      return;
    }
    if (!connectionInfo) {
      setOptimizeError("Please fetch commits first.");
      return;
    }
    setIsOptimizing(true);
    setOptimizeError(null);
    try {
      const result = await optimizeTitlesAction({
        data: {
          apiKey: geminiKey,
          commits: commits.map((c) => ({
            hash: c.hash,
            message: c.message,
            taskId: c.taskId
          })),
          ...connectionInfo
        }
      });
      const map = /* @__PURE__ */ new Map();
      for (const item of result) {
        map.set(item.hash, item.optimizedTitle);
      }
      setOptimizedTitles(map);
    } catch (err) {
      setOptimizeError((err == null ? void 0 : err.message) || "Failed to optimize titles");
    } finally {
      setIsOptimizing(false);
    }
  };
  return /* @__PURE__ */ jsxs(Container, { maxWidth: "lg", sx: {
    py: {
      xs: 3,
      md: 4
    }
  }, children: [
    /* @__PURE__ */ jsxs(Box, { sx: {
      textAlign: "center",
      mb: 4
    }, children: [
      /* @__PURE__ */ jsx(Typography, { variant: "h4", component: "h1", sx: {
        background: "linear-gradient(135deg, #6366f1 0%, #a78bfa 50%, #ec4899 100%)",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
        backgroundClip: "text",
        mb: 1
      }, children: "\u26A1 Bitbucket Commit Extractor" }),
      /* @__PURE__ */ jsx(Typography, { variant: "body2", sx: {
        color: "text.secondary"
      }, children: "Extract commit messages from Bitbucket Server and export to Excel" })
    ] }),
    /* @__PURE__ */ jsx(CommitForm, { onSubmit: handleFetch, isLoading }),
    /* @__PURE__ */ jsx(Fade, { in: !!error, children: /* @__PURE__ */ jsx(Box, { children: error && /* @__PURE__ */ jsx(Alert, { severity: "error", variant: "outlined", sx: {
      mb: 2
    }, onClose: () => setError(null), children: error }) }) }),
    isLoading && /* @__PURE__ */ jsxs(Paper, { sx: {
      p: 4,
      mb: 2,
      textAlign: "center",
      background: "rgba(17,24,39,0.85)"
    }, children: [
      /* @__PURE__ */ jsx(LinearProgress, { sx: {
        mb: 2,
        borderRadius: 1,
        backgroundColor: "rgba(99,102,241,0.12)",
        "& .MuiLinearProgress-bar": {
          background: "linear-gradient(90deg, #6366f1, #a78bfa)"
        }
      } }),
      /* @__PURE__ */ jsx(Typography, { variant: "body2", sx: {
        color: "text.secondary"
      }, children: "Fetching commits from Bitbucket Server..." })
    ] }),
    !isLoading && commits.length > 0 && /* @__PURE__ */ jsx(Fade, { in: true, children: /* @__PURE__ */ jsxs(Paper, { sx: {
      p: {
        xs: 2,
        md: 3
      },
      background: "rgba(17,24,39,0.85)"
    }, children: [
      /* @__PURE__ */ jsxs(Box, { sx: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 1.5,
        mb: 2
      }, children: [
        /* @__PURE__ */ jsxs(Box, { sx: {
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          flexWrap: "wrap"
        }, children: [
          /* @__PURE__ */ jsx(Chip, { icon: /* @__PURE__ */ jsx(CommitIcon, {}), label: `${commits.length} commits found`, color: "primary", variant: "outlined", sx: {
            fontWeight: 600
          } }),
          /* @__PURE__ */ jsx(Button, { variant: optimizedTitles.size > 0 ? "outlined" : "contained", size: "small", startIcon: isOptimizing ? /* @__PURE__ */ jsx(CircularProgress, { size: 16 }) : /* @__PURE__ */ jsx(AutoFixHighIcon, {}), onClick: handleOptimize, disabled: isOptimizing, color: optimizedTitles.size > 0 ? "success" : "secondary", sx: {
            background: optimizedTitles.size > 0 ? void 0 : "linear-gradient(135deg, #a78bfa, #ec4899)",
            "&:hover": optimizedTitles.size > 0 ? void 0 : {
              background: "linear-gradient(135deg, #818cf8, #db2777)"
            }
          }, children: isOptimizing ? "Optimizing..." : optimizedTitles.size > 0 ? `\u2713 ${optimizedTitles.size} Optimized` : "\u2728 Optimize Titles (AI)" })
        ] }),
        meta && /* @__PURE__ */ jsx(ExportButton, { commits, meta, optimizedTitles })
      ] }),
      optimizeError && /* @__PURE__ */ jsx(Alert, { severity: "warning", variant: "outlined", sx: {
        mb: 2
      }, onClose: () => setOptimizeError(null), children: optimizeError }),
      /* @__PURE__ */ jsx(CommitTable, { commits, optimizedTitles })
    ] }) }),
    !isLoading && !error && commits.length === 0 && !meta && /* @__PURE__ */ jsx(Paper, { sx: {
      background: "rgba(17,24,39,0.85)"
    }, children: /* @__PURE__ */ jsx(CommitTable, { commits: [] }) })
  ] });
}

export { Home as component };
//# sourceMappingURL=index-CFbIiaRM.mjs.map
