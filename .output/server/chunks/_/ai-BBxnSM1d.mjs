import invariant from 'tiny-invariant';
import * as https from 'node:https';
import * as http from 'node:http';
import * as tls from 'node:tls';
import ExcelJS from 'exceljs';

function sanitizeBase(base) {
  return base.replace(/^\/|\/$/g, "");
}
const createServerRpc = (functionId, serverBase, splitImportFn) => {
  invariant(
    splitImportFn,
    "\u{1F6A8}splitImportFn required for the server functions server runtime, but was not provided."
  );
  const sanitizedAppBase = sanitizeBase("/");
  const sanitizedServerBase = sanitizeBase(serverBase);
  const url = `${sanitizedAppBase ? `/${sanitizedAppBase}` : ``}/${sanitizedServerBase}/${functionId}`;
  return Object.assign(splitImportFn, {
    url,
    functionId
  });
};
const MERGE_PATTERNS = [
  /^Pull request #\d+/i,
  /^Merge pull request/i,
  /^Merge branch/i,
  /^Merge remote/i,
  /^Merged in /i
];
function isMergeCommit(message) {
  return MERGE_PATTERNS.some((p) => p.test(message));
}
function extractTaskId(message) {
  const match = message.match(/^([A-Z][A-Z0-9]+-\d+)/);
  return match ? match[1] : "";
}
function extractTitle(message) {
  const cleaned = message.replace(/^[A-Z][A-Z0-9]+-\d+[\s:.\-–—]*/, "").trim();
  return cleaned.split("\n")[0];
}
async function fetchCommits(options) {
  var _a, _b, _c, _d;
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
    proxy
  } = options;
  const maxLimit = limit === 0 ? Infinity : limit;
  const allCommits = [];
  let start = 0;
  const pageSize = 100;
  let isLastPage = false;
  const clean = (v) => typeof v === "string" && v ? v : void 0;
  const sinceDate = clean(since) ? new Date(since) : null;
  const untilDate = clean(until) ? /* @__PURE__ */ new Date(until + "T23:59:59") : null;
  const authorLower = ((_a = clean(author)) == null ? void 0 : _a.toLowerCase()) || null;
  while (!isLastPage && allCommits.length < maxLimit) {
    const queryParams = new URLSearchParams({
      until: `refs/heads/${branch}`,
      start: start.toString(),
      limit: pageSize.toString(),
      merges: "include"
    });
    const apiPath = `/rest/api/1.0/projects/${project}/repos/${repo}/commits?${queryParams.toString()}`;
    const url = `${baseUrl}${apiPath}`;
    const data = await makeRequest(url, token, proxy);
    if (!data || !data.values) {
      throw new Error(
        `Unexpected API response. Check credentials and URL.
Response: ${JSON.stringify(data).substring(0, 200)}`
      );
    }
    for (const commit of data.values) {
      const commitDate = new Date(commit.authorTimestamp);
      const message = (commit.message || "").trim();
      const commitAuthor = ((_b = commit.author) == null ? void 0 : _b.displayName) || ((_c = commit.author) == null ? void 0 : _c.name) || "Unknown";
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
        authorEmail: ((_d = commit.author) == null ? void 0 : _d.emailAddress) || "",
        date: commitDate.toISOString(),
        taskId: extractTaskId(message),
        title: extractTitle(message)
      });
      if (allCommits.length >= maxLimit) break;
    }
    isLastPage = isLastPage || data.isLastPage;
    start = data.nextPageStart || start + pageSize;
  }
  return allCommits;
}
async function fetchProjects(opts) {
  var _a, _b;
  const { baseUrl, token, proxy } = opts;
  const all = [];
  let start = 0;
  let isLastPage = false;
  while (!isLastPage) {
    const url = `${baseUrl}/rest/api/1.0/projects?start=${start}&limit=100`;
    const data = await makeRequest(url, token, proxy);
    if (data == null ? void 0 : data.values) {
      for (const p of data.values) {
        all.push({ key: p.key, name: p.name });
      }
    }
    isLastPage = (_a = data == null ? void 0 : data.isLastPage) != null ? _a : true;
    start = (_b = data == null ? void 0 : data.nextPageStart) != null ? _b : start + 100;
  }
  return all.sort((a, b) => a.key.localeCompare(b.key));
}
async function fetchRepos(opts) {
  var _a, _b;
  const { baseUrl, token, proxy, project } = opts;
  const all = [];
  let start = 0;
  let isLastPage = false;
  while (!isLastPage) {
    const url = `${baseUrl}/rest/api/1.0/projects/${project}/repos?start=${start}&limit=100`;
    const data = await makeRequest(url, token, proxy);
    if (data == null ? void 0 : data.values) {
      for (const r of data.values) {
        all.push({ slug: r.slug, name: r.name });
      }
    }
    isLastPage = (_a = data == null ? void 0 : data.isLastPage) != null ? _a : true;
    start = (_b = data == null ? void 0 : data.nextPageStart) != null ? _b : start + 100;
  }
  return all.sort((a, b) => a.name.localeCompare(b.name));
}
async function fetchBranches(opts) {
  var _a, _b, _c;
  const { baseUrl, token, proxy, project, repo } = opts;
  const all = [];
  let start = 0;
  let isLastPage = false;
  while (!isLastPage) {
    const url = `${baseUrl}/rest/api/1.0/projects/${project}/repos/${repo}/branches?start=${start}&limit=100`;
    const data = await makeRequest(url, token, proxy);
    if (data == null ? void 0 : data.values) {
      for (const b of data.values) {
        all.push({
          id: b.id,
          displayId: b.displayId,
          isDefault: (_a = b.isDefault) != null ? _a : false
        });
      }
    }
    isLastPage = (_b = data == null ? void 0 : data.isLastPage) != null ? _b : true;
    start = (_c = data == null ? void 0 : data.nextPageStart) != null ? _c : start + 100;
  }
  return all.sort((a, b) => {
    if (a.isDefault) return -1;
    if (b.isDefault) return 1;
    return a.displayId.localeCompare(b.displayId);
  });
}
async function fetchCommitChanges(baseUrl, token, project, repo, commitId, proxyUrl) {
  var _a, _b;
  const changesUrl = `${baseUrl}/rest/api/1.0/projects/${project}/repos/${repo}/commits/${commitId}/changes?limit=20`;
  const changesData = await makeRequest(changesUrl, token, proxyUrl);
  if (!changesData || !changesData.values) return [];
  const files = changesData.values.map((v) => {
    var _a2, _b2;
    return {
      path: ((_a2 = v.path) == null ? void 0 : _a2.toString) || ((_b2 = v.path) == null ? void 0 : _b2.name) || v.path || "",
      type: v.type || "MODIFY"
    };
  });
  const diffUrl = `${baseUrl}/rest/api/1.0/projects/${project}/repos/${repo}/commits/${commitId}/diff?contextLines=0&whitespace=IGNORE_ALL`;
  try {
    const diffData = await makeRequest(diffUrl, token, proxyUrl);
    if (diffData && diffData.diffs) {
      const MAX_FILES = 5;
      const MAX_LINES_PER_FILE = 20;
      for (const diff of diffData.diffs.slice(0, MAX_FILES)) {
        const filePath = ((_a = diff.destination) == null ? void 0 : _a.toString) || ((_b = diff.source) == null ? void 0 : _b.toString) || "";
        const file = files.find((f) => f.path === filePath || filePath.includes(f.path) || f.path.includes(filePath));
        if (file && diff.hunks) {
          const lines = [];
          for (const hunk of diff.hunks) {
            for (const seg of hunk.segments || []) {
              const prefix = seg.type === "ADDED" ? "+" : seg.type === "REMOVED" ? "-" : " ";
              for (const line of seg.lines || []) {
                if (lines.length < MAX_LINES_PER_FILE) {
                  lines.push(`${prefix} ${line.line}`);
                }
              }
            }
          }
          if (lines.length > 0) {
            file.diff = lines.join("\n");
          }
        }
      }
    }
  } catch {
  }
  return files;
}
function makeRequest(url, token, proxyUrl) {
  const parsedUrl = new URL(url);
  const isHttps = parsedUrl.protocol === "https:";
  const targetHost = parsedUrl.hostname;
  const targetPort = parseInt(parsedUrl.port) || (isHttps ? 443 : 80);
  const requestHeaders = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json"
  };
  function handleResponse(statusCode, body) {
    if (statusCode === 401) {
      throw new Error("Authentication failed (401). Check your Personal Access Token.");
    }
    if (statusCode === 404) {
      throw new Error("Not found (404). Check project key, repo slug, and branch name.");
    }
    if (statusCode >= 400) {
      throw new Error(`API error (${statusCode}): ${body.substring(0, 300)}`);
    }
    try {
      return JSON.parse(body);
    } catch {
      throw new Error(`Failed to parse API response: ${body.substring(0, 200)}`);
    }
  }
  if (!proxyUrl) {
    return new Promise((resolve, reject) => {
      const client = isHttps ? https : http;
      const req = client.request(
        {
          hostname: targetHost,
          port: targetPort,
          path: parsedUrl.pathname + parsedUrl.search,
          method: "GET",
          headers: requestHeaders,
          rejectUnauthorized: false
        },
        (res) => {
          const chunks = [];
          res.on("data", (chunk) => chunks.push(chunk));
          res.on("end", () => {
            const body = Buffer.concat(chunks).toString("utf-8");
            try {
              resolve(handleResponse(res.statusCode || 500, body));
            } catch (err) {
              reject(err);
            }
          });
        }
      );
      req.on("error", (err) => reject(new Error(`Request failed: ${err.message}`)));
      req.end();
    });
  }
  return new Promise((resolve, reject) => {
    const proxy = new URL(proxyUrl);
    const proxyAuth = proxy.username ? `${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}` : null;
    const connectHeaders = {
      Host: `${targetHost}:${targetPort}`
    };
    if (proxyAuth) {
      connectHeaders["Proxy-Authorization"] = "Basic " + Buffer.from(proxyAuth).toString("base64");
    }
    const connectReq = http.request({
      hostname: proxy.hostname,
      port: parseInt(proxy.port) || 9090,
      method: "CONNECT",
      path: `${targetHost}:${targetPort}`,
      headers: connectHeaders
    });
    connectReq.on("connect", (_res, socket) => {
      if (_res.statusCode !== 200) {
        reject(new Error(`Proxy CONNECT failed (${_res.statusCode}). Check proxy credentials.`));
        socket.destroy();
        return;
      }
      const tunnelReq = https.request(
        {
          hostname: targetHost,
          port: targetPort,
          path: parsedUrl.pathname + parsedUrl.search,
          method: "GET",
          headers: requestHeaders,
          createConnection: () => tls.connect({
            host: targetHost,
            socket,
            rejectUnauthorized: false,
            servername: targetHost
          })
        },
        (res) => {
          const chunks = [];
          res.on("data", (chunk) => chunks.push(chunk));
          res.on("end", () => {
            const body = Buffer.concat(chunks).toString("utf-8");
            try {
              resolve(handleResponse(res.statusCode || 500, body));
            } catch (err) {
              reject(err);
            }
          });
        }
      );
      tunnelReq.on("error", (err) => reject(new Error(`TLS tunnel error: ${err.message}`)));
      tunnelReq.end();
    });
    connectReq.on("error", (err) => reject(new Error(`Proxy connection failed: ${err.message}`)));
    connectReq.end();
  });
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
async function generateExcelBuffer(commits, meta) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Bitbucket Commit Extractor";
  workbook.created = /* @__PURE__ */ new Date();
  const sheet = workbook.addWorksheet("Commits");
  const titleRow = sheet.addRow([
    `Commits: ${meta.project} / ${meta.repo} \u2014 Branch: ${meta.branch}`
  ]);
  titleRow.font = { bold: true, size: 14 };
  sheet.mergeCells("A1:G1");
  const dateRow = sheet.addRow([
    `Exported: ${(/* @__PURE__ */ new Date()).toLocaleString("vi-VN")}  |  Total commits: ${commits.length}`
  ]);
  dateRow.font = { italic: true, color: { argb: "FF666666" } };
  sheet.mergeCells("A2:G2");
  sheet.addRow([]);
  const headers = ["Task ID", "Title", "Sprint", "Owner", "Status", "Start Date", "End Date"];
  const headerRow = sheet.addRow(headers);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0052CC" }
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      bottom: { style: "thin", color: { argb: "FF333333" } }
    };
  });
  commits.forEach((commit, index) => {
    const row = sheet.addRow([
      commit.taskId,
      commit.title,
      "",
      commit.author,
      "",
      formatDate(commit.date),
      ""
    ]);
    if (index % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF5F5F5" }
        };
      });
    }
    row.getCell(2).alignment = { wrapText: true, vertical: "top" };
  });
  sheet.getColumn(1).width = 16;
  sheet.getColumn(2).width = 60;
  sheet.getColumn(3).width = 14;
  sheet.getColumn(4).width = 28;
  sheet.getColumn(5).width = 14;
  sheet.getColumn(6).width = 20;
  sheet.getColumn(7).width = 20;
  sheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4 + commits.length, column: 7 }
  };
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const SYSTEM_PROMPT = `You are a commit message formatter. You receive commit messages along with file changes AND actual code diffs (lines added with +, removed with -). Use ALL of this context to produce the most accurate Karma convention commit message.

Karma convention format: <type>(<scope>): <subject>

Types and when to use them:
- feat: new feature, new functionality, new file/component/page
- fix: bug fix, error correction, hotfix
- docs: documentation changes (README, comments, JSDoc)
- style: formatting, CSS, styling changes (no logic change)
- refactor: code restructuring without changing behavior
- test: adding or updating tests
- chore: build process, configs, dependencies, CI/CD
- perf: performance improvements
- ci: CI/CD pipeline changes
- build: build system, webpack, vite, package.json changes

How to determine type from diff content:
- Adding new exports, new components, new routes \u2192 "feat"
- Fixing conditions, null checks, error handling \u2192 "fix"
- Changing imports, renaming variables, moving code \u2192 "refactor"
- Adding try/catch, validation \u2192 "fix" or "refactor"
- CSS/style property changes \u2192 "style"
- Adding .test/.spec files \u2192 "test"

How to determine scope from file paths:
- Look at the most common directory/module in changed files
- e.g. src/components/Login* \u2192 scope is "login" or "auth"
- e.g. src/api/* \u2192 scope is "api"
- e.g. package.json \u2192 scope is "deps"
- Keep scope short (1-2 words)

Rules:
- Analyze the ACTUAL CODE CHANGES (+ and - lines) to determine the true intent
- Preserve any task/ticket IDs (e.g. PROJ-123) at the beginning of subject
- Keep the subject concise and lowercase
- Do NOT add explanations, just return the formatted messages`;
function detectProvider(apiKey) {
  if (apiKey.startsWith("gsk_")) return "groq";
  return "gemini";
}
async function optimizeCommitTitles(apiKey, commits) {
  var _a;
  const provider = detectProvider(apiKey);
  const batchSize = provider === "groq" ? 20 : 10;
  const results = [];
  for (let i = 0; i < commits.length; i += batchSize) {
    const batch = commits.slice(i, i + batchSize);
    let retries = 0;
    const maxRetries = 3;
    while (retries <= maxRetries) {
      try {
        const batchResults = provider === "groq" ? await processGroqBatch(apiKey, batch) : await processGeminiBatch(apiKey, batch);
        results.push(...batchResults);
        break;
      } catch (err) {
        if (((_a = err == null ? void 0 : err.message) == null ? void 0 : _a.includes("rate limit")) && retries < maxRetries) {
          retries++;
          const delay = 5e3 * retries;
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        throw err;
      }
    }
    if (i + batchSize < commits.length) {
      await new Promise((r) => setTimeout(r, provider === "groq" ? 1e3 : 4e3));
    }
  }
  return results;
}
function buildUserPrompt(commits) {
  return commits.map((c, idx) => {
    let entry = `${idx + 1}. Message: "${c.message}"`;
    if (c.changes && c.changes.length > 0) {
      const fileEntries = c.changes.slice(0, 10).map((ch) => {
        let fileEntry = `  ${ch.type}: ${ch.path}`;
        if (ch.diff) {
          fileEntry += `
    \`\`\`
${ch.diff}
    \`\`\``;
        }
        return fileEntry;
      }).join("\n");
      entry += `
   Files:
${fileEntries}`;
      if (c.changes.length > 10) {
        entry += `
   ... and ${c.changes.length - 10} more files`;
      }
    }
    return entry;
  }).join("\n\n");
}
function parseResponse(text, commits) {
  const lines = text.split("\n").filter((l) => l.trim());
  return commits.map((commit, idx) => {
    const line = lines[idx] || "";
    const cleaned = line.replace(/^\d+[\.\)\:]?\s*/, "").trim();
    return {
      hash: commit.hash,
      optimizedTitle: cleaned || commit.message
    };
  });
}
async function processGeminiBatch(apiKey, commits) {
  var _a, _b, _c, _d, _e;
  const userPrompt = buildUserPrompt(commits);
  const requestBody = {
    system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{
      parts: [{
        text: `Convert these ${commits.length} commit messages to Karma convention. Use the file changes to determine the correct type and scope. Return ONLY the formatted messages, one per line, numbered to match:

${userPrompt}`
      }]
    }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 4096 }
  };
  const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(requestBody)
  });
  if (!response.ok) {
    const errorText = await response.text();
    if (response.status === 429) throw new Error("Gemini API rate limit exceeded. Retrying...");
    if (response.status === 400 || response.status === 403) throw new Error("Invalid Gemini API key.");
    throw new Error(`Gemini API error (${response.status}): ${errorText.substring(0, 200)}`);
  }
  const data = await response.json();
  const text = ((_e = (_d = (_c = (_b = (_a = data == null ? void 0 : data.candidates) == null ? void 0 : _a[0]) == null ? void 0 : _b.content) == null ? void 0 : _c.parts) == null ? void 0 : _d[0]) == null ? void 0 : _e.text) || "";
  return parseResponse(text, commits);
}
async function processGroqBatch(apiKey, commits) {
  var _a, _b, _c;
  const userPrompt = buildUserPrompt(commits);
  const requestBody = {
    model: "llama-3.3-70b-versatile",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `Convert these ${commits.length} commit messages to Karma convention. Use the file changes to determine the correct type and scope. Return ONLY the formatted messages, one per line, numbered to match:

${userPrompt}`
      }
    ],
    temperature: 0.1,
    max_tokens: 4096
  };
  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(requestBody)
  });
  if (!response.ok) {
    const errorText = await response.text();
    if (response.status === 429) throw new Error("Groq API rate limit exceeded. Retrying...");
    if (response.status === 401) throw new Error("Invalid Groq API key. Get free at console.groq.com");
    throw new Error(`Groq API error (${response.status}): ${errorText.substring(0, 200)}`);
  }
  const data = await response.json();
  const text = ((_c = (_b = (_a = data == null ? void 0 : data.choices) == null ? void 0 : _a[0]) == null ? void 0 : _b.message) == null ? void 0 : _c.content) || "";
  return parseResponse(text, commits);
}

export { fetchCommitChanges as a, fetchProjects as b, fetchRepos as c, createServerRpc as d, fetchBranches as e, fetchCommits as f, generateExcelBuffer as g, optimizeCommitTitles as o };
//# sourceMappingURL=ai-BBxnSM1d.mjs.map
