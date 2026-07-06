# Poseidon Documentation Website

This repository contains a markdown-first documentation website for the PRONTOLab Poseidon project, built with Astro Starlight.

## Local development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## GitHub Pages

The Astro config reads `BASE_PATH` for repository-subpath deployments:

```bash
BASE_PATH=/your-repo-name/ npm run build
```

Use `BASE_PATH=/` for user or organization pages.

## Content

Documentation pages live in `src/content/docs/`:

- `docs.md`
- `tutorial.md`
- `install.md`
- `papers-talks.md`
- `raptor.md`

The home page is `src/pages/index.astro`, with supporting styles in `src/styles/`.
