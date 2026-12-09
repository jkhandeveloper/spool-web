#!/bin/sh
# Installed as /usr/local/sbin/spoolapp-cert and run every 10 minutes by /etc/cron.d/spoolapp-cert.
# Issues (or expands) the Let's Encrypt certificate for spoolapp.net as soon as DNS points
# at this server, then removes its own cron entry once both hostnames are covered.
set -eu
IP=138.68.1.228
resolves() { [ "$(dig +short A "$1" @1.1.1.1 2>/dev/null | tail -n1)" = "$IP" ]; }
has() { certbot certificates --cert-name spoolapp.net 2>/dev/null | grep -q "Domains:.* $1\( \|$\)"; }

resolves spoolapp.net || exit 0
domains="-d spoolapp.net"
want_www=0
if resolves www.spoolapp.net; then domains="$domains -d www.spoolapp.net"; want_www=1; fi

if ! has spoolapp.net || { [ "$want_www" = 1 ] && ! has www.spoolapp.net; }; then
  certbot --nginx --cert-name spoolapp.net $domains --expand --redirect --agree-tos -n
  logger -t spoolapp-cert "certificate issued for: $domains"
fi

if has spoolapp.net && has www.spoolapp.net; then
  rm -f /etc/cron.d/spoolapp-cert
  logger -t spoolapp-cert "done; cron entry removed"
fi
