#!/usr/bin/env bash
# Runs every *.test.sh under the current folder with the bash running this script.
# A test passes when it exits 0. Written for bash 3.2 and BSD or busybox tools.
set -u

echo "test-bash: bash ${BASH_VERSION}"

found=0
passed=0
failed=0

while IFS= read -r file; do
  found=$((found + 1))
  if output=$("$BASH" "$file" 2>&1); then
    passed=$((passed + 1))
    echo "ok ${file}"
  else
    failed=$((failed + 1))
    echo "FAIL ${file}"
    printf '%s\n' "$output" | sed 's/^/    /'
  fi
done < <(find . -name '*.test.sh' ! -path '*/node_modules/*' ! -path './.git/*' | sort)

if [ "$found" -eq 0 ]; then
  echo "test-bash: no shell tests"
  exit 0
fi

echo "test-bash: ${passed} passed, ${failed} failed"
[ "$failed" -eq 0 ]
