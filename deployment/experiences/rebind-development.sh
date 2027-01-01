#!/bin/bash
# Owner only. Check all local inputs before requesting sudo or a private change.
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")/../.."
helper=deployment/experiences/rebind-development.py
proof=.cache/verify-disabled-development.cjs
helper_sha=004c727f6215355f708019714ce94a9f0d0965e582ce3546be1921668c9f5784
proof_sha=d3bd34b82ba31896647496cdbfb250d58b0226dab6c82561eb5df97e37d68303
printf '%s  %s\n' "$helper_sha" "$helper" "$proof_sha" "$proof" \
 0e9f6db4ddcacab17cec3981d3274cd6ec955b48d517d9aecc98c72b851a770e deployment/experiences/rehearse-lcs.py \
 75684ac23bd0fbdcfa6913526f1b7af97bbf7d8b0f9d65f9108664f1fdd74f77 .cache/experiences-dev-artifact/manifest.json \
 8b340a39e2f8e6dd4a21af6b5e35178daf21e1c439443932bc3dc40c435343b3 .cache/experiences-dev-artifact/runner.cjs | sha256sum --check --strict
/usr/bin/python3 -I -B deployment/experiences/rehearse-lcs.py --check
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ $# == 0 && $(id -un) == giannis && -t 0 ]] || exit 64
/usr/bin/python3 -I -B deployment/experiences/rehearse-lcs.py --upgrade
copy=$(sudo /usr/bin/mktemp /root/rebind-XXXXXXXX.py)
trap 'sudo /usr/bin/unlink -- "$copy"' EXIT
candidate=$(sudo /usr/bin/mktemp /opt/tullyelly-automation/.proof-XXXXXXXX.cjs)
trap 'sudo /usr/bin/unlink -- "$copy"; sudo /usr/bin/unlink -- "$candidate"' EXIT
sudo /usr/bin/install -o root -g root -m 0700 -- "$helper" "$copy"
sudo /usr/bin/install -o root -g root -m 0444 -- "$proof" "$candidate"
printf '%s  %s\n' "$helper_sha" "$copy" "$proof_sha" "$candidate" | sudo /usr/bin/sha256sum --check --strict
cd /
sudo /usr/bin/python3 -I -B "$copy" "$candidate"
