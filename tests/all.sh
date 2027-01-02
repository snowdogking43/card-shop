#!/bin/sh
# Runs every test, six at a time with the slowest first. Needs internet, because the shop is checked against the real Scryfall.
cd "$(dirname "$0")" || exit 1
out=$(mktemp -d)
printf '%s\n' mixed stock app colors lookup money binders find wants design prices art shop trade catalog search packs pics notes sorting pack-tool.py | xargs -P 6 -I{} sh -c 's=$(date +%s); case $1 in *.py) timeout 150 python3 "$1";; *) timeout 150 node "$1.js";; esac >"$2/$1" 2>&1 || echo "FAIL $1 did not finish cleanly" >>"$2/$1"; echo "$1 $(($(date +%s)-s))s" >>"$2/.times"' _ {} "$out"
grep -h FAIL "$out"/*; grep -hE '[0-9]+ passed' "$out"/*
[ "$1" = -v ] && cat "$out"/* "$out/.times"
! grep -q FAIL "$out"/*
