#!/bin/sh
# tools/do.sh <port> <<'JS' ... JS — runs a script body in the game kept open by live.mjs (p, log, secs(n), go(query), shot(name))
curl -s --max-time "${T:-55}" --data-binary @- "http://127.0.0.1:$1/run"
