import { d as createServerRpc, g as generateExcelBuffer, e as fetchBranches, f as fetchCommits, b as fetchProjects, c as fetchRepos, a as fetchCommitChanges, o as optimizeCommitTitles } from './ai-BBxnSM1d.mjs';
import { c as createServerFn } from './ssr.mjs';
import 'tiny-invariant';
import 'node:https';
import 'node:http';
import 'node:tls';
import 'exceljs';
import '@tanstack/react-router';
import 'react/jsx-runtime';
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
const fetchReposAction_createServerFn_handler = createServerRpc("src_server_bitbucket_ts--fetchReposAction_createServerFn_handler", "/_serverFn", (opts, signal) => {
  return fetchReposAction.__executeServer(opts, signal);
});
const fetchBranchesAction_createServerFn_handler = createServerRpc("src_server_bitbucket_ts--fetchBranchesAction_createServerFn_handler", "/_serverFn", (opts, signal) => {
  return fetchBranchesAction.__executeServer(opts, signal);
});
const fetchCommitsAction_createServerFn_handler = createServerRpc("src_server_bitbucket_ts--fetchCommitsAction_createServerFn_handler", "/_serverFn", (opts, signal) => {
  return fetchCommitsAction.__executeServer(opts, signal);
});
const exportToExcelAction_createServerFn_handler = createServerRpc("src_server_bitbucket_ts--exportToExcelAction_createServerFn_handler", "/_serverFn", (opts, signal) => {
  return exportToExcelAction.__executeServer(opts, signal);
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
const fetchProjectsAction = createServerFn({
  method: "POST"
}).validator((data) => data).handler(fetchProjectsAction_createServerFn_handler, async ({
  data
}) => {
  return fetchProjects(data);
});
const fetchReposAction = createServerFn({
  method: "POST"
}).validator((data) => data).handler(fetchReposAction_createServerFn_handler, async ({
  data
}) => {
  return fetchRepos(data);
});
const fetchBranchesAction = createServerFn({
  method: "POST"
}).validator((data) => data).handler(fetchBranchesAction_createServerFn_handler, async ({
  data
}) => {
  return fetchBranches(data);
});
const fetchCommitsAction = createServerFn({
  method: "POST"
}).validator((data) => data).handler(fetchCommitsAction_createServerFn_handler, async ({
  data
}) => {
  const commits = await fetchCommits(data);
  return commits;
});
const exportToExcelAction = createServerFn({
  method: "POST"
}).validator((data) => data).handler(exportToExcelAction_createServerFn_handler, async ({
  data
}) => {
  const buffer = await generateExcelBuffer(data.commits, data.meta);
  return buffer.toString("base64");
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

export { exportToExcelAction_createServerFn_handler, fetchBranchesAction_createServerFn_handler, fetchCommitsAction_createServerFn_handler, fetchProjectsAction_createServerFn_handler, fetchReposAction_createServerFn_handler, optimizeTitlesAction_createServerFn_handler };
//# sourceMappingURL=bitbucket-D46wxuRF.mjs.map
