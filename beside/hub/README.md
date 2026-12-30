# The hub

Pages to read, the owner's test room and a guest's test room, on a Tailscale name of its own. It runs on any Linux machine with Docker, and moves with its folder.

| Address | What |
|---|---|
| `http://<hub>:8897/` | Pages: reports and pictures, a folder each |
| `http://<hub>:5175/` | The owner's test room |
| `http://<hub>:5176/` | The guest's test room |
| `ssh room@<hub>` | A shell in the guest's room, by key only |

## Start it

1. Copy this folder out of the repository: `cp -r beside/hub ~/hold-that-hub`. There, copy `.env.example` to `.env` and fill it in.
2. The tailnet's policy needs the tag `tag:guest` and a rule that lets `autogroup:shared` reach it on 22, 5175, 5176 and 8897. No rule may have `*` or `autogroup:tagged` as its source: that would let the hub out.
3. `./hub login` prints a link. Its owner opens it, once.
4. `./hub key guest.pub`, then `./hub up`. It asks for sudo to mount the two rooms' disks.
5. `./hub prove` tries, from inside the guest's room, everything it must not reach.

`./hub` alone lists the commands. After the first time, plain `docker compose up -d` starts it too.

## A room

It builds its branch of the public repository, as GitHub has it, and looks again every minute. The branch is in `.env`, or on the first line of `~/branch` in the room. The branch must hold everything on `main`, or it is not built; `~/room.log` says why, and the last good build stays up. Verdicts are in `data/owner/try` and `data/guest/try`: read them with `./hub report owner` or `./hub report guest`, which asks inside the room.

Never read, write or run anything in `data/owner` or `data/guest` from the machine itself, and never as root: what is in there is the room's, and a link in it can lead anywhere on the machine. The same for what a room prints: `docker compose logs guest` shows the guest's own text as it is, escape codes and all, so a terminal can be made to lie. `./hub status` and `./hub report` clean it.

## What keeps a guest in

- `fence.sh` sets the walls in the room's own network: internet yes; the machine, its network, a tailnet and the other room no. The room has no right to change them, and does not start without them.
- Tailscale runs in user space, in a container of its own, and only passes four ports in. A room has no way out through it.
- Not root, no capabilities, a read-only system, no Docker socket, no credentials of the owner's. Limits on CPU, memory, processes and logs; the home is a disk image of a fixed size.
- **The machine's own wall.** The bridges are named `br-hub-*`. The machine's firewall should drop what comes in from them towards itself, its network and its tailnet: a second wall, outside the containers.

## Move it

`./hub down`, copy the whole folder with `sudo cp -a --sparse=always` or `sudo rsync -aS`, `./hub up` in the new place. The name, the ssh host key, the pages and the rooms come along. Never run two copies at once: they are the same Tailscale machine.
