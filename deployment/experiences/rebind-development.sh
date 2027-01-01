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
helper_sha=67c6e071c4461d4c17c9178f4431f0e0645bd17f989106d07c0794b1197465b9
proof_sha=61de012e5bcfb913e0d63c5d46d8d0aa7ecc449d53877c0a5e41b17198c02b15
printf '%s  %s\n' "$helper_sha" "$helper" "$proof_sha" "$proof" "$worker_sha" "$worker" "$base_sha" "$base" | sha256sum --check --strict
# 136 is installed. Do not repeat the upgrade or ask sudo to authenticate
# separately for staging, proof execution and each cleanup operation.
root=/opt/tullyelly-automation/experiences-dev
printf '%s  %s\n' \
 75684ac23bd0fbdcfa6913526f1b7af97bbf7d8b0f9d65f9108664f1fdd74f77 "$root/manifest.json" \
 8b340a39e2f8e6dd4a21af6b5e35178daf21e1c439443932bc3dc40c435343b3 "$root/runner.cjs" | sha256sum --check --strict
loader=$(cat deployment/experiences/stage-recovery.py)
[[ $(printf '%s' "$loader" | sha256sum | cut -d' ' -f1) == d14ab0ea453a2d7fa69a2fd2e771c67892304504a00597521e43888482af5f2b ]] || exit 65
if [[ $# == 1 && $1 == --check ]]; then exit 0; fi
[[ $# == 1 && $1 == --recover-136 && $(id -un) == giannis && -t 0 ]] || exit 64
sudo /usr/bin/python3 -I -B -c "$loader" \
 "$PWD/$helper" "$helper_sha" "$PWD/$proof" "$proof_sha" \
 "$PWD/$worker" "$worker_sha" "$PWD/$base" "$base_sha"
