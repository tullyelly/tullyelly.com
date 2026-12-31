#!/bin/bash
# Owner only. No installation of a launcher or sudo policy.
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")/../.."
proof="$PWD/.cache/verify-disabled-development.cjs"
digest=debd631f176bd5b66d525dbeeee518d31dd88cdbb26def9fd05cbb0a49773064
root=/opt/tullyelly-automation/experiences-dev
printf '%s  %s\n' "$digest" "$proof" \
 fd04c01498102c8c11a57e727e16c3fa389d522af541ec98604d0b3fc8cd75da "$root/node" \
 7e89ad116dc339fbe0d18aa347c0fb41051f7dbc9176d233ee6a5a11b1f0f58f "$root/manifest.json" \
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
