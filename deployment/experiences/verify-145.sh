#!/bin/bash
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")/../.."
loader=$(cat deployment/experiences/verify-closed.py)
[[ $(printf '%s' "$loader" | sha256sum | cut -d' ' -f1) == 9902cbf50d5d0e31a684c898511b0443cd5e1522baab25f198076cd382a2d08b ]] || exit 65
proof="$PWD/.cache/verify-access-145.cjs"
cd /
/usr/bin/python3 -I -B -c "$loader" --check 145 < "$proof"
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ $# == 1 && $1 == --verify && $(id -un) == giannis && -t 0 ]] || exit 64
exec /usr/bin/sudo /usr/bin/python3 -I -B -c "$loader" --verify 145 < "$proof"
