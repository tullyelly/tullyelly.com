#!/bin/bash
# Owner only. No installation of a launcher or sudo policy.
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")/../.."
proof="$PWD/.cache/verify-isolation-development.cjs"
digest=bacb26271349ec163e083eca26bb2bc957402d07479bb40bc58121ad67f62010
root=/opt/tullyelly-automation/experiences-dev
printf '%s  %s\n' "$digest" "$proof" \
 fd04c01498102c8c11a57e727e16c3fa389d522af541ec98604d0b3fc8cd75da "$root/node" \
 75684ac23bd0fbdcfa6913526f1b7af97bbf7d8b0f9d65f9108664f1fdd74f77 "$root/manifest.json" \
 b0f3811679c8baaa7b28015d07fa429afbbc00a40ed55c5758d6a6af791b0434 "$root/guard.py" | sha256sum --check --strict
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ ( $# == 0 || ( $# == 1 && ( $1 == --connected || $1 == --inflight ) ) ) && $(id -un) == giannis && -t 0 ]] || exit 64
cd /
copy=$(sudo /usr/bin/mktemp /opt/tullyelly-automation/.proof-XXXXXXXX.cjs)
trap 'sudo /usr/bin/unlink -- "$copy"' EXIT
sudo /usr/bin/install -o root -g root -m 0444 -- "$proof" "$copy"
printf '%s  %s\n' "$digest" "$copy" | sha256sum --check --strict
service=tullyelly-experiences-dev
sudo -u "$service" -- /usr/bin/python3 -I "$root/guard.py"
sudo -u "$service" -- /usr/bin/env -i PATH=/usr/bin:/bin LANG=C.UTF-8 "$root/node" --no-addons --disable-proto=throw "$copy" "$@"
