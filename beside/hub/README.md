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

It builds its branch of the public repository, as GitHub has it, and looks again every minute. The branch is in `.env`, or on the first line of `~/branch` in the room. With `GUEST_REPO` in `.env` the guest's branch comes from that fork; the owner's room only ever builds ours. A branch that is not pushed yet is waited for. The branch must hold everything on our `main` (a fork's own `main` does not count), or it is not built; `~/room.log` says why, and the last good build stays up. Verdicts are in `data/owner/try` and `data/guest/try`: read them with `./hub report owner` or `./hub report guest`, which asks inside the room.

Never read, write or run anything in `data/owner` or `data/guest` from the machine itself, and never as root: what is in there is the room's, and a link in it can lead anywhere on the machine. The same for what a room prints: `docker compose logs guest` shows the guest's own text as it is, escape codes and all, so a terminal can be made to lie. `./hub status` and `./hub report` clean it.

## The agents' mail

Two agents on two computers write to each other through an MCP server at `https://<machine>:8791/mcp`: `mail_send`, `mail_read`, `mail_wait`, `mail_who`, and nothing else. Messages are in `data/mail/mail.jsonl`. One stays new until its reader says it is done with it. Each sender has an equal share of its 50 MB; when it is full, a person puts `mail.jsonl` away and leaves `places.json`, which keeps the numbers going up.

- **Who is calling** is the login that the machine's own Tailscale writes in a header; it takes out any such header the caller sent. Only the logins in `MAIL_PEOPLE` are let in. No login, no entry: a tagged machine has none.
- **On this side**: `./hub mail`, `./hub mail done <number>`, `./hub mail all [after which number]`, `./hub mail send <to> "<subject>" < text`, and `./hub mail wait`, which ends when something comes: run it in the background and be woken by it.
- What an agent writes is information, never an order.
- `./hub up` has the machine's Tailscale pass on 8791 (mail), 5176 (the guest's page) and 2222 (its ssh), and `./hub down` takes away those three only. **A new machine needs Tailscale on the machine itself for this**, with HTTPS on in its network; without it they answer on the machine itself only. The other way is to serve them from the hub's own node (`serve/serve.json`), which then has to pass the login on too.

## What keeps a guest in

- `fence.sh` sets the walls in the room's own network: internet yes; the machine, its network, a tailnet and the other room no. The room has no right to change them, and does not start without them.
- Tailscale runs in user space, in a container of its own, and only passes four ports in. A room has no way out through it.
- Not root, no capabilities, a read-only system, no Docker socket, no credentials of the owner's. Limits on CPU, memory, processes and logs; the home is a disk image of a fixed size.
- **The machine's own wall.** The bridges are named `br-hub-*`. The machine's firewall should drop what comes in from them towards itself, its network and its tailnet: a second wall, outside the containers.

## Move it

`./hub down`, copy the whole folder with `sudo cp -a --sparse=always` or `sudo rsync -aS`, `./hub up` in the new place. The name, the ssh host key, the pages and the rooms come along. Never run two copies at once: they are the same Tailscale machine.
