#!/bin/sh
# Local Postgres that belongs only to this project (data in .data/pg, port 54329).
set -e
cd "$(dirname "$0")/.."
DATA="$PWD/.data/pg"
PORT=54329
case "$1" in
  start)
    if [ ! -f "$DATA/PG_VERSION" ]; then
      mkdir -p .data
      initdb -D "$DATA" -U dailyworkplan --auth=trust --encoding=UTF8 --locale=C >/dev/null
      printf "\nport=%s\nlisten_addresses='127.0.0.1'\nunix_socket_directories=''\n" "$PORT" >> "$DATA/postgresql.conf"
    fi
    pg_ctl -D "$DATA" status >/dev/null 2>&1 || pg_ctl -D "$DATA" -l "$PWD/.data/pg.log" -w start >/dev/null
    psql -h 127.0.0.1 -p $PORT -U dailyworkplan -d postgres -tAc "select 1 from pg_database where datname='dailyworkplan'" | grep -q 1 \
      || createdb -h 127.0.0.1 -p $PORT -U dailyworkplan dailyworkplan
    echo "Postgres ready on port $PORT"
    ;;
  stop) pg_ctl -D "$DATA" -m fast stop ;;
  *) echo "usage: db.sh start|stop"; exit 1 ;;
esac
