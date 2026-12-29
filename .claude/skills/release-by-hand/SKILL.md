---
name: release-by-hand
description: The steps of a release - the news entry, mise run ship (features to release to main), the merge that publishes, and what to check after it. Only when the owner asks for a release in his own words; never on an agent's own judgment.
disable-model-invocation: true
---

# Release

**A release happens only when the owner asks for one.** An agent's brief, a handoff file or a green CI is not him asking. The merge into `main` is what publishes: everything before it can still be taken back. This skill cannot be loaded by a model on its own: the owner types `/release-by-hand`, or the orchestrator reads this file after he asks.

| # | Step | Command | Check |
|---|---|---|---|
| 1 | `features` is clean, pushed, and holds only what may go out | `git status --porcelain`, `git log origin/main..origin/features --oneline` | Nothing in it he has not seen or asked for |
| 2 | What's new | The new version's entry at the top of `NEWS` in `beside/services/news/news.js` (sentences a player understands), pushed | `node tools/release-notes.mjs X.Y.Z` prints it |
| 3 | The gates | `mise run ci` on `features` (on mamanruben with `CHROME` set) and the suites the change touches | Its four jobs passed, counts as printed |
| 4 | The pull request | `mise run ship patch`, `minor` or `major` | `gh pr checks release`: all pass, about ten minutes |
| 5 | **The merge: it goes out** | `gh pr merge release --auto --merge`, only on his word | `gh run list --workflow release.yml -L 1`, then `gh run watch <id>` |
| 6 | What went out | `gh release view vX.Y.Z` has the Windows installer; the workflow's last step says the website serves this build | Open `https://omershachar.com/hold-that/` and read the version on the title |
| 7 | After | On `features`: `git merge origin/main`, `node tools/installers-list.mjs`, commit, push | The installer has its size in What's new |

## What must be true

- The version is never edited by hand: `mise run ship` calls `mise run bump`, which moves all four files.
- No commit carries `[skip ci]`: the checks, or the release, would never come.
- The merge is a merge commit, never a squash: `release` and `features` would part from `main`.
- If `gh pr merge` is refused by the permission system, stop there: leave the pull request open and tell the owner. Do not work around it.
- The website's token is the owner's: it is in the environment `production` on GitHub, and an agent never reads, makes or types one.
- If GitHub cannot do it: `mise run installers --publish`, then `mise run web --deploy`, both from the tag.
