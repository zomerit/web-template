#!/usr/bin/env bash
# bootstrap.sh — install this template into a workspace folder.
# Usage: ./bootstrap.sh <target-dir>
# Example: ./bootstrap.sh ~/my-project/web
set -euo pipefail

TARGET="${1:?Usage: $0 <target-dir>}"
TMPL="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VERSION="$(git -C "$TMPL" describe --tags --exact-match 2>/dev/null || git -C "$TMPL" describe --tags --abbrev=0 2>/dev/null || git -C "$TMPL" rev-parse --short HEAD)"

mkdir -p "$TARGET"

git -C "$TMPL" ls-files | while IFS= read -r f; do
  case "$f" in
    bootstrap.sh|.templateignore|.base-version|README.md|.gitignore) continue ;;
  esac
  mkdir -p "$TARGET/$(dirname "$f")"
  cp "$TMPL/$f" "$TARGET/$f"
done

# Create .env.development.local from the example if it doesn't already exist
if [[ ! -f "$TARGET/.env.development.local" && -f "$TMPL/.env.development.local.example" ]]; then
  cp "$TMPL/.env.development.local.example" "$TARGET/.env.development.local"
fi

# Rewrite the package name from the target folder name, so a second web app bootstrapped into
# the same npm workspace (e.g. web-admin/) doesn't collide with @template/web (sapilon RFC 0058).
if [[ -f "$TARGET/package.json" ]]; then
  APP_ID="$(basename "$TARGET")"
  sed -i.bak -E "s#\"name\": \"@template/web\"#\"name\": \"@template/${APP_ID}\"#" "$TARGET/package.json"
  rm -f "$TARGET/package.json.bak"
fi

# Record version so upgrade.sh can diff from this point
echo "$VERSION" > "$TARGET/.base-version"

echo "Bootstrapped web/ (base: $VERSION)"
