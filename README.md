# 🧠 Brain OS & Hyperself Documentation

> Official client-facing documentation for **Brain OS** and **Hyperself**.
> Built with [VitePress](https://vitepress.dev/) and Tailwind/Mermaid.

---

## 📖 Overview

This repository contains the complete documentation for the Brain OS architecture, instance topology, client onboarding, and satellite applications:

* **[Architecture Overview](overview.md)** — Core concepts, Incus container topology, telemetry pipelines, and memory layers.
* **[Instances Topology](instances.md)** — Fixed-address instances (`apps`, `ingest`, `db`, `events`) and network segmentation.
* **[Sites & Multi-tenancy](sites.md)** — Client profiles, isolation, secrets, and reverse proxy routing.
* **[Client Onboarding Guide](client-onboarding.md)** — Step-by-step setup from bare metal to a fully working private life OS.

---

## 🛠️ Local Development

### Prerequisites
* [Node.js](https://nodejs.org/) (>= 20)
* [pnpm](https://pnpm.io/) (>= 9)

### Running locally
```bash
# Install dependencies
pnpm install

# Start VitePress local dev server (default port 5175)
pnpm dev

# Build static production bundle
pnpm build

# Preview production build locally
pnpm preview
```

---

## 🔄 Canonical Source & Mirroring

This repository is an automated public mirror extracted from the primary monorepo (`apps/docs`).
All changes pushed to `main` in the core repository are automatically validated through security gates and synced here.
