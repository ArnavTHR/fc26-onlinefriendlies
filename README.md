# Kickoff : FC 26 Draft

Draft a football squad with a friend or build a starting XI on your own.

- Share a room code and take turns picking from 18,511 players.
- Search by player, club or nation and sort by rating or attribute.
- Play Classic or set equal budgets in Points mode. Each purchase costs its OVR. When no player is affordable, unclaimed players rated below 70 fill the remaining slots for free. Points squads have no reserves.
- Arrange your squad in 29 formations. Select a player to see positions and stats, then use Swap player to move them.
- Hear a soft bell for classic picks or a cash register effect for purchases.
- Export a CSV or try the experimental FC 26 PC squad editor on a backup.

## Run locally

Install Node.js 24, then run the following commands in the project folder.

```sh
npm ci
npm run dev
```

Open the local URL printed by Wrangler. Use a private window for the second manager. Run `npm test` to check the draft logic.

Built with React, TypeScript and Cloudflare Workers with D1. Squad files are processed in your browser. Keep room codes private.

[Deployment notes](DEPLOY.md) · [Data sources and credits](CREDITS.md)

Independent fan project. No affiliation with EA.
