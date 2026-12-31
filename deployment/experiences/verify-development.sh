#!/bin/bash
# Owner only. No installation of a launcher or sudo policy.
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")/../.."
proof="$PWD/.cache/verify-disabled-development.cjs"
digest=363264d155b9678384012db5a87dbe29b615bed1a3df9e53f7e3d07191cf7a21
root=/opt/tullyelly-automation/experiences-dev
printf '%s  %s\n' "$digest" "$proof" \
 fd04c01498102c8c11a57e727e16c3fa389d522af541ec98604d0b3fc8cd75da "$root/node" \
 076fc9e3f49608fad94305c78507fd811958d44f570c379e9f66577ad310f88c "$root/manifest.json" \
 b0f3811679c8baaa7b28015d07fa429afbbc00a40ed55c5758d6a6af791b0434 "$root/guard.py" | sha256sum --check --strict
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ $# == 0 && $(id -un) == giannis && -t 0 ]] || exit 64
cd /
copy=$(sudo /usr/bin/mktemp /opt/tullyelly-automation/.proof-XXXXXXXX.cjs)
trap 'sudo /usr/bin/unlink -- "$copy"' EXIT
sudo /usr/bin/install -o root -g root -m 0444 -- "$proof" "$copy"
printf '%s  %s\n' "$digest" "$copy" | sha256sum --check --strict
service=tullyelly-experiences-dev
sudo -u "$service" -- /usr/bin/python3 -I "$root/guard.py"
sudo -u "$service" -- /usr/bin/env -i PATH=/usr/bin:/bin LANG=C.UTF-8 "$root/node" --no-addons --disable-proto=throw "$copy"
