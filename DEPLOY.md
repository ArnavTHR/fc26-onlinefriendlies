# Deployment

For local development, run `npm ci` and `npm run dev`. Wrangler uses the generic example configuration locally.

## Cloudflare

For an existing deployment, keep your original local `wrangler.jsonc` in the project root. It is ignored by Git. Check that it points to the intended Worker and D1 database. Never replace it with the example file on an existing deployment.

For a new deployment, copy `wrangler.example.jsonc` to `wrangler.jsonc`, set your own Worker and D1 names, then sign in with `npx wrangler login`. Keep the binding named `DB`. Run `npm run deploy` to publish. Verify the target account before deploying. The first request initializes the rooms table.

## Vercel

Set a pooled PostgreSQL connection string as DATABASE_URL in your project’s server-side environment. The included Vercel configuration builds the static frontend and serves the draft function. Use an independent database for previews.

## Privacy

Keep Cloudflare credentials, database exports, game saves, and local environment files out of commits. Check staged changes before every push. Never put secrets in the frontend. A browser can see API paths and its own requests. Share only the room invite with the other manager. Room records persist until deleted by the operator.
