#!/usr/bin/env bash
# Runs ON THE SERVER (CI uploads it with docker-compose.prod.yml to /opt/spool-site).
# Usage: SITE_IMAGE=ghcr.io/jkhandeveloper/spool-web:<sha> ./deploy.sh
# Migrations run when the container starts. Rolls back if the new image isn't healthy.
set -euo pipefail
cd "$(dirname "$0")"

: "${SITE_IMAGE:?SITE_IMAGE is required}"
COMPOSE=(docker compose -f docker-compose.prod.yml)

previous=""
[[ -f .current-image ]] && previous="$(cat .current-image)"

# Images built on the server (manual deploys) are used as-is; registry images are pulled.
if docker image inspect "$SITE_IMAGE" >/dev/null 2>&1 && [[ "$SITE_IMAGE" != ghcr.io/* ]]; then
  echo "Using local image $SITE_IMAGE"
else
  echo "Pulling $SITE_IMAGE"
  docker pull -q "$SITE_IMAGE"
fi

up() { SITE_IMAGE="$1" "${COMPOSE[@]}" up -d --remove-orphans; }

healthy() {
  for _ in $(seq 1 30); do
    status="$(docker inspect -f '{{.State.Health.Status}}' spool_site 2>/dev/null || echo missing)"
    [[ "$status" == healthy ]] && return 0
    sleep 3
  done
  return 1
}

up "$SITE_IMAGE"
if healthy; then
  echo "$SITE_IMAGE" > .current-image
  echo "Deployed $SITE_IMAGE"
  docker image prune -af --filter "label=org.opencontainers.image.source=https://github.com/jkhandeveloper/spool-web" --filter "until=168h" >/dev/null || true
  exit 0
fi

echo "New image did not become healthy. Last logs:" >&2
docker logs --tail 50 spool_site >&2 || true
if [[ -n "$previous" ]]; then
  echo "Rolling back to $previous" >&2
  up "$previous"
fi
exit 1
