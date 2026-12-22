---
name: dependency-maintenance
description: >-
  Use this skill when updating npm/pnpm dependencies, syncing lockfiles, or
  fixing transitive security vulnerabilities (CVEs / FOSSA / Snyk alerts) in
  zjhcx/blog.
---

# Dependency & Security Maintenance (`zjhcx/blog`)

## Rules & Constraints
1. **Dual Lockfiles & Synced Overrides**: Always keep `overrides` in `package.json` and `pnpm-workspace.yaml` in sync, and update both `pnpm-lock.yaml` and `package-lock.json`.
2. **npm 12 Lockfile Sync**: Run `npm install --package-lock-only --ignore-scripts --allow-remote=all` before `pnpm up` / `pnpm install` (npm 12 blocks `@tailwindcss/oxide-wasm32-wasi` bundled tarballs without `--allow-remote=all`).
3. **Root `$pkg` Reference for Local/Peer Overrides**: When overriding a package that is also a `peerOptional` dependency (e.g., `picomatch`, `katex`), declare it in root `dependencies` and reference `"$pkg"` in `package.json` `overrides` (plus `peerDependencyRules.allowAny` in `pnpm-workspace.yaml`).
4. **TypeScript Compatibility**: Keep `typescript` on `^6.0.x` while `@astrojs/check` and `@astrojs/svelte` require `^5.x || ^6.x` JS language-service exports.
5. **Protected Directories**:
   - Do **not** overwrite custom self-hosted bundles in `public/vendor/` (custom Waline/Cap/KaTeX assets) during npm upgrades.
   - Note `/vendor` is gitignored; place backported upstream CVE patches for unreleased npm fixes under `third_party/<pkg>` (preserving `LICENSE`, excluding `third_party/**` in `.fossa.yml` and `biome.json`).

## Verification Steps
1. `pnpm install --frozen-lockfile`
2. `pnpm audit && npm audit`
3. `node --test tests/dependency-security.test.mjs`
4. `pnpm check && pnpm build`
