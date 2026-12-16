#!/bin/sh
# Installed root-owned, immutable to the caller and service identity. No arguments.
set -eu
[ "$#" -eq 0 ] || exit 64
[ "${SUDO_COMMAND:-}" = /usr/local/sbin/tullyelly-bricks ] || exit 77
cd /opt/tullyelly-automation/bricks
exec /usr/bin/env -i PATH=/usr/bin:/bin LANG=C.UTF-8 SUDO_UID="$SUDO_UID" SUDO_COMMAND="$SUDO_COMMAND" \
 /opt/tullyelly-automation/bricks/node --no-addons --disable-proto=throw /opt/tullyelly-automation/bricks/runner.cjs
