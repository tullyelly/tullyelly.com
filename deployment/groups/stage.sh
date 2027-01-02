#!/bin/bash
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")/../.."
loader=$(cat deployment/groups/stage.py)
[[ $(printf '%s' "$loader" | sha256sum | cut -d' ' -f1) == 38a6ae9199458cb13a1249be967500976d509d29105519b2e6f6f89e3511d82a ]] || exit 65
bundle="$PWD/.cache/group-runtime.cjs"
cd /
/usr/bin/python3 -I -B -c "$loader" --check < "$bundle"
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ $# == 1 && $1 == --stage && $(id -un) == giannis && -t 0 ]] || exit 64
exec /usr/bin/sudo /usr/bin/python3 -I -B -c "$loader" --stage < "$bundle"
