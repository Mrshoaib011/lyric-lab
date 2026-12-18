# Lyric Lab

Lyric Lab is a small AI-native songwriting studio built with Next.js, TypeScript, Tailwind CSS, Prisma, PostgreSQL, and the OpenAI Responses API.

It includes:

- Email/password signup and login with signed, httpOnly session cookies.
- A lyric generator for topic, genre, mood, and language.
- A music prompt generator for idea, genre, mood, instruments, vocal style, and energy.
- New users start with 10 credits. Lyrics cost 5 and music prompts cost 2.
- Generated work is stored in PostgreSQL and shown in a personal archive.
- API keys stay on the server. Failed AI requests refund the reserved credits.
- Responsive layout, loading states, inline errors, empty states, and copy-to-clipboard.

## Local setup

### 1. Install

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Fill in:

- DATABASE_URL: a PostgreSQL URL from Neon or Supabase.
- OPENAI_API_KEY: a server-side OpenAI API key.
- OPENAI_MODEL: defaults to "gpt-5.4-mini".
- SESSION_SECRET: a long random string.

### 3. Create the database

```bash
npm run db:generate
npm run db:deploy
```

### 4. Start the app

```bash
npm run dev
```

Open http://localhost:3000, create an account, and start generating.

For production, set the same environment variables in Vercel and run `npm run build`; the build script applies committed Prisma migrations before compiling Next.js. Use a managed PostgreSQL provider; local SQLite is intentionally not used because Vercel serverless filesystems are ephemeral.

## AI model and free-tier note

The app is configured for `gpt-5.4-mini` through the official OpenAI JavaScript SDK and Responses API. For eligible API organizations, enabling the OpenAI data-sharing setting for inputs and outputs can activate the daily data-sharing incentive tier: GPT-5.4 mini and GPT-5.4 nano are included in the 10M-token model group, with up to 2.5M complimentary tokens per day for Build organizations or up to 10M per day for Launch and Grow organizations. This allowance applies only to eligible traffic shared with OpenAI, is shared across the models in that group, resets daily at 00:00 UTC, and overage is billed at normal rates; the organization must still have a positive balance. The normal model page's Free rate-limit tier is separate and may say unsupported, so eligibility must be confirmed in the organization's Data Sharing settings and Usage dashboard. To switch to `gpt-5.4-nano`, another provider, or a paid model later, set `OPENAI_MODEL` or replace the server adapter in `src/lib/openai.ts` while keeping the `/api/generate` response contract unchanged.

## Credit concurrency design

Before calling the model, /api/generate performs an atomic conditional update: it decrements credits only when credits are at least the requested cost, inside a transaction that also creates a pending generation. If two requests race and only one can afford the cost, exactly one update matches and the other receives a 402 response. If the AI request fails, the pending generation is marked failed and the same transaction refunds the reserved credits.

## Test login credentials

No password is committed to the repository. Create a test account from the signup screen after configuring the database, then share that evaluator account separately for a live submission. This avoids publishing a reusable credential in a public repository.

## Technical questions

### 1. How did you find and select your free AI model/API?

I compared the official OpenAI model documentation and selected `gpt-5.4-mini` because it is designed for high-volume workloads and works with the Responses API. For testing, the useful free allowance is OpenAI's data-sharing incentive: when an eligible organization enables sharing of inputs and outputs, GPT-5.4 mini and nano share a daily complimentary-token pool of up to 2.5M tokens for Build organizations or 10M tokens for Launch and Grow organizations. The allowance is only for eligible shared traffic, resets daily at 00:00 UTC, excludes tools and some other workloads, and overage is billed normally, so I would verify eligibility in the Data Sharing settings before promising free usage. The provider can still be replaced cleanly because all OpenAI-specific code is isolated in the server-side adapter and generation route.

### 2. Two requests arrive at the same time with enough credits for only one. How do you prevent both from using the credits?

I use a database transaction with a conditional update that only decrements a user when their current balance is at least the requested cost. The database serializes the competing updates, so one request updates one row and the other updates zero rows. The second request stops before calling the model, and a failed first request refunds its reservation.

### 3. Which AI coding tools did you use?

I used Codex to scaffold the Next.js project, reason about the API boundary, and draft the UI and server routes. It helped by turning the credit rules into an atomic reservation/refund flow and by generating the first responsive composer layout. The generated install command initially struggled with the workspace folder name and flaky npm network reads, so I corrected the scaffold path, reduced unnecessary dependencies, and verified the code with the local TypeScript and build checks.

### 4. How would you introduce a monthly Stripe subscription with recurring credits?

I would create a Stripe Product and monthly Price, then add Checkout in subscription mode with a server-created Checkout Session. Stripe webhooks would be the source of truth: on checkout completion and each successful invoice payment, the server would upsert the subscription and add that month’s credit grant idempotently. I would also handle cancellation, payment failure, and subscription status changes, storing Stripe customer/subscription IDs on the user and checking entitlements server-side before generation.

### 5. The application is live but suddenly becomes slow. What would you investigate first?

I would first compare request latency by route and check Vercel function logs, database timings, and OpenAI response latency. Then I would look for connection-pool exhaustion, slow or missing database indexes, unusually large prompts, repeated client fetches, and a spike in failed retries. I would reproduce the slow path with the same input, add tracing around reservation/model/database steps, and only then change caching, limits, or infrastructure.

## AI usage note

Tools used: Codex for implementation and code review, official OpenAI documentation for model/API verification, and the OpenAI Responses API for runtime generation.

Important prompts used in the app:

- Lyric generation asks for original, singable lyrics with section labels and no living-artist imitation or copied lyrics.
- Music prompt generation asks for sound palette, rhythm, arrangement, vocal performance, dynamics, mix direction, and approximate BPM.
- The assistant was also asked to preserve server-side API keys, refund failed generations, and keep the UI mobile-friendly.

## Three next improvements

1. Add streaming output so long lyrics appear progressively instead of arriving all at once.
2. Add saved drafts, result editing, export to Markdown, and one-click regeneration with the same inputs.
3. Add rate limiting, structured observability, and a Stripe subscription/credit ledger for production scale.
