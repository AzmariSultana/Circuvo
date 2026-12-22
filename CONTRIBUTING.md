# Contributing to Circuvo

Thanks for contributing! Keeping history clean and reviews consistent makes the repository easier to maintain and understand.

## Branching Workflow

1. Create a short-lived branch from `main`:
   - `feat/<short-name>` — new features
   - `fix/<short-name>` — bug fixes
   - `chore/<short-name>` — maintenance, dependencies, cleanup
   - `docs/<short-name>` — documentation updates
   - `refactor/<short-name>` — code restructuring without behavior change
2. Keep each branch focused on one logical change.
3. Open a pull request against `main` using the PR template.
4. Wait for CI checks (typecheck, lint, unit tests, migration check) to pass before merging.
5. Delete the branch after it is merged.

## Commit Messages

Use clear, imperative commit messages following [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<optional-scope>): <short summary>
```

Examples:
- `feat(dealer): add inventory filter by material category`
- `fix(server): hide collector contact details when sharing is disabled`
- `chore: remove unused docs and deduplicate .gitignore`
- `docs: rewrite README with web and API setup instructions`

Avoid vague messages like `update`, `fix`, or `push`.

## Before Opening a PR

Run the workspace checks locally:

```bash
npm run typecheck
npm run lint
npm test
```

If you modify Prisma migrations under `server/prisma/migrations/`, prefer additive changes and clearly call out any `DROP TABLE` / `DROP COLUMN` statements for review.
