#!/bin/bash
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")/../.."
loader=$(cat deployment/experiences/verify-144.py)
[[ $(printf '%s' "$loader" | sha256sum | cut -d' ' -f1) == cf751cd0f7bc54df90fd23ca819148d22616c26152b630957402f9c090e91d42 ]] || exit 65
proof="$PWD/.cache/verify-login-144.cjs"
cd /
/usr/bin/python3 -I -B -c "$loader" --check < "$proof"
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ $# == 1 && $1 == --verify && $(id -un) == giannis && -t 0 ]] || exit 64
exec /usr/bin/sudo /usr/bin/python3 -I -B -c "$loader" --verify < "$proof"
