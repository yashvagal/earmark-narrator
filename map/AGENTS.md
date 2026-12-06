# Earmark narrator map

earmark-narrator (public): the GitHub Actions job that narrates Earmark books in the cloud, started by a dispatch from Earmark. The code stays the source of truth; cards cite it.

## Shelf

| Cluster | Covers |
|---|---|
| [deploy](objects/deploy/_index.md) | Build, hosting and scheduled configs: 1 |

## Names that collide

- None noted.

## Before any push

Public repo: its narrate workflow runs on GitHub's free public runners when Earmark dispatches it (GITHUB_DISPATCH_TOKEN in book-audio).

## Route

| If | Go to |
|---|---|
| learning how to read the map | [CONTEXT.md](CONTEXT.md) |
| changing a table or config | its cluster's `_index.md`, then the card |
| changing a schedule or callback | [processes/CONTEXT.md](processes/CONTEXT.md) |
| about to change anything: what moves, and what outside points in | [effects/CONTEXT.md](effects/CONTEXT.md) |
