#!/usr/bin/env bash
# Build NEON RASH and publish the static site to the `gh-pages` branch
# (GitHub Pages). Safe to re-run: it force-pushes a freshly built site.
set -euo pipefail
cd "$(dirname "$0")"

npm run build

REMOTE=$(git remote get-url origin)
OWNER_REPO=$(echo "$REMOTE" | sed -E 's#.*github.com[:/]([^/]+/[^/]+)\.git#\1#')
PAGES_URL="https://${OWNER_REPO%/*}.github.io/${OWNER_REPO#*/}/"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# Assemble the built site into a fresh gh-pages branch.
cp -R dist/. "$TMP"/
git -C "$TMP" init -q
git -C "$TMP" checkout -q -b gh-pages
git -C "$TMP" add -A
git -C "$TMP" -c user.name='deploy-bot' -c user.email='deploy@users.noreply.github.com' \
  commit -q -m "deploy: $(git rev-parse --short HEAD)" || true
git -C "$TMP" push -f "$REMOTE" gh-pages

echo ""
echo "✅ 已部署: $PAGES_URL"
