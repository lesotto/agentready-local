# AgentReady Local

Turns local newspaper and small-business websites into agent-ready markdown (llms.txt, llms-full.txt, agent-manifest.json, one .md per page), and gives newsrooms a self-service AI Studio: probe ChatGPT, Claude, Gemini and Grok before writing (AEO), draft from reporter notes with any model, add a picture with AI alt text, verify every fact, then publish to an agent feed.

Three editions:

1. **Newsroom converter**: whole site to markdown, honoring robots.txt. Endpoints stay private until the publisher verifies ownership.
2. **AI Studio**: AEO probe, multi-model drafting, images, `[[VERIFY]]` fact gate, publish with AI disclosure and NewsArticle JSON-LD.
3. **Small business**: site to markdown plus a structured profile (hours, services, location, FAQs) agents can quote.

Demo login: `demo@agentready.news` / `agentready` (or "Open demo workspace").

## Deploy on Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Flesotto%2Fagentready-local&env=ANTHROPIC_API_KEY,OPENAI_API_KEY&envDescription=Each%20AI%20key%20turns%20that%20model%20on.%20GEMINI_API_KEY%20and%20XAI_API_KEY%20are%20optional.&project-name=agentready-local)

1. In Vercel: **Add New → Project → Import** this GitHub repo. Leave framework as "Other"; `vercel.json` already sets the build (`npm run vercel-build`, which writes a Build Output API bundle to `.vercel/output`).
2. Add environment variables (Settings → Environment Variables). Each key you add turns that model on:

| Variable | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | Recommended | Claude: drafting, alt text, captions, AEO synthesis |
| `OPENAI_API_KEY` | Recommended | ChatGPT drafting and probe, image generation |
| `GEMINI_API_KEY` | Optional | Gemini in the probe and drafting |
| `XAI_API_KEY` | Optional | Grok in the probe and drafting |
| `ANTHROPIC_MODEL`, `OPENAI_MODEL`, `GEMINI_MODEL`, `XAI_MODEL`, `OPENAI_IMAGE_MODEL` | Optional | Override model names (defaults: `claude-sonnet-4-5`, `gpt-5.1`, `gemini-2.5-flash`, `grok-4`, `gpt-image-1`) |
| `PUBLIC_BASE_URL` | Optional | Your custom domain, used in seeded agent links |

3. Deploy. Node 22 is pinned in `package.json`. Functions run up to 300 s (the AEO probe takes about 20–40 s); long runs need Fluid compute, which is on by default for new projects.

### Storage on Vercel (read before going beyond a demo)

On Vercel the SQLite database and images live in `/tmp`, which is per-instance and temporary. Each new instance re-seeds the demo workspace (the published Englewood article). Accounts and new work you create can disappear when instances recycle or scale out. For production, move storage to a managed database (for example Neon Postgres or Turso) and images to Vercel Blob or S3.

## Run locally

```bash
npm install
cp .env.example .env   # add keys, set AI_PROVIDER_MODE=direct
npm run dev            # http://localhost:5000
```

## Agent endpoints

- `/api/agent` directory of public editions
- `/api/agent/:slug/llms.txt`, `/llms-full.txt`, `/agent-manifest.json`, `/:page.md`
