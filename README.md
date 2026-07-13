# ProntoLab-Poseidon-Webpage

Professional documentation website for the PRONTOLab Poseidon project, built with Astro and Starlight.

Poseidon is a compiler-augmented research system for automated rewriting and optimization of numerical floating-point code. This repository contains the public-facing webpage and documentation experience for Poseidon, including installation notes, tutorial workflows, reference documentation, and artifact reproduction guidance.

## Overview

This site presents Poseidon as a polished, navigable documentation portal for researchers, artifact evaluators, and developers who want to understand or reproduce the project. The homepage introduces the system and its optimization pipeline, the Poseidon Explorer provides an interactive LLVM IR workspace, and the documentation pages provide practical workflows for Docker-based reproduction, source builds, benchmark runs, and compiler flag usage.

## Contents

- Homepage introducing Poseidon and PRONTOLab.
- Poseidon Explorer page for C++ kernels, LLVM IR tabs, compiler controls, and the Poseidon pipeline timeline.
- Documentation reference for Poseidon concepts, architecture, and compiler flags.
- Installation guide covering Docker usage and source builds.
- Tutorial workflows for artifact reproduction targets.
- Pages for papers, talks, and RAPTOR-related material.
- Custom Starlight header, footer, styling, and light-theme behavior.

## Technology Stack

- [Astro](https://astro.build/) for the static site framework.
- [Astro Starlight](https://starlight.astro.build/) for documentation navigation and content structure.
- [@astrojs/node](https://docs.astro.build/en/guides/on-demand-rendering/) for the Poseidon compile endpoint and server-backed explorer route.
- Markdown and MDX-style content collections for documentation pages.
- Custom CSS for the homepage and documentation theme overrides.

## Repository Structure

```text
.
|-- astro.config.mjs
|-- package.json
|-- package-lock.json
|-- public/
|   `-- favicon.svg
|-- src/
|   |-- components/
|   |   |-- LightThemeProvider.astro
|   |   |-- Pipeline.astro
|   |   |-- StarlightFooter.astro
|   |   `-- StarlightHeader.astro
|   |-- content/
|   |   `-- docs/
|   |       |-- docs.md
|   |       |-- install.md
|   |       |-- papers-talks.md
|   |       |-- raptor.md
|   |       `-- tutorial.md
|   |-- content.config.ts
|   |-- pages/
|   |   `-- index.astro
|   `-- styles/
|       |-- custom.css
|       `-- home.css
`-- README.md
```

## Getting Started

Install dependencies:

```bash
npm install
```

Start the local development server:

```bash
npm run dev
```

Astro will print the local URL, typically `http://localhost:4321/`.

## Build

Create a production build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

The generated static site is written to `dist/`. That directory is intentionally ignored by Git because it is reproducible build output.

## Deployment

The Astro configuration still supports repository subpath hosting through the `BASE_PATH` environment variable, but the Poseidon Explorer compile endpoint now requires a Node-backed runtime instead of a purely static GitHub Pages deployment.

For local or server deployment, build with:

```bash
BASE_PATH=/ProntoLab-Poseidon-Webpage/ npm run build
```

For a user or organization root site, use:

```bash
BASE_PATH=/ npm run build
```

The current `astro.config.mjs` sets the site origin to:

```text
https://prontolab.github.io
```

## Documentation Pages

The main documentation content lives in `src/content/docs/`:

- `docs.md`: Poseidon system overview, architecture, concepts, and compiler flags.
- `install.md`: Docker and source-build instructions.
- `tutorial.md`: Reproduction workflows for Quaternion Differentiator, FPBench, LULESH, and eigensolver targets.
- `papers-talks.md`: Research publication and presentation material.
- `raptor.md`: RAPTOR-related documentation.

The homepage lives in `src/pages/index.astro`, with homepage-specific styles in `src/styles/home.css`.

## Git Ignore Policy

The repository intentionally ignores generated or machine-local directories:

- `node_modules/`: dependency install output, restored with `npm install`.
- `dist/`: production build output, regenerated with `npm run build`.
- `.astro/`: Astro's local cache and generated metadata.

Source files, configuration, documentation content, and lockfiles are tracked.

## Relationship to Poseidon

This repository is the website and documentation layer for Poseidon. The main Poseidon research codebase is referenced from the site navigation and documentation. The webpage is designed to help readers understand the system, install it, reproduce artifact results, and locate relevant research materials.

## License

Add the appropriate license for this website repository before public release if one has not already been selected by PRONTOLab.
