# Contributing

Thanks for contributing to Johnson Solids.

This project is small enough that focused pull requests are usually the fastest path to a useful review. If you are planning a larger behavior, layout, or data-model change, open an issue first so the direction is clear before implementation.

## Setup

1. If `nvm` is available, run `nvm use`.
2. On Windows, use WSL for `npm install` and all `npm run ...` commands.
3. Install dependencies with `npm install`.
4. Start the app with `npm run dev`.

## Validation

Before opening a pull request, run the normal local validation flow:

```bash
npm run lint
npm test
npm run build
```

If your change is documentation-only, a full build is optional.

## Project Conventions

- Keep changes small, readable, and easy to review.
- Prefer updating existing files and patterns over adding new abstractions or dependencies.
- Preserve the current stack: React function components, TypeScript, Three.js, React Three Fiber, Drei, and Tailwind utilities.
- Update tests and docs when behavior changes.
- Put scratch files under `tmp/` rather than in the project root.

## Data And Geometry Changes

If you change decomposition logic or the primitive-family dataset:

- run `npm run generate:decomposition`,
- review the resulting `src/data/decomposition.json` diff,
- include the regenerated data file if the output changed.

If you change geometry, poster layout, or SVG export behavior, check both the live UI path and the exported SVG path because they intentionally mirror each other.

## Pull Requests

- Describe the user-facing or behavioral change clearly.
- Include screenshots for UI changes when they help reviewers.
- Call out any remaining risks, follow-up work, or deliberate tradeoffs.
