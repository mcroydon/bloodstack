# bloodstack

Static `blood-web` marketing sites for **`bloodstack.org`** and every project in the Bloodstack ecosystem — generated with **zero user-written JavaScript** and **0 bytes of WebAssembly** (Tier 1 `blood-dom` for persistent Light/Dark theme switching and 1-click CLI copy) by a single pure-Blood static site generator (`Blood 0.0.28`), ready for **Cloudflare Workers Static Assets**.

## Sites Included

| Hostname | Worker Name | Source Project |
|---|---|---|
| `https://bloodstack.org` & `https://www.bloodstack.org` | `bloodstack-org` | Hub overview (`mcroydon/bloodstack`) |
| `https://bloodmist.bloodstack.org` | `bloodstack-bloodmist` | [`mcroydon/bloodmist`](https://github.com/mcroydon/bloodmist) (`v0.5.22`) |
| `https://bloodbal.bloodstack.org` | `bloodstack-bloodbal` | [`mcroydon/bloodbal`](https://github.com/mcroydon/bloodbal) (`v0.4.6`) |
| `https://petard.bloodstack.org` | `bloodstack-petard` | [`mcroydon/petard`](https://github.com/mcroydon/petard) (`v0.3.13`) |
| `https://bloodkey.bloodstack.org` | `bloodstack-bloodkey` | [`mcroydon/bloodkey`](https://github.com/mcroydon/bloodkey) (`v0.9.5`) |
| `https://b4.bloodstack.org` | `bloodstack-b4` | [`mcroydon/b4`](https://github.com/mcroydon/b4) (`v0.3.7`) |
| `https://bloodrow.bloodstack.org` | `bloodstack-bloodrow` | [`mcroydon/bloodrow`](https://github.com/mcroydon/bloodrow) (`v0.3.8`) |
| `https://bloodpact.bloodstack.org` | `bloodstack-bloodpact` | [`mcroydon/bloodpact`](https://github.com/mcroydon/bloodpact) (`v0.3.6`) |
| `https://bloodwrk.bloodstack.org` | `bloodstack-bloodwrk` | [`mcroydon/bloodwrk`](https://github.com/mcroydon/bloodwrk) (`v0.3.4`) |
| `https://bloodhound.bloodstack.org` | `bloodstack-bloodhound` | [`mcroydon/bloodhound`](https://github.com/mcroydon/bloodhound) (`v0.1.7`) |

Every site cross-links to every sibling project, `bloodstack.org`, and the interactive live demo at **`https://demo.bloodstack.org`**.

## Build & Local Preview

```sh
# 1. Check, lint, test, and generate all 10 static blood-web sites into dist/<site>/
./scripts/build.sh

# 2. Preview any site locally (default: bloodstack on http://127.0.0.1:4173/)
./scripts/preview.sh bloodstack 4173
./scripts/preview.sh bloodmist 4174
./scripts/preview.sh petard 4175
```

## Cloudflare Workers Deployment (Wrangler)

Each site has a preconfigured Cloudflare Workers Static Assets manifest in `deploy/<site>/wrangler.jsonc` with `custom_domain: true` routing for `<site>.bloodstack.org` (and apex + `www` on `bloodstack`), `404-page` handling, and Workers observability/tracing enabled.

```sh
# Verify all 10 Wrangler bundles without publishing (default)
./scripts/deploy.sh --dry-run

# Deploy a single site live
./scripts/deploy.sh --live bloodstack

# Deploy all 10 sites live to Cloudflare Workers
./scripts/deploy.sh --live --all
```

*(Ensure `bloodstack.org` is an active zone in your Cloudflare account so Workers Custom Domains can automatically provision DNS records and TLS certificates on deploy.)*

## Uptime Monitor (`monitor/`)

[`monitor/`](monitor/) is a Cloudflare Workers Cron Trigger (`*/5 * * * *`) that probes all 4 distributed tiers of `demo.bloodstack.org` (`/health`, `/r2/_b4/health`, `/sql/health`, `/consensus/health`) plus all 10 `*.bloodstack.org` static sites every 5 minutes, deduplicates state transitions in Workers KV (`MONITOR_STATE`), and sends alert/recovery emails via Cloudflare Email Sending (`monitor@bloodstack.org`) to the `ALERT_TO` Worker secret (never committed to git).

```sh
cd monitor
npx wrangler types
npx wrangler secret put ALERT_TO   # set destination alert email
npx wrangler deploy
```

## License

MIT — Copyright (c) 2026 Matt Croydon. Built with [`anomalyco/blood-web`](https://github.com/anomalyco/blood-web).
