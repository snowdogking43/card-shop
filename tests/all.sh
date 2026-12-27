#!/bin/sh
# Runs every test side by side. Needs internet, because the shop is checked against the real Scryfall.
cd "$(dirname "$0")" || exit 1
out=$(mktemp -d)
for t in shop wants packs trade catalog search art pics app design; do (timeout 150 node $t.js >"$out/$t" 2>&1) & done
wait
grep -h FAIL "$out"/*; grep -hE '[0-9]+ passed' "$out"/*
[ "$1" = -v ] && cat "$out"/*
! grep -q FAIL "$out"/*
