# LearnAI

<p align="center">
  <strong>Learn what matters to you. Pick up where you left off.</strong>
  <br />
  A personal AI learning companion for curious minds, career pivots, and real-world questions.
</p>

<p align="center">
  <a href="https://github.com/Abhi-MS/LearnAI/actions/workflows/ci.yml"><img src="https://github.com/Abhi-MS/LearnAI/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
</p>

LearnAI is built around a simple idea: **learning should follow your curiosity, not force you through someone else's course.** Tell it what you want to understand, explore the topics that matter to you, and have a tutor meet you at your level. Come back later and continue from a concise note of what you already covered.

There are no required lesson lengths or streaks. And a good-sounding conversation is not treated as proof that you learned something: progress comes from validated quiz results.

**[Try the live demo](https://learn-ai-silk.vercel.app/)** — sign in with Google, or continue as a guest.

![LearnAI learning plan, tutor conversation, and quiz panel in the library-inspired theme](demo-library.png)

The screenshot shows the library-inspired theme used by the live demo.

<details>
<summary>Earlier demo screenshots</summary>

![LearnAI learning plan and tutor conversation](demo-tutor.png)

![LearnAI demo sign-in screen](demo.png)

</details>

## The learning loop

1. **Choose your direction.** Describe an industry, skill, or subject. LearnAI creates a starting plan, and you can change it, add topics, or keep separate explorations.
2. **Follow the question.** Open a topic for an explanation, then ask what you actually want to know. The tutor uses examples and analogies, draws a diagram when it helps, and invites you to keep exploring.
3. **Pick up where you left off.** After a completed follow-up exchange, LearnAI can save a short topic note with the key ideas and a suggested next step when you leave the topic—not your full conversation.
4. **Check what stuck.** Take an optional five-question quiz. Two independent grading checks validate the result; a passing score moves your topic forward.

## What makes it different

- **Your path, not a prescribed syllabus.** Start with an AI-generated plan, then add your own topics and follow your interests.
- **Flexible by design.** Explore in short sessions or go deeper; there is no timer or required sequence.
- **A tutor, not a talking search box.** Learn through explanations and dialogue, with diagrams used selectively and learning checks offered when useful.
- **Progress with evidence.** Topic levels are based on validated quiz outcomes, not time spent, chat activity, or AI guesses about mastery.
- **Continuity without chat hoarding.** A rolling note helps you resume while the full tutor conversation is discarded when the session ends.

## Project status

The core learning loop is implemented: sign-in, personal learning plans, topic management, tutoring, resumable topic notes, quizzes, and evidence-based progress. A demo is available on Vercel; formal evaluation and Azure deployment are still planned. See the [product blueprint](BLUEPRINT.md) for the principles behind the project and what is next.

## Run locally

### You will need

- Node.js 20 or later
- A Supabase project with anonymous sign-ins and CAPTCHA enabled; configure Google sign-in if you also want Google accounts
- A Cloudflare Turnstile widget and its public site key
- A Google Gemini API key

### Setup

1. Install packages and create your local environment file:

   ```sh
   npm install
   cp .env.example .env.local
   ```

   On PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`.

2. In `.env.local`, configure `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, and `GEMINI_API_KEY`. The other settings are optional; see [`.env.example`](.env.example).
3. Apply the SQL files in [`db/migrations`](db/migrations) in numeric order (`001` through `011`) to your Supabase database. Migrations `003` through `011` build on the earlier schema and Supabase Auth. Apply only migrations that have not already been applied.
4. In Supabase Auth, enable anonymous sign-ins and configure CAPTCHA with Cloudflare Turnstile's **secret key**. Add the public **site key** to `.env.local` and your deployment environment as `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; allow `localhost` and your deployed hostname in the Turnstile widget settings. Never put the secret key in the app or a `NEXT_PUBLIC_` variable. To enable Google sign-in and guest account linking, configure Google and enable manual identity linking in Supabase Auth. In Supabase URL Configuration, allow both `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/callback?link=1`, along with the corresponding deployed URLs. If a redirect URL is not allowed, Supabase may send users to the Site URL instead, where their original browser session is unavailable.
5. Start the app:

   ```sh
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). Check the database connection at `/api/health/db`.

For Vercel deployments, set a long, random `CRON_SECRET` in the production environment before deploying. The scheduled job in [`vercel.json`](vercel.json) runs daily at 03:00 UTC and deletes up to 1,000 guest accounts inactive for at least 30 days per run. Without the secret, cleanup requests are rejected. The schedule runs on the production deployment; local development does not run it automatically.

### Checks

```sh
npm run lint
npm run test -- --run
npm run build
```

CI runs lint and tests on pushes to `main`/`master` and on pull requests.

## BuildHybridAI 2026

When configured, LearnAI uses Firebase AI Logic in the browser for single-turn structured requests:

| Feature | Generation path |
| --- | --- |
| Learning plans and rolling topic notes | Hybrid: prefers Gemini Nano on-device, then Firebase cloud Gemini when the device model is unavailable or still downloading. LearnAI's server provides an additional fallback. |
| Tutor conversation and quiz grading | Server-side Gemini; not on-device hybrid generation. |

After a successful plan or note save, a status reports **On-device (Gemini Nano)**, **Cloud (Firebase)**, or **Cloud (server)**. The server validates generated plans and notes before saving them; concurrent note edits are protected by a revision check.

If hybrid generation fails, produces invalid output, or its prompt exceeds the 8,000-byte limit, LearnAI uses its existing server-side Gemini generation. Browser page-exit saves also use the server. Your learning goal or conversation and existing note may therefore be sent to Google in the cloud. Notes are saved to your account regardless of where they were generated. Hybrid output does not grade quizzes or determine progress. Like other AI output, plans and notes can be inaccurate.

### Firebase and App Check setup

1. In Firebase, create or select a project, register a web app, and complete **AI Services > AI Logic** setup with the Gemini Developer API. Confirm the required APIs are enabled and App Check is enforced for Firebase AI Logic.
2. In Google Cloud reCAPTCHA Enterprise, create a **score-based web key** for your deployed Vercel hostname(s); do not add `localhost` to a production key. Register the Firebase web app with this key under **App Check > Apps** using the reCAPTCHA Enterprise provider.
3. Set `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, and `NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY` from the web app configuration and reCAPTCHA key in `.env.local` and in Vercel. These are public client identifiers, not the server `GEMINI_API_KEY` or an App Check debug token. Missing values cause generation to fall back to the server.
4. For local development only, run `npm run dev`, create a learning plan or save a topic note, and register the App Check debug token printed in the browser console under **App Check > Apps > Manage debug tokens**. The first request may fall back to server generation before registration. Keep the token private and never commit it. The debug provider is enabled only on `localhost` in development builds; deployed builds use reCAPTCHA Enterprise.
5. Redeploy after setting Vercel environment variables. Review App Check metrics and quotas; enforcement can block clients that cannot pass attestation.

### Judge walkthrough

The live demo is [learn-ai-silk.vercel.app](https://learn-ai-silk.vercel.app/). Continue as a guest and create an exploration; check the generation status. Open a topic, ask a follow-up, and close the tutor to save its note and see the note's generation status. Reopen the topic and expand **Topic notes** to read the saved note.

For on-device inference, use Chrome Desktop 139 or newer on a supported device, enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, and restart Chrome. The first request may download the model and use the cloud while it downloads; subsequent requests can show **On-device (Gemini Nano)** once the model is available. Another browser or unsupported device can show **Cloud (Firebase)**, provided App Check and the cloud service are configured, or **Cloud (server)** if hybrid generation fails. These paths depend on browser, hardware, network, quota, and attestation availability; neither is guaranteed. To inspect the existing validated grading path, take the optional quiz in the tutor.

Chrome's current requirements include at least 22 GB free on the volume containing the Chrome profile and either a GPU with more than 4 GB of VRAM or a CPU with at least 16 GB of RAM and 4 cores. The initial model download also requires an unmetered connection. See [Chrome's hardware requirements](https://developer.chrome.com/docs/ai/get-started#required-hardware) for supported operating systems and current details.

To check model availability, open DevTools on the app page and run `await LanguageModel.availability()` in the console. Chrome reports `available`, `downloadable`, `downloading`, or `unavailable`; see its [model download and troubleshooting guide](https://developer.chrome.com/docs/ai/get-started#model-download) for next steps. If `LanguageModel` is not defined, check Chrome's version and flag. [Web AI Studio](https://web-ai.studio/extension) is an optional diagnostic extension, not a requirement to use LearnAI.

Run `npm run lint`, `npx tsc --noEmit`, and `npm run test -- --run` locally. See [DEVPOST.md](DEVPOST.md) for the submission-period summary and demo script.

## Privacy and AI limitations

LearnAI may send learning goals, topic names, active tutor context, quiz content, and topic notes to Google Gemini in the cloud to generate plans, explanations, summaries, and assessments. For some recall checkpoints, it may also send up to 50 recently studied topic names. Supabase stores your account's learning plan, topic progress, quiz plans and results, concept gaps, and one rolling note per topic. Full tutor conversations are not retained as chat history; submitted quiz answers are not stored as answers, though scores and feedback are.

Guest access creates a Supabase anonymous user and uses Cloudflare Turnstile for bot protection. Guest access is tied to the browser session: signing out deletes the guest account and its progress, while clearing browser data or switching devices prevents recovery. Inactive guest accounts are eligible for scheduled deletion after 30 days. Use **Keep progress** to link a Google account before losing the session; a Google account already used with LearnAI cannot be linked or merged. Review Cloudflare's data-handling terms as well.

Do not submit sensitive or confidential information. Gemini responses, generated quizzes, and grading can be inaccurate or outdated; verify important claims with reliable, current sources. Review Google's and Supabase's data-handling terms before using the app with real learner data.

App and MCP daily rate limits are tracked in memory per process and reset at UTC midnight or on restart; they are not shared across instances. Per-user limits alone do not prevent someone from creating multiple guest accounts.

Gemini requests retry transient provider failures up to twice with backoff; persistent failures are reported to the learner.

The optional Sentry integration sends reduced generic error events; performance tracing is disabled. Server logs include tutor failure stages, output-validation failures, and provider HTTP status codes when available, without prompts or provider messages. Supabase database connections verify TLS certificates and hostnames. If your database requires a custom CA, set `SUPABASE_DB_CA_CERT` as described in [`.env.example`](.env.example)—do not disable certificate verification.

## Read-only MCP server

Run `npm run mcp` to start the stdio MCP server. It exposes `list_tracks` and `list_topics` against the app's Postgres database; calls are rate-limited with `MCP_DAILY_CALL_LIMIT` (default `500`), and each topic listing is capped at 25 results.

## Documentation

- [Product blueprint](BLUEPRINT.md) — product concept, principles, shipped capabilities, and roadmap.
- [Database notes](db/README.md) — schema overview and migration guidance.
