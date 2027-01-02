#!/bin/bash
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")/../.."
loader=$(cat deployment/experiences/install-143.py)
[[ $(printf '%s' "$loader" | sha256sum | cut -d' ' -f1) == a8e2ebda4c6e3c425e5da12fad644ecf8f65d1d8d1cc086a1f825c3791e1c613 ]] || exit 65
hosts=$(cat .cache/endpoints143.json)
cd /
/usr/bin/python3 -I -B -c "$loader" --check "$hosts"
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ $# == 1 && $1 == --install && $(id -un) == giannis && -t 0 ]] || exit 64
exec /usr/bin/sudo /usr/bin/python3 -I -B -c "$loader" --install "$hosts"
