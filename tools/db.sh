#!/usr/bin/env bash
D=/var/lib/postgresql/altiora
up() { /usr/lib/postgresql/16/bin/pg_isready -q -h 127.0.0.1 -p 55432; }
if [ "$1" = start ]; then
  if up && [ -f $D/postmaster.pid ]; then echo already running; exit 0; fi
  if ! up; then rm -f $D/postmaster.pid; fi
fi
runuser -u postgres -- /usr/lib/postgresql/16/bin/pg_ctl -D $D -l $D.log -o "-p 55432 -c listen_addresses=127.0.0.1" -w "$1" | tail -1
