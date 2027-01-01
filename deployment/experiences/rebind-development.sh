#!/bin/bash
# Owner only. Check all local inputs before requesting sudo or a private change.
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")/../.."
helper=deployment/experiences/rebind-development.py
proof=.cache/verify-disabled-development.cjs
worker=deployment/experiences/seal-development.py
base=db/operations/136_assertions.sql
worker_sha=0cc12837575ecd8abbec097e8ecd86f44ac99c002e1cb3f87a2c33a8fb09ab74
base_sha=d729fc0efb6b68caf46ebf9d44ea05fd66f2c300ca38a50fa4b735f77b89f92d
helper_sha=5fb926b9b9616470984a589c110246022697058b449f88116e4701a8ecdc4846
proof_sha=61de012e5bcfb913e0d63c5d46d8d0aa7ecc449d53877c0a5e41b17198c02b15
printf '%s  %s\n' "$helper_sha" "$helper" "$proof_sha" "$proof" "$worker_sha" "$worker" "$base_sha" "$base" \
 0e9f6db4ddcacab17cec3981d3274cd6ec955b48d517d9aecc98c72b851a770e deployment/experiences/rehearse-lcs.py \
 75684ac23bd0fbdcfa6913526f1b7af97bbf7d8b0f9d65f9108664f1fdd74f77 .cache/experiences-dev-artifact/manifest.json \
 8b340a39e2f8e6dd4a21af6b5e35178daf21e1c439443932bc3dc40c435343b3 .cache/experiences-dev-artifact/runner.cjs | sha256sum --check --strict
/usr/bin/python3 -I -B deployment/experiences/rehearse-lcs.py --check
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ $# == 1 && $1 == --recover-136 && $(id -un) == giannis && -t 0 ]] || exit 64
/usr/bin/python3 -I -B deployment/experiences/rehearse-lcs.py --upgrade
copy=$(sudo /usr/bin/mktemp /root/rebind-XXXXXXXX.py)
trap 'sudo /usr/bin/unlink -- "$copy"' EXIT
candidate=$(sudo /usr/bin/mktemp /opt/tullyelly-automation/.proof-XXXXXXXX.cjs)
trap 'sudo /usr/bin/unlink -- "$copy"; sudo /usr/bin/unlink -- "$candidate"' EXIT
seal=$(sudo /usr/bin/mktemp /opt/tullyelly-automation/.seal-XXXXXXXX.py)
trap 'sudo /usr/bin/unlink -- "$copy"; sudo /usr/bin/unlink -- "$candidate"; sudo /usr/bin/unlink -- "$seal"' EXIT
checks=$(sudo /usr/bin/mktemp /root/recovery-XXXXXXXX.sql)
trap 'sudo /usr/bin/unlink -- "$copy"; sudo /usr/bin/unlink -- "$candidate"; sudo /usr/bin/unlink -- "$seal"; sudo /usr/bin/unlink -- "$checks"' EXIT
sudo /usr/bin/install -o root -g root -m 0700 -- "$helper" "$copy"
sudo /usr/bin/install -o root -g root -m 0444 -- "$proof" "$candidate"
sudo /usr/bin/install -o root -g root -m 0444 -- "$worker" "$seal"
sudo /usr/bin/install -o root -g root -m 0400 -- "$base" "$checks"
printf '%s  %s\n' "$helper_sha" "$copy" "$proof_sha" "$candidate" "$worker_sha" "$seal" "$base_sha" "$checks" | sudo /usr/bin/sha256sum --check --strict
cd /
sudo /usr/bin/python3 -I -B "$copy" "$candidate" "$seal" "$checks"
