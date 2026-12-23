#!/bin/sh
# Run by the «Deploy production» workflow over SSH (a forced command for the deploy key in root's
# authorized_keys): the client sends only the image tag to run, e.g. `site-production-v1.0.0`.
# It is checked, written to .env as SITE_TAG, pulled and started. Without a tag (by hand on the
# server), the tag already in .env is pulled and started again: to roll back, edit SITE_TAG there.
set -eu
cd /opt/euro-alliance
tag="${SSH_ORIGINAL_COMMAND:-${1:-}}"
if [ -n "$tag" ]; then
  case "$tag" in
    site-production-v[0-9]*) ;;
    *) echo "refused: '$tag' is not a production tag" >&2; exit 1 ;;
  esac
  if printf '%s' "$tag" | grep -q '[^A-Za-z0-9._-]'; then
    echo "refused: '$tag' has characters a tag can't have" >&2
    exit 1
  fi
  if grep -q '^SITE_TAG=' .env; then
    sed -i "s/^SITE_TAG=.*/SITE_TAG=$tag/" .env
  else
    printf 'SITE_TAG=%s\n' "$tag" >> .env
  fi
fi
docker compose pull --quiet site
# Waits until the site's health check passes (or fails the deploy after its retries).
docker compose up -d --no-build --remove-orphans --wait --wait-timeout 300
docker image prune -f >/dev/null
docker compose ps site
