#!/usr/bin/env bash
# What a room's container runs. Its home is a disk of a fixed size (../hub makes and mounts it); when that disk is not there the room does not
# start, or it would fill the host's own
set -euo pipefail
[ -e "$HOME/.hub/disk" ] || { echo "the room's disk is not mounted: run ./hub up"; sleep 10; exit 1; }
# after a restart of the machine Docker starts a room without waiting for its walls (../fence.sh): the room waits by itself. An address nobody has is
# refused at once behind the walls, and is silence without them
walls() { local said; said=$(timeout 2 bash -c 'exec 3<>/dev/tcp/198.18.0.1/9' 2>&1) || true; [[ "$said" == *refused* ]]; }
n=0; until walls; do n=$((n + 1)); [ $n -lt 15 ] || { echo "no walls round this room: it does not start"; exit 1; }; sleep 1; done
if [ "${SSH:-0}" = 1 ]; then
  key="$HOME/.hub/ssh_host_ed25519_key"; [ -s "$key" ] || ssh-keygen -q -t ed25519 -N '' -C hub -f "$key"
  (while :; do /usr/sbin/sshd -D -e -f /opt/hub/sshd_config || true; sleep 2; done) &
fi
exec node /opt/hub/room.mjs
