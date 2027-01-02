#!/bin/bash
# James only. Private development enrollment only. Never connects to Neon.
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")/../.."
helper="$PWD/deployment/experiences/store-development.py"
digest=212a60b838fd52a490d51c4d7406e871a8dbb1f2e952da77625d118a3245039c
printf '%s  %s\n' "$digest" "$helper" | sha256sum --check --strict
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ $# == 0 && $(id -un) == giannis && -t 0 ]] || exit 64
copy=$(sudo /usr/bin/mktemp /root/experiences-store.XXXXXXXX)
sudo /usr/bin/install -o root -g root -m 0700 -- "$helper" "$copy"
printf '%s  %s\n' "$digest" "$copy" | sudo /usr/bin/sha256sum --check --strict
sudo /usr/bin/python3 -I "$copy"
