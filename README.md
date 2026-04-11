# Johnson Solids

Interactive poster-style explorer for all 92 Johnson solids, built with React, TypeScript, Three.js, and Vite.

The app renders every Johnson solid in a single 3D scene, colors faces by inferred primitive families, shows an unfolded 2D net for each solid, and can export the full layout as print-ready SVG.

## Features

- Browse all 92 Johnson solids in a single overview.
- Hover a solid to see its ID, name, and topological counts: vertices, edges, faces, and Euler characteristic.
- Drag individual solids to inspect them without moving the whole scene.
- Pan the poster from empty space and zoom with the mouse wheel.
- Toggle auto-rotation, background mode, palette intensity, component variants, and face opacity.
- Choose a poster layout ratio separately from export so the live poster and the SVG use the same solid arrangement.
- View an unfolded net for every solid.
- Export the current poster layout as SVG using only the paper sizes that match the selected layout ratio.

## Tech Stack

- React 19
- TypeScript
- Vite 8
- Three.js
- React Three Fiber
- Drei
- Tailwind CSS 4
- Culori for OKLCH-based color generation
- `polyhedra` package as the Johnson solid data source

## How It Works

### 1. Solid data

The Johnson solid geometry comes from `polyhedra/data/johnson.json` and is transformed into runtime-ready objects in `src/lib/polyhedra.ts`.

Each solid includes:

- triangulated mesh geometry for rendering,
- line geometry for edges,
- raw vertices and faces for analysis,
- optional decomposition metadata from `src/data/decomposition.json`.

### 2. Primitive-family coloring

`src/utils/colorUtils.ts` builds an OKLCH palette from a single user-selected base color.

Faces are colored by inferred component family:

- `core`
- `pyramid`
- `prism`
- `antiprism`
- `cupola`
- `rotunda`
- `other`

This gives related substructures consistent hues while preserving local shading.

### 3. Net generation

`src/lib/netGenerator.ts` unfolds each solid into a 2D net by:

1. building face adjacency,
2. creating a spanning tree over faces,
3. projecting connected faces into 2D.

The result is used both in the live UI and in SVG export.

### 4. Poster orientation

`src/utils/orientation.ts` computes a stable “best” viewing orientation for each solid. It scores many candidate directions based on visible faces, separation, entropy, visibility, and depth spread, then refines the best candidates.

### 5. SVG export

`src/utils/svgExport.ts` recreates the poster as a standalone SVG, including:

- title cards,
- 3D solid renderings,
- unfolded nets,
- primitive-family legend.

## Getting Started

### Prerequisites

- Node.js 20.19+ recommended
- npm
- WSL recommended on Windows

### Install

If `nvm` is available, align your shell to the version pinned in `.nvmrc` first:

```bash
nvm use
```

On Windows, run installation and all `npm run ...` commands from WSL so native dependencies are installed for the same platform you are using to run the app.

```bash
npm install
```

### Run the dev server

```bash
npm run dev
```

The app starts on [http://localhost:3000](http://localhost:3000).

### WSL note

On Windows, prefer a full WSL workflow for this repository: run `nvm use`, `npm install`, and all `npm run ...` commands inside WSL.

Do not mix Windows-installed `node_modules` with WSL execution, or the reverse, because native Vite and Rolldown dependencies can break when install and run happen on different platforms.

If you run the dev server inside WSL while editing files on the Windows filesystem, use the WSL machine IP in the browser for the most reliable live reload behavior.

Example:

```text
http://172.x.x.x:3000
```

The Vite config already enables polling-based file watching for this setup.

### Build for production

```bash
npm run build
```

### Preview the production build

```bash
npm run preview
```

### Type-check

```bash
npm run lint:types
```

### Run tests

```bash
npm test
```

### Run the full local CI pipeline

```bash
npm run ci
```

## Available npm Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Starts the Vite dev server on port 3000. |
| `npm run build` | Builds the production bundle. |
| `npm run preview` | Serves the built app locally. |
| `npm run lint` | Runs type-checking and ESLint. |
| `npm run lint:types` | Runs TypeScript type-checking with `tsc --noEmit`. |
| `npm run lint:eslint` | Runs ESLint across the TypeScript codebase. |
| `npm test` | Runs the Vitest suite once. |
| `npm run test:coverage` | Runs Vitest and generates a coverage report. |
| `npm run ci` | Runs the local CI pipeline: lint, coverage, and build. |
| `npm run clean` | Removes `dist`. Uses `rm -rf`, so it is best run in WSL or Git Bash on Windows. |

## Project Structure

```text
.
├─ src/
│  ├─ App.tsx                  # Main UI and 3D scene
│  ├─ data/
│  │  └─ decomposition.json    # Primitive-family assignments per solid
│  ├─ lib/
│  │  ├─ netGenerator.ts       # 2D net unfolding
│  │  └─ polyhedra.ts          # Johnson solid data loading and geometry prep
│  └─ utils/
│     ├─ colorUtils.ts         # OKLCH palette and shading helpers
│     ├─ orientation.ts        # Best-view orientation search
│     └─ svgExport.ts          # Poster SVG generation
├─ scripts/                    # Data-generation and verification helpers
├─ index.html
├─ package.json
├─ tsconfig.json
└─ vite.config.ts
```

## Data Scripts

The `scripts/` folder contains one-off utilities used while building the dataset, especially the decomposition metadata.

Examples include:

- `generate_decomposition.js`
- `generate_decomposition_better.js`
- `test_*.js`

These are not currently wired into `package.json`, so they are intended to be run manually when needed.

## CI/CD

The repository now includes GitHub Actions workflows for validation, deployment, and security scanning:

- [.github/workflows/ci.yml](.github/workflows/ci.yml) runs install, lint, test coverage, and production build on pull requests and pushes to `main`.
- [.github/workflows/deploy.yml](.github/workflows/deploy.yml) deploys the built `dist` output to Cloudflare Pages after successful CI on `main`.
- [.github/workflows/codeql.yml](.github/workflows/codeql.yml) runs CodeQL analysis on pull requests, pushes to `main`, and on a weekly schedule.
- [.github/dependabot.yml](.github/dependabot.yml) keeps npm packages and GitHub Actions dependencies up to date.

### Required GitHub configuration

Before production deployment can succeed, configure the following repository secrets and variables:

- `CLOUDFLARE_API_TOKEN` — Cloudflare API token with permission to deploy to Pages.
- `CLOUDFLARE_ACCOUNT_ID` — Cloudflare account identifier.
- `CLOUDFLARE_PAGES_PROJECT_NAME` — GitHub repository variable containing the Cloudflare Pages project name.

To enable the CodeQL workflow result upload:

- enable GitHub code scanning in the repository settings,
- set the repository variable `ENABLE_CODE_SCANNING=true`.

Recommended repository settings for an open-source default branch:

- require the `CI / Validate` check before merging,
- require at least one approving review,
- enable auto-update or merge queue if your team uses it.

## Notes

- No runtime environment variables are required to run the current application locally.
- Use Node.js 20.19 or newer. The repository also includes [.nvmrc](.nvmrc) for local version alignment.
- If `nvm` is installed, run `nvm use` before local installs, linting, tests, builds, or dev-server startup.

## License / Data Attribution

This project uses Johnson solid geometry from the `polyhedra` npm package. If you publish or redistribute the project, verify the upstream package license and attribution requirements.
