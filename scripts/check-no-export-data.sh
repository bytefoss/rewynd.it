#!/usr/bin/env bash
# Fails if anything that looks like an Instagram export is tracked or staged.
# Used by the pre-commit hook (.githooks/pre-commit) and by CI.
#   scripts/check-no-export-data.sh          check every tracked file
#   scripts/check-no-export-data.sh --staged check only what is about to be committed
set -euo pipefail
if [ "${1:-}" = "--staged" ]; then
  files=$(git diff --cached --name-only --diff-filter=ACMR)
else
  files=$(git ls-files)
fi
bad=0
while IFS= read -r f; do
  [ -z "$f" ] && continue
  case "$f" in
    *.zip|*.ZIP|instagram-*/*|*/your_instagram_activity/*|your_instagram_activity/*|*/followers_and_following/*|followers_and_following/*|*/messages/inbox/*|messages/inbox/*|*/personal_information/*|personal_information/*|*/media/stories/*|*/media/posts/*)
      echo "✗ export data must never be committed: $f"; bad=1; continue ;;
  esac
  case "$f" in
    *.jpg|*.jpeg|*.heic|*.mp4|*.webp|*.m4a|*.wav)
      echo "✗ media file (could be from your export): $f"; bad=1; continue ;;
  esac
  if [ -f "$f" ] && [ "$f" != "package-lock.json" ]; then
    size=$(wc -c < "$f")
    if [ "$size" -gt 1048576 ]; then echo "✗ file over 1 MB (export data?): $f"; bad=1; continue; fi
    # Raw export JSON has these keys; only parser code and tests may mention them.
    case "$f" in src/*|e2e/*|scripts/*|README.md) ;; *)
      if grep -qE '"(string_list_data|sender_name|label_values|timestamp_ms)"' "$f" 2>/dev/null; then
        echo "✗ looks like raw export JSON: $f"; bad=1
      fi ;;
    esac
  fi
done <<< "$files"
if [ "$bad" -ne 0 ]; then
  echo "Commit blocked: remove these files (git rm --cached <file>) — personal data stays on your device."
  exit 1
fi
echo "✓ no export data tracked"
