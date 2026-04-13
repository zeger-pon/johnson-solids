# Johnson Solids

Interactive poster-style explorer for all 92 Johnson solids, built with React, TypeScript, Three.js, and Vite.

Johnson Solids renders every Johnson solid in a single poster-style scene, colors faces by inferred primitive families, shows an unfolded 2D net for each solid, and can export the full layout as print-ready SVG.

Production: [https://johnson-solids.pages.dev/](https://johnson-solids.pages.dev/)

## Highlights

- Browse all 92 Johnson solids in a single overview.
- Hover a solid to see its ID, name, and topological counts: vertices, edges, faces, and Euler characteristic.
- Drag individual solids to inspect them without moving the whole scene.
- Pan the poster from empty space and zoom with the mouse wheel.
- Toggle auto-rotation, background mode, palette intensity, component variants, and face opacity.
- Choose a poster layout ratio separately from export so the live poster and the SVG use the same arrangement.
- View an unfolded net for every solid.
- Export the current poster layout as SVG from grouped output sizes: current poster bounds plus the paper sizes that match the selected layout ratio.

## Quick Start

If `nvm` is available, align your shell to the version pinned in [.nvmrc](.nvmrc) first.

```bash
nvm use
npm install
npm run dev
```

The app starts on [http://localhost:3000](http://localhost:3000).

On Windows, use WSL for `npm install` and all `npm run ...` commands so native Vite and Rolldown dependencies stay on the same platform.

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

`src/utils/orientation.ts` computes a stable "best" viewing orientation for each solid. It scores many candidate directions based on visible faces, separation, entropy, visibility, and depth spread, then refines the best candidates.

### 5. SVG export

`src/utils/svgExport.ts` recreates the poster as a standalone SVG, including:

- title cards,
- 3D solid renderings,
- unfolded nets.

The selected layout preset controls the poster arrangement. Export width and height only size the outer SVG output; they do not trigger a separate reflow of the poster.

## Development

### Prerequisites

- Node.js 20.19 or newer
- npm 10 or newer
- WSL recommended on Windows

### Windows / WSL note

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
| `npm run generate:decomposition` | Regenerates the decomposition dataset used for primitive-family coloring. |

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
├─ scripts/                    # Dataset generation helpers
├─ index.html
├─ package.json
├─ tsconfig.json
└─ vite.config.ts
```

## Data Scripts

The `scripts/` folder is intentionally limited to the dataset regeneration path that is still useful to keep in the repository.

- `generate_decomposition.js` rebuilds `src/data/decomposition.json` from the upstream Johnson solid data plus the manual family corrections encoded in the script.

Run it with:

```bash
npm run generate:decomposition
```

Older ad hoc verification scripts were removed because they were scratch debugging helpers rather than maintained project tooling.

## CI/CD

The repository includes GitHub Actions workflows for validation, deployment, and security scanning:

- [.github/workflows/ci.yml](.github/workflows/ci.yml) runs install, lint, test coverage, and production build on pull requests and pushes to `main`.
- [.github/workflows/deploy.yml](.github/workflows/deploy.yml) deploys the built `dist` output to Cloudflare Pages after successful CI on `main`.
- [.github/workflows/codeql.yml](.github/workflows/codeql.yml) runs CodeQL analysis on pull requests, pushes to `main`, and on a weekly schedule.
- [.github/dependabot.yml](.github/dependabot.yml) keeps npm packages and GitHub Actions dependencies up to date.

### Required GitHub configuration

Before production deployment can succeed, configure the following repository secrets and variables:

- `CLOUDFLARE_API_TOKEN` - Cloudflare API token with permission to deploy to Pages.
- `CLOUDFLARE_ACCOUNT_ID` - Cloudflare account identifier.
- `CLOUDFLARE_PAGES_PROJECT_NAME` - GitHub repository variable containing the Cloudflare Pages project name.

The CodeQL workflow is enabled by default. If results do not upload in your repository, confirm that GitHub code scanning is available for that repository and that Actions has permission to publish security events.

Recommended repository settings for an open-source default branch:

- require the `CI / Validate` check before merging,
- require at least one approving review,
- enable auto-update or merge queue if your team uses it.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, validation, and project conventions.

## Notes

- No runtime environment variables are required to run the current application locally.
- Use Node.js 20.19 or newer. The repository also includes [.nvmrc](.nvmrc) for local version alignment.
- If `nvm` is installed, run `nvm use` before local installs, linting, tests, builds, or dev-server startup.

## License

The code in this repository is available under the MIT License. See [LICENSE](LICENSE).

### Data attribution

This project uses Johnson solid geometry from the `polyhedra` npm package. If you publish or redistribute the project, verify the upstream package license and attribution requirements.
