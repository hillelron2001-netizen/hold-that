#!/bin/sh
# A room's walls, in its own network: it answers who comes in, it reaches the internet, and it reaches nothing private: not the host, not the
# network the host is on, not a tailnet, not a cloud's own service address, not the other room. No IPv6. It is made again at every start.
set -eu   # the nft kind: the older one asks for a right more (NET_RAW)
iptables-nft -F OUTPUT
iptables-nft -A OUTPUT -o lo -j ACCEPT
iptables-nft -A OUTPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
for n in 0.0.0.0/8 10.0.0.0/8 100.64.0.0/10 169.254.0.0/16 172.16.0.0/12 192.168.0.0/16 198.18.0.0/15 224.0.0.0/3 ${BLOCK_ALSO:-}; do
  iptables-nft -A OUTPUT -d "$n" -j REJECT
done
iptables-nft -P OUTPUT ACCEPT
if [ -s /proc/net/if_inet6 ]; then ip6tables-nft -F OUTPUT; ip6tables-nft -A OUTPUT -o lo -j ACCEPT; ip6tables-nft -P OUTPUT DROP; fi
iptables-nft -S OUTPUT
touch /run/fenced
exec sleep infinity
