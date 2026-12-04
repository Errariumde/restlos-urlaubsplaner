<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

@AGENTS.md

## Claude Code specifics

- Node.js, Typst and the language servers come from the Nix dev shell. If one of them is missing on `PATH`, Claude Code was started outside the shell: stop and ask the user to restart it inside `nix develop`.
- For Svelte components, use the Svelte MCP server (`.mcp.json`) to look up current Svelte 5 docs and run its autofixer on new or changed components.
- Use the language server diagnostics (TypeScript, Svelte, Typst, Nix) after edits; fix reported errors before moving on.
- Run `nix` commands on their own, not inside compound commands (`&&`, `;`, pipes): only a command that is entirely `nix …` runs outside the sandbox, and inside it the Nix daemon socket is blocked.
- Subagents work where the main session puts them: on its branch in this checkout, or in a worktree it created for them. Each dispatch prompt names the branch and the directory and repeats the rules under "Git" and "npm usage" in `AGENTS.md`. Subagents don't switch branches or create worktrees. Skills that set up a worktree by default follow the "Git" rule instead.
- Commit with plain `git commit` in a Bash call of its own, after `git add` in another: `.claude/settings.json` turns signing off for every command through `env`.
- Work packages (`docs/dev/en/howto/work-packages.md`) use the skills of the superpowers plugin (`superpowers@claude-plugins-official`): `superpowers:brainstorming` for the design, `superpowers:writing-plans` for each plan, `superpowers:subagent-driven-development` to build it and `superpowers:requesting-code-review` for the final reviews. The skills write their documents under `docs/superpowers/`; commit them on the work package or plan branch.
- Where one of these skills waits for the user, the how-to takes the user's place: answer the design questions from the sources `AGENTS.md` names, have a reviewer subagent check the written design, always build with subagents, and merge as the how-to says instead of offering options at the end of a branch.
- Subagent models: implementers run on Opus 5.5 at medium effort (`model: "opus"`, `effort: "medium"`). Mechanical tasks, such as moving text unchanged or repetitive tests, run on Sonnet 5.5, and read-only searches on Haiku 5.5. Reviewers run on Opus 5.5 at medium effort.
- The plans' checkboxes and the branches record the progress. A new session reads them and the newest design before it continues.
