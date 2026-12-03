#!/bin/bash
# usage: srv.sh start|stop
D="/tmp/claude-0/-home-claude/1314f83a-ce32-50c9-9f57-18dec48b7699/scratchpad/w"
cd "$D/New folder (2)"
if [ "$1" = stop ]; then [ -f "$D/pid" ] && kill $(cat "$D/pid") 2>/dev/null; rm -f "$D/pid"; exit 0; fi
nohup env PORT=3111 TMDB_UPSTREAM=${UP:-http://127.0.0.1:1} node server.js > "$D/server.log" 2>&1 &
echo $! > "$D/pid"
