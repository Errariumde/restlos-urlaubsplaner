<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Dependencies

The approved packages and the measures against supply chain attacks. Exact versions, `npm ci`, the `.npmrc` settings `ignore-scripts` and `min-release-age`, the `@playwright/test` version, the ban on `npx` and the Content Security Policy's `connect-src` are stated in the [hard rules](../../../../AGENTS.md#hard-rules). The reasons are in [dependencies and supply chain](../explanation/supply-chain.md).

## Approved packages

| Package | Purpose | In the HTML | Installed |
| --- | --- | --- | --- |
| svelte 5 | UI | runtime part | yes |
| vite, @sveltejs/vite-plugin-svelte | build, dev server | no | yes |
| vite-plugin-singlefile | everything into one HTML | no | yes |
| typescript | types | no | yes |
| vitest | tests | no | yes |
| fast-check | property-based testing | no | yes |
| eslint, eslint-plugin-svelte, svelte-check | lint, type checking | no | yes |
| typescript-eslint | ESLint parser and rules for TypeScript | no | yes |
| @eslint/js | ESLint's recommended rule set | no | yes |
| ical.js | read iCal, verify the iCal export | yes | yes |
| intl-messageformat (FormatJS) | ICU messages | yes | yes |
| markdown-it 15.0.3, approved 2026-11-14 | parses the help Markdown | no | with the help |
| mdBook 0.5.2, approved 2026-11-14 | builds the documentation website; a tool from the Nix dev shell, not an npm package | no | with the documentation website |
| date-holidays | reference model in tests | no | yes |
| @playwright/test | end-to-end tests; browsers from the Nix dev shell | no | yes |
| axe-core, approved 2026-11-04 | accessibility checks in the end-to-end tests | no | yes |
| typst.ts + WASM | PDF export (Pro), loaded on the first export | yes (Pro) | with the PDF export |

## Typst packages

| Package | Purpose | Where |
| --- | --- | --- |
| `@preview/based` 0.2.0, MIT, by Eric Biedert | decodes the Base64 of an image in the single `.typ` file of the [Typst export](typst-export.md#the-single-file) | the import line of an exported file with images, which Typst fetches when it compiles that file; vendored unchanged in `tests/fixtures/typst/packages/preview/based/0.2.0/` for the [compile check](typst-export.md#the-compile-check) |

- **No other package:** the library, the built-in templates and an exported file without images import no Typst package.
- **The vendored copy:** as Typst 0.14.2 fetched it from `packages.typst.org`. Its files and their SHA-256 sums:

| File | SHA-256 |
| --- | --- |
| `LICENSE` | `62769e505f83a72e73b355b269288c4590c28cec03e1d60cd71a03d4dd4e20cd` |
| `README.md` | `1230dd73aba60e0ba441186aa663904df12581c66092594fbedcb8995ef34d92` |
| `typst.toml` | `1f7e44832b5e511303bf63d5e812c462a107d3550db525f03df3090b3cc86e48` |
| `src/base16.typ` | `7194761b8dba356ceaa9c1f0c07c89047f7036a5b24097562f5a96e986c73959` |
| `src/base32.typ` | `de445073fb2c92c3c742ff407deb45b6308c97e12fc198f707bf2e5daaacda0a` |
| `src/base64.typ` | `d9a0e3e2152bb498f9a9daaeba4dced2e978f98d1b5579faa3bfddb0097cd342` |
| `src/based.wasm` | `7300a6d80f7810010fb9f0b587e8836522cd4baf8ce1bc01c029e013a2bca32a` |
| `src/lib.typ` | `2251f87fd36052e483f83db6054f101afe95c6a522239d56d8c9bec70ec736e9` |

## Measures against supply chain attacks

- **Lockfile:** `package-lock.json` must be checked in.
- **Native binaries:** Vite bundles with rolldown and lightningcss. Their native binaries come as platform-specific packages from the lockfile. esbuild is not installed. The only package in the lockfile with an install script is `fsevents`, an optional macOS package of Vite and Playwright.
- **Dependabot** ([`.github/dependabot.yml`](../../../../.github/dependabot.yml)):
  - It covers npm, GitHub Actions and Nix (`flake.lock`), each monthly with a `cooldown` of 14 days.
  - npm updates come as one group, `npm-all`; GitHub Actions updates as one group, `actions`.
  - It ignores `@playwright/test` and major updates of `typescript`, the latter for issue 0042 (TypeScript 7 waits for typescript-eslint and svelte-check).
  - Its pull requests must not be merged automatically.
  - A pull request for `flake.lock` must be checked with the [dependency update how-to](../howto/dependency-update.md).
- **Update cadence:** routine updates come through the monthly Dependabot pull requests. An update made by hand follows the [dependency update how-to](../howto/dependency-update.md). An update for a security advisory may bypass the 14-day delay only after the maintainer's explicit approval.
- **Alerts:** Dependabot alerts, malware alerts and security updates are [GitHub settings](github-settings.md#settings).
- **Dependency Review:** [`.github/workflows/dependency-review.yml`](../../../../.github/workflows/dependency-review.yml) runs GitHub's dependency review on every pull request that changes `package-lock.json`.
- **Isolated build:** `npm ci` and builds must run in a separate user account or container without access to SSH keys, the password manager or tokens.
- **Network lock:** the delivered HTML carries the [Content Security Policy](security.md#content-security-policy).
