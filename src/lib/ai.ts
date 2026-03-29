// AI API integration for commit title optimization
// Supports: Google Gemini (free) and Groq (free, Llama 3)

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent'
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'

interface CommitInput {
  hash: string
  message: string
  changes?: { path: string; type: string; diff?: string }[]
}

interface OptimizedResult {
  hash: string
  optimizedTitle: string
}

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
- Adding new exports, new components, new routes → "feat"
- Fixing conditions, null checks, error handling → "fix"
- Changing imports, renaming variables, moving code → "refactor"
- Adding try/catch, validation → "fix" or "refactor"
- CSS/style property changes → "style"
- Adding .test/.spec files → "test"

How to determine scope from file paths:
- Look at the most common directory/module in changed files
- e.g. src/components/Login* → scope is "login" or "auth"
- e.g. src/api/* → scope is "api"
- e.g. package.json → scope is "deps"
- Keep scope short (1-2 words)

Rules:
- Analyze the ACTUAL CODE CHANGES (+ and - lines) to determine the true intent
- Preserve any task/ticket IDs (e.g. PROJ-123) at the beginning of subject
- Keep the subject concise and lowercase
- Do NOT add explanations, just return the formatted messages`

// Detect provider from API key format
function detectProvider(apiKey: string): 'gemini' | 'groq' {
  // Groq keys start with "gsk_"
  if (apiKey.startsWith('gsk_')) return 'groq'
  return 'gemini'
}

export async function optimizeCommitTitles(
  apiKey: string,
  commits: CommitInput[]
): Promise<OptimizedResult[]> {
  const provider = detectProvider(apiKey)
  const batchSize = provider === 'groq' ? 20 : 10 // Groq has higher limits
  const results: OptimizedResult[] = []

  for (let i = 0; i < commits.length; i += batchSize) {
    const batch = commits.slice(i, i + batchSize)

    // Retry with exponential backoff for rate limits
    let retries = 0
    const maxRetries = 3
    while (retries <= maxRetries) {
      try {
        const batchResults = provider === 'groq'
          ? await processGroqBatch(apiKey, batch)
          : await processGeminiBatch(apiKey, batch)
        results.push(...batchResults)
        break
      } catch (err: any) {
        if (err?.message?.includes('rate limit') && retries < maxRetries) {
          retries++
          const delay = 5000 * retries // 5s, 10s, 15s
          await new Promise((r) => setTimeout(r, delay))
          continue
        }
        throw err
      }
    }

    // Delay between batches to avoid rate limits
    if (i + batchSize < commits.length) {
      await new Promise((r) => setTimeout(r, provider === 'groq' ? 1000 : 4000))
    }
  }

  return results
}

function buildUserPrompt(commits: CommitInput[]): string {
  return commits
    .map((c, idx) => {
      let entry = `${idx + 1}. Message: "${c.message}"`
      if (c.changes && c.changes.length > 0) {
        const fileEntries = c.changes
          .slice(0, 10)
          .map((ch) => {
            let fileEntry = `  ${ch.type}: ${ch.path}`
            if (ch.diff) {
              fileEntry += `\n    \`\`\`\n${ch.diff}\n    \`\`\``
            }
            return fileEntry
          })
          .join('\n')
        entry += `\n   Files:\n${fileEntries}`
        if (c.changes.length > 10) {
          entry += `\n   ... and ${c.changes.length - 10} more files`
        }
      }
      return entry
    })
    .join('\n\n')
}

function parseResponse(text: string, commits: CommitInput[]): OptimizedResult[] {
  const lines = text.split('\n').filter((l: string) => l.trim())
  return commits.map((commit, idx) => {
    const line = lines[idx] || ''
    const cleaned = line.replace(/^\d+[\.\)\:]?\s*/, '').trim()
    return {
      hash: commit.hash,
      optimizedTitle: cleaned || commit.message,
    }
  })
}

// ── Gemini Provider ──

async function processGeminiBatch(apiKey: string, commits: CommitInput[]): Promise<OptimizedResult[]> {
  const userPrompt = buildUserPrompt(commits)

  const requestBody = {
    system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{
      parts: [{
        text: `Convert these ${commits.length} commit messages to Karma convention. Use the file changes to determine the correct type and scope. Return ONLY the formatted messages, one per line, numbered to match:\n\n${userPrompt}`,
      }],
    }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 4096 },
  }

  const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
  })

  if (!response.ok) {
    const errorText = await response.text()
    if (response.status === 429) throw new Error('Gemini API rate limit exceeded. Retrying...')
    if (response.status === 400 || response.status === 403) throw new Error('Invalid Gemini API key.')
    throw new Error(`Gemini API error (${response.status}): ${errorText.substring(0, 200)}`)
  }

  const data = await response.json()
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
  return parseResponse(text, commits)
}

// ── Groq Provider (Llama 3) ──

async function processGroqBatch(apiKey: string, commits: CommitInput[]): Promise<OptimizedResult[]> {
  const userPrompt = buildUserPrompt(commits)

  const requestBody = {
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Convert these ${commits.length} commit messages to Karma convention. Use the file changes to determine the correct type and scope. Return ONLY the formatted messages, one per line, numbered to match:\n\n${userPrompt}`,
      },
    ],
    temperature: 0.1,
    max_tokens: 4096,
  }

  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(requestBody),
  })

  if (!response.ok) {
    const errorText = await response.text()
    if (response.status === 429) throw new Error('Groq API rate limit exceeded. Retrying...')
    if (response.status === 401) throw new Error('Invalid Groq API key. Get free at console.groq.com')
    throw new Error(`Groq API error (${response.status}): ${errorText.substring(0, 200)}`)
  }

  const data = await response.json()
  const text = data?.choices?.[0]?.message?.content || ''
  return parseResponse(text, commits)
}
