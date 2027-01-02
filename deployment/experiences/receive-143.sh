#!/bin/bash
set -euo pipefail
export PATH=/usr/bin:/bin
cd -- "$(dirname -- "$0")"
loader=$(sed '/^if __name__ ==/,$d' prepare-recipients.py; cat receive-143.py)
[[ $(printf '%s' "$loader" | sha256sum | cut -d' ' -f1) == 9ce68797abcbb7692ff692cab900209113298e49d9307e54efb96184356bf05f ]] || exit 65
if [[ $# == 1 && $1 == --check ]]; then
  /usr/bin/python3 -I -B -c "compile(open('/dev/stdin').read(), 'delivery', 'exec')" <<< "$loader"
  exit 0
fi
[[ $# == 1 && $1 == --receive && $(id -un) == giannis && -t 0 ]] || exit 64
cd /
exec /usr/bin/sudo /usr/bin/python3 -I -B -c "$loader"
