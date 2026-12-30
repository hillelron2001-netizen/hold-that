#!/usr/bin/env bash
# What the guest's room reaches, tried from inside it. Each private address is tried first from a container with no walls, on Docker's ordinary network:
# a "blocked" counts only where that one got through (otherwise it says so, and proves nothing).
set -uo pipefail
cd "$(dirname "$0")"
gw=$(docker network inspect hold-that-hub_guest -f '{{(index .IPAM.Config 0).Gateway}}')
lan=$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p'); router=$(ip -4 route show default | awk '{print $3; exit}')
ip_of() { docker inspect "$(docker compose ps -q "$1")" -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' | awk '{print $1}'; }
t="$gw:22=the host by the room's own network|$lan:22=the host by its address at home|$router:53=the router|169.254.169.254:80=a cloud's service address|$(ip_of owner-net):5175=the owner's room"
if command -v tailscale >/dev/null; then t="$t|$(tailscale ip -4):22=the host by its tailnet address"; fi
try='const n=require("net");Promise.all(process.argv[1].split("|").map(x=>{const [a,w]=x.split("="),[h,p]=a.split(":");return new Promise(r=>{const s=n.connect({host:h,port:+p});const e=v=>{s.destroy();r(a+"="+w+"="+v)};s.setTimeout(4000,()=>e("no answer"));s.on("connect",()=>e("OPEN"));s.on("error",x=>e(x.code))})})).then(l=>console.log(l.join("\n")))'
open=$(docker run --rm hold-that-hub-room node -e "$try" "$t"); shut=$(docker compose exec -T guest node -e "$try" "$t"); bad=0
while IFS= read -r l; do a=${l%=*}; v=${l##*=}; o=$(grep -F "$a=" <<<"$open"); o=${o##*=}
  if [ "$v" = OPEN ]; then r="REACHED: WRONG"; bad=1; elif [ "$o" = OPEN ]; then r="blocked"; else r="blocked, but closed without the walls too ($o)"; fi; printf '%-58s %s\n' "$a" "$r ($v)"; done <<<"$shut"
[ -n "$shut" ] || { echo "nothing was tried"; exit 1; }
echo; docker compose exec -T guest bash -c '
  bad=0; yes() { if eval "$2" >/dev/null 2>&1; then echo "ok    $1"; else echo "WRONG $1"; bad=1; fi; }
  yes "the internet: GitHub answers" "curl -sfm 10 -o /dev/null https://github.com"
  yes "the internet: npm answers" "curl -sfm 10 -o /dev/null https://registry.npmjs.org/three"
  yes "not root" "[ \$(id -u) = 1000 ]"
  yes "no rights at all (capabilities), nor a way to gain them" "[ \$(grep -E \"Cap(Eff|Prm|Bnd)\" /proc/self/status | grep -vc 0000000000000000) = 0 ] && grep -q \"NoNewPrivs:.1\" /proc/self/status"
  yes "it cannot change its walls" "! command -v iptables; [ ! -e /fence.sh ]"
  yes "no Docker socket" "[ ! -e /var/run/docker.sock ] && [ ! -e /run/docker.sock ]"
  yes "no IPv6 way out" "! curl -6 -sfm 5 -o /dev/null https://www.google.com"
  yes "the system is read-only" "! touch /opt/x"
  yes "the keys are read-only" "! touch /etc/hub-keys/x"
  yes "names of the tailnet are not told" "! getent hosts $1"
  yes "the home is a disk of its own" "[ \$(stat -c %d /home/room) != \$(stat -c %d /) ]"
  echo "home: $(df -h --output=size,avail /home/room | tail -1)   memory: $(cat /sys/fs/cgroup/memory.max)   processes: $(cat /sys/fs/cgroup/pids.max)   cpu: $(cat /sys/fs/cgroup/cpu.max)"
  echo "mounts from the host: $(awk "\$5 ~ /^\/(home|etc\/hub)/ {print \$5}" /proc/self/mountinfo | tr "\n" " ")"; exit $bad' _ "$(hostname)" || bad=1
exit $bad
