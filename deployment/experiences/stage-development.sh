#!/bin/bash
# James only. Review the pinned artifact before staging. Never connects to Neon.
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")/../.."
artifact="$PWD/.cache/experiences-dev-artifact"
installer=666b7697dd7a6a7fcb07889ccc6f33ff157604185eb069308a251a2196fd270b
manifest=076fc9e3f49608fad94305c78507fd811958d44f570c379e9f66577ad310f88c
printf '%s  %s\n' "$installer" "$artifact/install.py" "$manifest" "$artifact/manifest.json" | sha256sum --check --strict
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ $# == 0 && $(id -un) == giannis && -t 0 ]] || exit 64
# Use a fresh root-owned copy. Verify that copy before running it.
copy=$(sudo /usr/bin/mktemp /root/experiences-dev.XXXXXXXX)
sudo /usr/bin/install -o root -g root -m 0700 -- "$artifact/install.py" "$copy"
printf '%s  %s\n' "$installer" "$copy" | sudo /usr/bin/sha256sum --check --strict
sudo /usr/bin/python3 -I "$copy" "$artifact" "$manifest" --stage-experiences-dev
