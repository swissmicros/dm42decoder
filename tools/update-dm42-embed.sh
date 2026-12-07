#!/bin/sh
# Copies the DM42n embed (the DM42n simulator's dist/embed/, built there with `npm run web:build`) into dm42-embed/.
#   tools/update-dm42-embed.sh <path to the DM42n simulator repository>
# Copyright (C) 2026 SwissMicros GmbH
# SPDX-License-Identifier: GPL-2.0-only
set -eu
[ $# -eq 1 ] || { echo "usage: $0 <dm42 repository>" >&2; exit 2; }
src="$1/dist/embed"
[ -f "$src/dm42-embed.js" ] || { echo "$src/dm42-embed.js not found: run 'npm run web:build' in $1 first" >&2; exit 1; }
dest="$(cd "$(dirname "$0")/.." && pwd)/dm42-embed"
rm -rf "$dest"
cp -r "$src" "$dest"
grep -o 'commit [0-9a-f]*' "$dest/README.txt" | head -1
