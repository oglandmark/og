---
name: Temporary Python package installs
description: Side effects from adding Python tooling to this pnpm-only monorepo.
---

Avoid installing a temporary Python package into the workspace root just to process an uploaded file. The Replit Python package flow can initialize a root uv project when none exists, create Python project files, and expand `.replit` Nix packages.

**Why:** A one-off PDF-processing package changed root project configuration in this pnpm workspace.

**How to apply:** Prefer already available document tools when they meet the task. If Python tooling is necessary, record the existing repository state first, then remove only generated setup files and restore `.replit` through its validated configuration flow.
