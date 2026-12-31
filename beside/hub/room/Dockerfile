# A room: Node, git and a shell's usual tools. The game is not in it: the room fetches it from GitHub into its own disk
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git gh openssh-server less nano procps python3 ripgrep tmux vim-tiny \
  && rm -rf /var/lib/apt/lists/* /etc/ssh/ssh_host_* && mkdir -p /run/sshd \
  && usermod -l room -d /home/room -s /bin/bash -p '*' node && groupmod -n room node && mkdir /home/room && chown room:room /home/room
COPY start.sh room.mjs serve.mjs sshd_config /opt/hub/
USER room
WORKDIR /home/room
CMD ["bash", "/opt/hub/start.sh"]
