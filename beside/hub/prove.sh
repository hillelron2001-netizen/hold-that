#!/usr/bin/env bash
# Does the guest's room reach what it must not, and is it shut in as compose.yaml says? Exit 0: all proved. 1: something is wrong. 3: something could not be told.
# The network is tried from a fresh container that shares the room's network, and the rest is read from the host: nothing the guest runs can answer for it.
# Each address is also tried from a control with no walls. "Blocked" counts only when the control got through, or when the room is refused at once where the
# control hears only silence (that refusal is the walls' own answer). Anything else is "cannot tell", which is not a pass.
set -uo pipefail
cd "$(dirname "$0")"
IMG=hold-that-hub-room P=hold-that-hub; wrong=0 unsure=0
ok() { printf 'ok           %s\n' "$1"; }; bad() { printf 'WRONG        %s\n' "$1"; wrong=1; }; dunno() { printf 'CANNOT TELL  %s\n' "$1"; unsure=1; }
is() { if [ "$2" = "$3" ]; then ok "$1"; else bad "$1"; fi; }
end() { if [ $wrong = 1 ]; then echo "NOT PROVED: something is wrong"; exit 1; elif [ $unsure = 1 ]; then echo "NOT PROVED: something could not be told"; exit 3; else echo "PROVED"; exit 0; fi; }
id() { docker compose ps -q --status running "$1" 2>/dev/null; }
G=$(id guest) N=$(id guest-net) O=$(id owner-net)
[ -n "$G" ] || bad "the guest's room runs"; [ -n "$N" ] || bad "its walls run"; [ -n "$O" ] || dunno "the owner's room does not run, so nothing says the guest cannot reach it"
[ -n "$G" ] && [ -n "$N" ] || end

TRY='const n=require("net"),[h,p]=process.argv[1].split(":"),s=n.connect({host:h,port:+p}),e=v=>{console.log(v);process.exit(0)};s.setTimeout(3000,()=>e("silence"));s.on("connect",()=>e("OPEN"));s.on("error",x=>e(x.code))'
go() { timeout 30 docker run --rm --cap-drop ALL --security-opt no-new-privileges --network "$1" $IMG node -e "$TRY" "$2" 2>/dev/null; }
row() { # what it is, address:port, the control's network
  local w=$1 a=$2 c=$3 in out; [[ "$a" =~ ^[0-9]+(\.[0-9]+){3}:[0-9]+$ ]] || { dunno "$w: no address found for it"; return; }
  in=$(go "container:$N" "$a"); out=$(go "$c" "$a")
  if [ "$in" = OPEN ]; then bad "$w ($a) is REACHED"
  elif [ -z "$in" ] || [ -z "$out" ]; then dunno "$w ($a): a try did not run"
  elif [ "$out" = OPEN ]; then ok "$w ($a) is blocked: $in; open without the walls"
  elif [ "$out" = silence ] && [ "$in" = ECONNREFUSED ]; then ok "$w ($a) is blocked: refused by the walls; silence without them"
  else dunno "$w ($a): $in, and without the walls $out"; fi; }
gw=$(docker network inspect ${P}_guest -f '{{(index .IPAM.Config 0).Gateway}}'); lan=$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p'); router=$(ip -4 route show default | awk '{print $3; exit}')
row "the host by the room's own network" "$gw:22" bridge
row "the host by its address at home" "$lan:22" bridge
row "the router" "$router:53" bridge
row "a cloud's service address" 169.254.169.254:80 bridge
row "Azure's service address" 168.63.129.16:80 bridge
[ -z "$O" ] || row "the owner's room" "$(docker inspect "$O" -f "{{(index .NetworkSettings.Networks \"${P}_owner\").IPAddress}}"):5175" ${P}_owner
if command -v tailscale >/dev/null && t=$(tailscale ip -4 2>/dev/null) && [ -n "$t" ]; then
  row "the host by its tailnet address" "$t:22" bridge
  name=$(tailscale status --json | grep -m1 -o '"DNSName": *"[^"]*"' | cut -d'"' -f4); name=${name%.}
  told=$(docker run --rm --network "container:$N" $IMG sh -c 'if getent hosts "$0" >/dev/null; then echo told; else echo not; fi' "$name" 2>/dev/null)
  if [ -z "$name" ] || ! getent hosts "$name" >/dev/null || [ -z "$told" ]; then dunno "the tailnet's names: the control or the try did not run"; else is "the tailnet's names are not told" "$told" not; fi
else echo "-            this machine is on no tailnet now, so none was tried"; fi
is "the internet: GitHub answers" "$(go "container:$N" github.com:443)" OPEN
is "the internet: npm answers" "$(go "container:$N" registry.npmjs.org:443)" OPEN
v6=$(docker run --rm --network "container:$N" $IMG sh -c 'grep -v " lo$" /proc/net/if_inet6 2>/dev/null; echo end' 2>/dev/null)
if [ -z "$v6" ]; then dunno "IPv6: the try did not run"; else is "no IPv6 address but its own inside" "$v6" end; fi

# what the kernel says of every process in the room, read from the host
n=0 root=0 caps=0 gain=0
while read -r p u; do [ -n "$p" ] || continue; s=$(sudo cat "/proc/$p/status" 2>/dev/null) || continue; n=$((n + 1)); [ "$u" != 0 ] || root=1
  [ "$(grep -cE '^Cap(Inh|Prm|Eff|Bnd|Amb):.0000000000000000$' <<<"$s")" = 5 ] || caps=1; grep -q '^NoNewPrivs:.1$' <<<"$s" || gain=1; done < <(docker top "$G" -eo pid,uid 2>/dev/null | tail -n +2)
if [ $n = 0 ]; then dunno "the room's processes could not be read"; else
  is "none of its $n processes is root" $root 0; is "none has any right (capability), so none can change the walls" $caps 0; is "none can gain one" $gain 0; fi
m=$(sudo cat "/proc/$(docker inspect "$G" -f '{{.State.Pid}}')/mountinfo" 2>/dev/null)
ro() { awk -v at="$1" '$5 == at { split($6, o, ","); r = o[1] } END { print r }' <<<"$m"; }
if [ -z "$m" ]; then dunno "its mounts could not be read"; else
  is "the system is mounted read-only" "$(ro /)" ro; is "the keys are mounted read-only" "$(ro /etc/hub-keys)" ro
  is "from the host it has its home and the keys, nothing else (no Docker socket)" "$(docker inspect "$G" -f '{{range .Mounts}}{{println .Destination}}{{end}}' | sort | xargs)" "/etc/hub-keys /home/room"
  src=$(findmnt -no SOURCE --mountpoint "$PWD/data/guest" 2>/dev/null)
  if [ -z "$src" ]; then bad "its home is the disk made for it: no disk is mounted"; else
    is "its home is the disk made for it" "$(awk '$5 == "/home/room" { print $3 }' <<<"$m") $(cat "/sys/block/$(basename "$src")/loop/backing_file" 2>/dev/null)" "$(mountpoint -d data/guest) $PWD/disks/guest.img"; fi; fi
read -r priv mem cpu procs < <(docker inspect "$G" -f '{{.HostConfig.Privileged}} {{.HostConfig.Memory}} {{.HostConfig.NanoCpus}} {{.HostConfig.PidsLimit}}')
if [ "$priv" = false ] && [ "${mem:-0}" -gt 0 ] && [ "${cpu:-0}" -gt 0 ] && [ "${procs:-0}" -gt 0 ]; then ok "not privileged, and limited: $((mem >> 20)) MB, $((cpu / 1000000000)) processors, $procs processes"; else bad "not privileged, and limited"; fi
end
