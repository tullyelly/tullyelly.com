#!/bin/bash
# Owner-operated host preparation. Never run checkout files directly as root.
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")"
loader=$(cat prepare-recipients.py)
[[ $(printf '%s' "$loader" | sha256sum | cut -d' ' -f1) == 0fc5fb5af688f5bb4be720a602a12d8783180508dd23b362b19e00b46653a625 ]] || exit 65
/usr/bin/python3 -I -B -c "$loader" --check
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ $# == 1 && $1 == --prepare && $(id -un) == giannis && -t 0 ]] || exit 64
cd /
exec /usr/bin/sudo /usr/bin/python3 -I -B -c "$loader" --prepare
