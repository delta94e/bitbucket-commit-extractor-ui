import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import InputAdornment from "@mui/material/InputAdornment";
import Autocomplete from "@mui/material/Autocomplete";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import Chip from "@mui/material/Chip";
import LoadingButton from "@mui/lab/LoadingButton";
import Button from "@mui/material/Button";
import LinkIcon from "@mui/icons-material/Link";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import PublicIcon from "@mui/icons-material/Public";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import PersonIcon from "@mui/icons-material/Person";
import SearchIcon from "@mui/icons-material/Search";
import SyncIcon from "@mui/icons-material/Sync";
import CloudDoneIcon from "@mui/icons-material/CloudDone";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import type {
  FetchOptions,
  BitbucketProject,
  BitbucketRepo,
  BitbucketBranch,
} from "~/lib/bitbucket-api";
import {
  fetchProjectsAction,
  fetchReposAction,
  fetchBranchesAction,
} from "~/server/bitbucket";

interface CommitFormProps {
  onSubmit: (options: FetchOptions) => void;
  isLoading: boolean;
}

const STORAGE_KEY = "bce-settings";

function loadSaved(): Partial<FetchOptions> {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
}

function saveSettings(opts: Partial<FetchOptions>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(opts));
  } catch {
    // ignore
  }
}

export function CommitForm({ onSubmit, isLoading }: CommitFormProps) {
  // Connection
  const [baseUrl, setBaseUrl] = useState(
    "https://bitbucket.dev.aws.singtel.com",
  );
  const [token, setToken] = useState("");
  const [proxy, setProxy] = useState("");
  const [geminiApiKey, setGeminiApiKey] = useState("");

  // Cascading selection
  const [projects, setProjects] = useState<BitbucketProject[]>([]);
  const [repos, setRepos] = useState<BitbucketRepo[]>([]);
  const [branches, setBranches] = useState<BitbucketBranch[]>([]);

  const [selectedProject, setSelectedProject] =
    useState<BitbucketProject | null>(null);
  const [selectedRepo, setSelectedRepo] = useState<BitbucketRepo | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<BitbucketBranch | null>(
    null,
  );

  // Manual fallback values (for freeSolo)
  const [manualProject, setManualProject] = useState("GEITESHOP3");
  const [manualRepo, setManualRepo] = useState("astron-eshop-web");
  const [manualBranch, setManualBranch] = useState("nonprod-release");

  // Loading states
  const [isConnecting, setIsConnecting] = useState(false);
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  const [isLoadingBranches, setIsLoadingBranches] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  // Filters
  const [since, setSince] = useState("");
  const [until, setUntil] = useState("");
  const [author, setAuthor] = useState("");

  // Load saved settings on mount
  useEffect(() => {
    const saved = loadSaved();
    if (saved.baseUrl) setBaseUrl(saved.baseUrl);
    if (saved.token) setToken(saved.token);
    if (saved.proxy) setProxy(saved.proxy);
    if (saved.project) setManualProject(saved.project);
    if (saved.repo) setManualRepo(saved.repo);
    if (saved.branch) setManualBranch(saved.branch);
    // Load Gemini key
    try {
      const gk = localStorage.getItem('geminiApiKey');
      if (gk) setGeminiApiKey(gk);
    } catch {}
  }, []);

  // ── Connect & load projects ──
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
        data: { baseUrl, token, proxy: proxy || undefined },
      });
      setProjects(result);
      setIsConnected(true);

      // Auto-match existing manualProject value and load repos
      if (manualProject) {
        const match = result.find(
          (p) => p.key.toLowerCase() === manualProject.toLowerCase()
        );
        if (match) {
          setSelectedProject(match);
          setManualProject(match.key);
          // Auto-load repos for the matched project
          setIsLoadingRepos(true);
          try {
            const repoResult = await fetchReposAction({
              data: { baseUrl, token, proxy: proxy || undefined, project: match.key },
            });
            setRepos(repoResult);

            // Auto-match existing manualRepo value and load branches
            if (manualRepo) {
              const repoMatch = repoResult.find(
                (r) => r.slug.toLowerCase() === manualRepo.toLowerCase()
              );
              if (repoMatch) {
                setSelectedRepo(repoMatch);
                setManualRepo(repoMatch.slug);
                // Auto-load branches
                await loadBranchesForRepo(match.key, repoMatch.slug);
              }
            }
          } catch (err) {
            console.error('Failed to auto-load repos:', err);
          } finally {
            setIsLoadingRepos(false);
          }
        }
      }
    } catch (err: any) {
      setConnectError(err?.message || "Failed to connect");
    } finally {
      setIsConnecting(false);
    }
  };

  // ── Load repos when project is selected ──
  const loadReposForProject = async (projectKey: string) => {
    setIsLoadingRepos(true);
    try {
      const result = await fetchReposAction({
        data: { baseUrl, token, proxy: proxy || undefined, project: projectKey },
      });
      setRepos(result);
      setManualRepo('');
    } catch (err) {
      console.error("Failed to load repos:", err);
    } finally {
      setIsLoadingRepos(false);
    }
  };

  const handleProjectSelect = async (
    _: any,
    value: BitbucketProject | string | null,
  ) => {
    setRepos([]);
    setBranches([]);
    setSelectedRepo(null);
    setSelectedBranch(null);

    if (!value) {
      setSelectedProject(null);
      return;
    }

    // Resolve string to object if possible
    let project: BitbucketProject | null = null;
    if (typeof value === "string") {
      project = projects.find((p) => p.key === value || p.name === value || `${p.key} — ${p.name}` === value) || null;
      setManualProject(project?.key || value);
    } else {
      project = value;
      setManualProject(value.key);
    }

    setSelectedProject(project);

    // Fetch repos if we have a valid project key
    const projectKey = project?.key || (typeof value === 'string' ? value : '');
    if (projectKey) {
      await loadReposForProject(projectKey);
    }
  };

  // ── Load branches when repo is selected ──
  const loadBranchesForRepo = async (projectKey: string, repoSlug: string) => {
    setIsLoadingBranches(true);
    try {
      const result = await fetchBranchesAction({
        data: { baseUrl, token, proxy: proxy || undefined, project: projectKey, repo: repoSlug },
      });
      setBranches(result);
      setManualBranch('');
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

  const handleRepoSelect = async (
    _: any,
    value: BitbucketRepo | string | null,
  ) => {
    setBranches([]);
    setSelectedBranch(null);

    if (!value) {
      setSelectedRepo(null);
      return;
    }

    // Resolve string to object if possible
    let repo: BitbucketRepo | null = null;
    if (typeof value === "string") {
      repo = repos.find((r) => r.slug === value || r.name === value) || null;
      setManualRepo(repo?.slug || value);
    } else {
      repo = value;
      setManualRepo(value.slug);
    }

    setSelectedRepo(repo);

    // Fetch branches if we have a valid repo slug
    const repoSlug = repo?.slug || (typeof value === 'string' ? value : '');
    const projectKey = selectedProject?.key || manualProject;
    if (repoSlug && projectKey) {
      await loadBranchesForRepo(projectKey, repoSlug);
    }
  };

  const handleBranchSelect = (
    _: any,
    value: BitbucketBranch | string | null,
  ) => {
    if (!value) {
      setSelectedBranch(null);
      return;
    }
    if (typeof value === "string") {
      const found = branches.find((b) => b.displayId === value) || null;
      setSelectedBranch(found);
      setManualBranch(found?.displayId || value);
      return;
    }
    setSelectedBranch(value);
    setManualBranch(value.displayId);
  };

  // ── Submit ──
  const projectKey = selectedProject?.key || manualProject;
  const repoSlug = selectedRepo?.slug || manualRepo;
  const branchName = selectedBranch?.displayId || manualBranch;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveSettings({
      baseUrl,
      project: projectKey,
      repo: repoSlug,
      branch: branchName,
      token,
      proxy,
    });
    // Save Gemini key separately
    try { localStorage.setItem('geminiApiKey', geminiApiKey); } catch {}
    onSubmit({
      baseUrl,
      project: projectKey,
      repo: repoSlug,
      branch: branchName,
      token,
      proxy: proxy || undefined,
      since: since || undefined,
      until: until || undefined,
      author: author || undefined,
      excludeMerges: true,
      limit: 0,
      geminiApiKey: geminiApiKey || undefined,
    } as any);
  };

  const canConnect = !!baseUrl && !!token;

  return (
    <Paper
      sx={{
        p: { xs: 2.5, md: 3.5 },
        mb: 2.5,
        background: "rgba(17,24,39,0.85)",
      }}
    >
      <Typography
        variant="h6"
        sx={{
          mb: 2.5,
          display: "flex",
          alignItems: "center",
          gap: 1,
          fontSize: "1rem",
        }}
      >
        ⚙️ Configuration
      </Typography>

      <Box component="form" onSubmit={handleSubmit}>
        {/* ── Section 1: Connection ── */}
        <Typography
          variant="caption"
          sx={{
            color: "text.secondary",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            mb: 1.5,
            display: "block",
          }}
        >
          Server Connection
        </Typography>
        <Grid container spacing={2} sx={{ mb: 1 }}>
          <Grid size={{ xs: 12, sm: 5 }}>
            <TextField
              label="Server URL"
              type="url"
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value);
                setIsConnected(false);
              }}
              placeholder="https://bitbucket.example.com"
              required
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <LinkIcon
                        fontSize="small"
                        sx={{ color: "text.secondary" }}
                      />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Personal Access Token"
              type="password"
              value={token}
              onChange={(e) => {
                setToken(e.target.value);
                setIsConnected(false);
              }}
              placeholder="Your Bitbucket PAT"
              required
              helperText={!token ? 'Required to connect' : ''}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <VpnKeyIcon
                        fontSize="small"
                        sx={{ color: "text.secondary" }}
                      />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 3 }}>
            <TextField
              label="Proxy (optional)"
              value={proxy}
              onChange={(e) => setProxy(e.target.value)}
              placeholder="http://proxy:9090"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <PublicIcon
                        fontSize="small"
                        sx={{ color: "text.secondary" }}
                      />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 3 }}>
            <TextField
              label="AI API Key (Gemini / Groq)"
              type="password"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder="Gemini or Groq (gsk_...)"
              helperText={!geminiApiKey ? 'Free: aistudio.google.com or console.groq.com' : ''}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SmartToyIcon
                        fontSize="small"
                        sx={{ color: geminiApiKey ? '#a78bfa' : 'text.secondary' }}
                      />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Grid>
        </Grid>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2.5 }}>
          <Button
            variant="outlined"
            onClick={handleConnect}
            disabled={!baseUrl || !token || isConnecting}
            startIcon={isConnecting ? <CircularProgress size={16} /> : isConnected ? <CloudDoneIcon /> : <SyncIcon />}
            color={isConnected ? "success" : "primary"}
            size="small"
          >
            {isConnecting ? "Connecting..." : isConnected ? "Connected" : "Connect & Load Projects"}
          </Button>
          {connectError && (
            <Typography variant="caption" color="error">
              {connectError}
            </Typography>
          )}
          {isConnected && projects.length > 0 && (
            <Chip
              label={`${projects.length} projects`}
              size="small"
              color="primary"
              variant="outlined"
            />
          )}
        </Box>

        <Divider sx={{ mb: 2.5, borderColor: "divider" }} />

        {/* ── Section 2: Project / Repo / Branch ── */}
        <Typography
          variant="caption"
          sx={{
            color: "text.secondary",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            mb: 1.5,
            display: "block",
          }}
        >
          Repository Selection
        </Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Autocomplete
              freeSolo
              options={projects}
              filterOptions={(options, state) => { const q = state.inputValue.toLowerCase(); if (!q) return options; return options.filter((o) => typeof o === 'string' ? o.toLowerCase().includes(q) : o.key.toLowerCase().includes(q) || o.name.toLowerCase().includes(q)); }}
              getOptionLabel={(opt) =>
                typeof opt === "string" ? opt : `${opt.key} — ${opt.name}`
              }
              value={selectedProject}
              inputValue={manualProject}
              onInputChange={(_, v) => setManualProject(v)}
              onChange={handleProjectSelect}
              loading={isConnecting}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Project"
                  required
                  placeholder={
                    projects.length > 0
                      ? "Select or type..."
                      : "Type project key"
                  }
                  slotProps={{
                    input: {
                      ...params.InputProps,
                      endAdornment: (
                        <>
                          {isConnecting ? (
                            <CircularProgress color="inherit" size={18} />
                          ) : null}
                          {params.InputProps.endAdornment}
                        </>
                      ),
                    },
                  }}
                />
              )}
              renderOption={(props, option) => {
                if (typeof option === 'string') return <li {...props}>{option}</li>
                const { key, ...rest } = props as any;
                return (
                  <li key={option.key} {...rest}>
                    <Box>
                      <Typography variant="body2" fontWeight={600}>
                        {option.key}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {option.name}
                      </Typography>
                    </Box>
                  </li>
                );
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Autocomplete
              freeSolo
              options={repos}
              filterOptions={(options, state) => { const q = state.inputValue.toLowerCase(); if (!q) return options; return options.filter((o) => typeof o === 'string' ? o.toLowerCase().includes(q) : o.slug.toLowerCase().includes(q) || o.name.toLowerCase().includes(q)); }}
              getOptionLabel={(opt) =>
                typeof opt === "string" ? opt : opt.name
              }
              value={selectedRepo}
              inputValue={manualRepo}
              onInputChange={(_, v) => setManualRepo(v)}
              onChange={handleRepoSelect}
              loading={isLoadingRepos}
              disabled={!projectKey}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Repository"
                  required
                  placeholder={
                    repos.length > 0 ? "Select or type..." : "Type repo slug"
                  }
                  slotProps={{
                    input: {
                      ...params.InputProps,
                      endAdornment: (
                        <>
                          {isLoadingRepos ? (
                            <CircularProgress color="inherit" size={18} />
                          ) : null}
                          {params.InputProps.endAdornment}
                        </>
                      ),
                    },
                  }}
                />
              )}
              renderOption={(props, option) => {
                if (typeof option === 'string') return <li {...props}>{option}</li>
                const { key, ...rest } = props as any;
                return (
                  <li key={option.slug} {...rest}>
                    <Box>
                      <Typography variant="body2">{option.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {option.slug}
                      </Typography>
                    </Box>
                  </li>
                );
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Autocomplete
              freeSolo
              options={branches}
              filterOptions={(options, state) => { const q = state.inputValue.toLowerCase(); if (!q) return options; return options.filter((o) => typeof o === 'string' ? o.toLowerCase().includes(q) : o.displayId.toLowerCase().includes(q)); }}
              getOptionLabel={(opt) =>
                typeof opt === "string" ? opt : opt.displayId
              }
              value={selectedBranch}
              inputValue={manualBranch}
              onInputChange={(_, v) => setManualBranch(v)}
              onChange={handleBranchSelect}
              loading={isLoadingBranches}
              disabled={!repoSlug}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Branch"
                  required
                  placeholder={
                    branches.length > 0
                      ? "Select or type..."
                      : "Type branch name"
                  }
                  slotProps={{
                    input: {
                      ...params.InputProps,
                      endAdornment: (
                        <>
                          {isLoadingBranches ? (
                            <CircularProgress color="inherit" size={18} />
                          ) : null}
                          {params.InputProps.endAdornment}
                        </>
                      ),
                    },
                  }}
                />
              )}
              renderOption={(props, option) => {
                if (typeof option === 'string') return <li {...props}>{option}</li>
                const { key, ...rest } = props as any;
                return (
                  <li key={option.id} {...rest}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Typography variant="body2">
                        {option.displayId}
                      </Typography>
                      {option.isDefault && (
                        <Chip
                          label="default"
                          size="small"
                          color="success"
                          variant="outlined"
                          sx={{ height: 20, fontSize: "0.7rem" }}
                        />
                      )}
                    </Box>
                  </li>
                );
              }}
            />
          </Grid>
        </Grid>

        <Divider sx={{ my: 2.5, borderColor: "divider" }} />

        {/* ── Section 3: Filters ── */}
        <Typography
          variant="caption"
          sx={{
            color: "text.secondary",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            mb: 1.5,
            display: "block",
          }}
        >
          Filters
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
          {[
            { label: 'This Month', months: 0 },
            { label: 'Last 2 Months', months: 2 },
            { label: 'Last 3 Months', months: 3 },
            { label: 'Last 6 Months', months: 6 },
            { label: 'This Year', months: -1 },
          ].map(({ label, months }) => {
            const now = new Date();
            let start: string;
            if (months === -1) {
              start = `${now.getFullYear()}-01-01`;
            } else if (months === 0) {
              start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
            } else {
              const d = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);
              start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
            }
            const end = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            const isActive = since === start && until === end;
            return (
              <Chip
                key={label}
                label={label}
                size="small"
                variant={isActive ? 'filled' : 'outlined'}
                color={isActive ? 'primary' : 'default'}
                onClick={() => { setSince(start); setUntil(end); }}
                sx={{ cursor: 'pointer' }}
              />
            );
          })}
        </Box>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Since (from date)"
              type="date"
              value={since}
              onChange={(e) => setSince(e.target.value)}
              slotProps={{
                inputLabel: { shrink: true },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <CalendarTodayIcon
                        fontSize="small"
                        sx={{ color: "text.secondary" }}
                      />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Until (to date)"
              type="date"
              value={until}
              onChange={(e) => setUntil(e.target.value)}
              slotProps={{
                inputLabel: { shrink: true },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <CalendarTodayIcon
                        fontSize="small"
                        sx={{ color: "text.secondary" }}
                      />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Author (optional)"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="e.g. Jun Nguyen"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <PersonIcon
                        fontSize="small"
                        sx={{ color: "text.secondary" }}
                      />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Grid>
        </Grid>

        {/* Submit */}
        <Box sx={{ mt: 3, display: "flex", justifyContent: "flex-end" }}>
          <LoadingButton
            type="submit"
            variant="contained"
            size="large"
            loading={isLoading}
            disabled={!token || !projectKey || !repoSlug || !branchName}
            startIcon={<SearchIcon />}
            sx={{ px: 4, py: 1.2 }}
          >
            Fetch Commits
          </LoadingButton>
        </Box>
      </Box>
    </Paper>
  );
}
