# CLAUDE.md — AI Assistant Guide for pollen-diary

## Project Overview

**pollen-diary** is a personal pollen diary application. The project is in its early stages — currently only a README exists. This file establishes conventions and guidance for AI assistants contributing to its development.

## Repository State

- **Current state:** Initial scaffolding only (README + git setup)
- **Default branch:** `master`
- **Owner:** PeterTruksa

## Development Workflow

### Branching

- All AI-assisted work happens on branches prefixed with `claude/`
- Branch names follow the pattern: `claude/<task-slug>-<session-id>`
- Never push directly to `master` without explicit user approval

### Git Conventions

```bash
# Push to the current working branch
git push -u origin <branch-name>

# If push fails due to network error, retry with exponential backoff:
# wait 2s → retry, wait 4s → retry, wait 8s → retry, wait 16s → retry
```

### Commit Messages

- Use imperative mood: "Add feature" not "Added feature"
- Keep the subject line under 72 characters
- Describe *why*, not just *what*, when non-obvious

## Tech Stack

No stack has been chosen yet. When one is selected, update this section with:
- Language and runtime
- Framework
- Database
- Package manager and dependency file
- Test runner
- Linter / formatter

## Project Structure (Planned)

To be defined as the project grows. Common patterns to consider:

```
pollen-diary/
├── src/           # Application source code
├── tests/         # Test files
├── docs/          # Additional documentation
├── .env.example   # Template for required environment variables
└── README.md
```

## Key Conventions for AI Assistants

1. **Read before editing** — Always read a file before modifying it.
2. **Minimal changes** — Only change what is necessary. Don't refactor unrelated code.
3. **No speculative features** — Don't add features not explicitly requested.
4. **No unnecessary files** — Avoid creating files that aren't needed for the task.
5. **Security** — Never introduce SQL injection, XSS, command injection, or other OWASP vulnerabilities. Never commit secrets or credentials.
6. **Tests** — When tests exist, run them before and after changes and ensure they pass.
7. **Environment variables** — Use `.env` files (never commit them); provide an `.env.example` instead.

## Running the Project

_To be documented once the tech stack and setup are established._

## Testing

_To be documented once a test framework is chosen._

## Linting & Formatting

_To be documented once linting/formatting tools are configured._

## Environment Setup

_To be documented once environment variables are defined. Create a `.env.example` with all required keys (no values) when establishing the project._
