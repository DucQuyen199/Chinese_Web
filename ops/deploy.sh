#!/usr/bin/env bash
# Runs on the production server (sent over SSH by .github/workflows/ci-cd.yml).
# Usage: deploy.sh <checkout path> <commit sha> [docker compose arguments]
#
# Fast-forwards the server checkout to the pushed commit, rebuilds the changed
# containers and waits for the proxy health check. It refuses to deploy over
# uncommitted edits on the server, so nothing done there by hand is lost.
set -euo pipefail

path="${1:?checkout path required}"
sha="${2:?commit sha required}"
compose_args="${3:-}"
if [ -z "$compose_args" ]; then
  compose_args="-f docker-compose.yml -f docker-compose.production.yml -f compose.learn.yml --profile public"
fi

cd "$path"
echo "==> Deploying $sha in $path"

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "!! The server checkout has uncommitted changes; commit or stash them first:" >&2
  git status --short --untracked-files=no >&2
  exit 1
fi

git fetch --quiet origin main
git checkout --quiet main
if ! git merge-base --is-ancestor HEAD "$sha"; then
  echo "!! The server's main has commits that are not on origin/main; resolve that by hand." >&2
  exit 1
fi
git merge --quiet --ff-only "$sha"
echo "==> Now at $(git log -1 --format='%h %s')"

# shellcheck disable=SC2086
docker compose $compose_args up -d --build --remove-orphans

echo "==> Waiting for the site to report healthy"
for _ in $(seq 1 60); do
  if curl -fsS --max-time 5 http://127.0.0.1/health 2>/dev/null | grep -q healthy; then
    echo "==> Healthy"
    docker image prune -f >/dev/null || true
    exit 0
  fi
  sleep 5
done

echo "!! The site did not become healthy within 5 minutes" >&2
# shellcheck disable=SC2086
docker compose $compose_args ps >&2 || true
# shellcheck disable=SC2086
docker compose $compose_args logs --tail 80 api web proxy >&2 || true
exit 1
