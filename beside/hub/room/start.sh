#!/usr/bin/env bash
# What a room's container runs. Its home is a disk of a fixed size (../hub makes and mounts it). The folder under that disk has a mark in it: a room
# that sees the mark has no disk, and does not start, or it would fill the host's own
set -euo pipefail
[ ! -e "$HOME/.not-mounted" ] || { echo "the room's disk is not mounted: run ./hub up"; sleep 10; exit 1; }
# after a restart of the machine Docker starts a room without waiting for its walls (../fence.sh): the room waits by itself. The walls' own container
# answers on this network's inside once they are up, and an address nobody has is then refused at once
walls() { local said; timeout 2 bash -c 'exec 3<>/dev/tcp/127.0.0.1/199' 2>/dev/null || return 1
  said=$(timeout 2 bash -c 'exec 3<>/dev/tcp/198.18.0.1/9' 2>&1) || true; [[ "$said" == *refused* ]]; }
n=0; until walls; do n=$((n + 1)); [ $n -lt 15 ] || { echo "no walls round this room: it does not start"; exit 1; }; sleep 1; done
mkdir -p "$HOME/.hub"
if [ "${SSH:-0}" = 1 ]; then
  key="$HOME/.hub/ssh_host_ed25519_key"; [ -s "$key" ] || ssh-keygen -q -t ed25519 -N '' -C hub -f "$key"
  (while :; do /usr/sbin/sshd -D -e -f /opt/hub/sshd_config || true; sleep 2; done) &
fi
exec node /opt/hub/room.mjs
