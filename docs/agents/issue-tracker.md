# Issue tracker: GitHub

Issues and PRDs for this repo live as GitHub issues. Use the `gh` CLI for all operations.

## Conventions

- Confirm repo before any mutation: `gh repo view --json nameWithOwner --jq .nameWithOwner` must return `TechOrigemAds/Origem-Ads-Original`.
- Create an issue: `gh issue create --repo TechOrigemAds/Origem-Ads-Original --title "..." --body "..."`
- Read an issue: `gh issue view <number> --comments`
- List issues: `gh issue list --state open`
- Comment on an issue: `gh issue comment <number> --repo TechOrigemAds/Origem-Ads-Original --body "..."`
- Apply or remove labels: `gh issue edit <number> --repo TechOrigemAds/Origem-Ads-Original --add-label "..."` / `--remove-label "..."`
- Close an issue: `gh issue close <number> --repo TechOrigemAds/Origem-Ads-Original --comment "..."`

Default repository: `TechOrigemAds/Origem-Ads-Original` (inferred from local git remote).

## Skill handoff semantics

- When a skill says "publish to the issue tracker", create a GitHub issue.
- When a skill says "fetch the relevant ticket", run `gh issue view <number> --comments`.
