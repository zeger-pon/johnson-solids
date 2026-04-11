# Repository instructions for GitHub Copilot

## Purpose
- This repository is an open-source React + TypeScript + Vite application that visualizes all 92 Johnson solids in a poster-style layout.
- The main user-facing behavior lives in src/App.tsx.
- Geometry/data preparation is in src/lib/polyhedra.ts.
- 2D net unfolding is in src/lib/netGenerator.ts.
- Color generation is in src/utils/colorUtils.ts.
- Stable view/orientation logic is in src/utils/orientation.ts.
- SVG export is in src/utils/svgExport.ts.
- Decomposition metadata is stored in src/data/decomposition.json.

## Working style
- Keep changes small, readable, and easy to review.
- Prefer updating existing files and patterns over introducing new abstractions.
- Preserve the current stack: React function components, TypeScript, Three.js, React Three Fiber, Drei, and Tailwind utility classes.
- Because this is open source, optimize for clarity and maintainability over cleverness.
- Avoid adding dependencies unless they are clearly justified.
- Do not add secrets, private service assumptions, or organization-specific workflow steps.
- If a request is ambiguous and affects architecture, behavior, or data shape, ask a short clarifying question before making the change.

## Repository facts
- package.json scripts are the source of truth for local validation.
- .nvmrc pins the expected Node.js version for local development.
- npm run lint runs both TypeScript type-checking and ESLint.
- npm test runs the Vitest suite.
- npm run build runs the Vite production build.
- npm run dev starts the app on port 3000 and binds to 0.0.0.0.
- npm run clean uses rm -rf dist, which is shell-specific and works best in WSL or Git Bash on Windows.
- On Windows, use WSL as the default environment for npm install and all npm run commands in this repository.
- When nvm is available, run nvm use before npm install or npm run commands so the shell matches .nvmrc.
- Do not mix Windows-installed node_modules with WSL execution, or the reverse, because native Vite and Rolldown dependencies can break when install and run happen on different platforms.
- GitHub Actions workflows live under .github/workflows.
- Put temporary or scratch files under tmp/ in the project root rather than using OS-level temp directories.

## Verified validation flow
- If nvm is available, run nvm use first.
- Always run npm install before trying to build or validate if dependencies may be missing.
- On Windows, run npm install from WSL as well so dependency installation and execution stay on the same platform.
- Preferred validation order for code changes:
  1. npm run lint
  2. npm test
  3. npm run build
- In this repository, lint, test, and build are the preferred local validation steps.
- If you make documentation-only changes, full build validation is optional.

## Editing guidance
- Most feature work will touch src/App.tsx plus one or more helpers under src/lib or src/utils.
- Keep math/geometry logic separate from UI code when possible.
- When changing color behavior, update src/utils/colorUtils.ts first and keep App.tsx focused on wiring and presentation.
- When changing geometry or net layout behavior, inspect both the live UI path and the SVG export path because they intentionally mirror each other.
- If you change SolidData shape or decomposition data, update all consumers in src/App.tsx, src/lib/polyhedra.ts, and src/utils/svgExport.ts.
- The scripts/ directory contains one-off data generation and verification utilities; they are not part of the normal runtime path.

## UX expectations
- Preserve the existing interactive poster experience: hover details, click-to-focus, per-solid drag rotation, palette controls, background toggle, opacity control, and SVG export.
- Keep visual output polished and consistent with the current minimalist poster aesthetic.
- Avoid breaking the exported SVG layout when changing the on-screen layout.

## When unsure
- Trust these instructions first.
- Search the codebase only when the instructions are incomplete or the code has clearly diverged from them.
