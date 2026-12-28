#!/bin/sh
# Build and serve the replay site for verification.
#   serve.sh start   build, start on $PORT, wait until it answers
#   serve.sh doctor  is the instance ours and serving campaigns?
#   serve.sh stop    stop only the server this script started
set -eu

PORT="${PORT:-3111}"
ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
RUN="$ROOT/.verify"
PIDFILE="$RUN/server.pid"
URL="http://athanor.localhost:$PORT"
LOCAL="http://127.0.0.1:$PORT"

ours() { [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; }

case "${1:-}" in
  start)
    mkdir -p "$RUN"
    if ours; then echo "already running: $URL"; exit 0; fi
    if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
      echo "port $PORT is taken by something this script did not start" >&2
      exit 1
    fi
    cd "$ROOT/web"
    ./node_modules/.bin/next build >"$RUN/build.log" 2>&1 || { tail -40 "$RUN/build.log" >&2; exit 1; }
    nohup ./node_modules/.bin/next start -p "$PORT" >"$RUN/server.log" 2>&1 &
    echo $! >"$PIDFILE"
    i=0
    until curl -fsS "$LOCAL/campaigns/index.json" >/dev/null 2>&1; do
      i=$((i + 1))
      if [ "$i" -gt 60 ]; then echo "server did not come up" >&2; tail -20 "$RUN/server.log" >&2; exit 1; fi
      sleep 0.5
    done
    echo "ready: $URL"
    ;;
  doctor)
    ours || { echo "not running (or not started by this script)" >&2; exit 1; }
    curl -fsS "$LOCAL/campaigns/index.json" | grep -o '"id": *"[^"]*"'
    echo "ok: pid $(cat "$PIDFILE"), $URL"
    ;;
  stop)
    if ours; then kill "$(cat "$PIDFILE")"; echo "stopped"; else echo "nothing to stop"; fi
    rm -f "$PIDFILE"
    ;;
  *) echo "usage: serve.sh start|doctor|stop" >&2; exit 2 ;;
esac
