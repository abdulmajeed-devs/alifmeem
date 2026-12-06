#!/usr/bin/env bash
set -euo pipefail

source_dir=${1:?Pass the absolute path to the built release}
release=${source_dir##*/}
state_dir=/var/lib/alifmeem
app_dir=/opt/alifmeem
release_dir=$app_dir/releases/$release

test -f "$source_dir/dist/server.mjs"
test -f "$source_dir/data/namaz.db"
test ! -e "$release_dir"
install -d -m 0755 "$app_dir/releases"
install -d -m 0750 -o alifmeem -g alifmeem "$state_dir"
if [ ! -f "$state_dir/namaz.db" ]; then
  install -m 0640 -o alifmeem -g alifmeem "$source_dir/data/namaz.db" "$state_dir/namaz.db"
fi
install -d -m 0755 "$release_dir"
cp -a "$source_dir"/. "$release_dir/"
chown -R root:root "$release_dir"
chmod 0755 "$release_dir"
chmod -R go-w "$release_dir"

if [ ! -f /etc/alifmeem.env ]; then
  umask 027
  cat > /etc/alifmeem.env <<'EOF'
NODE_ENV=production
SITE_URL=https://alifmeem.net
HOST=127.0.0.1
PORT=3000
DB_PATH=/var/lib/alifmeem/namaz.db
REFRESH_CONCURRENCY=2
EOF
  chgrp alifmeem /etc/alifmeem.env
  umask 022
fi

if [ -f /etc/systemd/system/alifmeem-rollout.timer ]; then
  systemctl disable --now alifmeem-rollout.timer
  systemctl stop alifmeem-rollout.service
fi
sed -i '/^ALIFMEEM_ROLLOUT_DIR=/d' /etc/alifmeem.env

cat > /etc/systemd/system/alifmeem.service <<'EOF'
[Unit]
Description=Alif Meem website
After=network.target

[Service]
User=alifmeem
Group=alifmeem
WorkingDirectory=/opt/alifmeem/current
EnvironmentFile=/etc/alifmeem.env
ExecStart=/opt/alifmeem/node/bin/node dist/server.mjs
Restart=on-failure
RestartSec=3
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
EOF

cat > /etc/systemd/system/alifmeem-refresh.service <<'EOF'
[Unit]
Description=Refresh Alif Meem AlAdhan prayer times
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
User=alifmeem
Group=alifmeem
WorkingDirectory=/opt/alifmeem/current
EnvironmentFile=/etc/alifmeem.env
ExecStart=/opt/alifmeem/node/bin/node --no-network-family-autoselection --dns-result-order=ipv4first dist/refresh.mjs
TimeoutStartSec=1h
NoNewPrivileges=true
EOF

cat > /etc/systemd/system/alifmeem-refresh.timer <<'EOF'
[Unit]
Description=Refresh AlAdhan prayer times at 03:00 Pakistan time

[Timer]
OnCalendar=*-*-* 03:00:00 Asia/Karachi
Persistent=true

[Install]
WantedBy=timers.target
EOF

if [ -L "$app_dir/current" ]; then
  ln -sfn "$(readlink "$app_dir/current")" "$app_dir/previous"
fi
ln -s "$release_dir" "$app_dir/current-$release"
mv -Tf "$app_dir/current-$release" "$app_dir/current"
systemctl daemon-reload
systemctl enable alifmeem.service
systemctl restart alifmeem.service
systemctl enable --now alifmeem-refresh.timer
