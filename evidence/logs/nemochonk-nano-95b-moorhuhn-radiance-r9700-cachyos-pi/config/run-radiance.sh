#!/bin/sh
# llm-radiance-run - Mistral 5 Nano (NemoChonk-Nano-95B-A7B-Preview) ueber radiance auf der R9700.
# radiance = PR #1394 (hazyumps:mistrallarge5 @ bbf93b2), gebaut in ~/repos/radiance/build (gfx1201).
# Container: /data/models/nemochonk/nemochonk-nano-iq8r-head.rad aus dem offiziellen Mistral-Release.
# Konfiguration: ~/.config/radiance/nemochonk.yaml (radiance intern auf 127.0.0.1:8093).
# Gestartet von llm-radiance.service (ExecStart); davor der Messpunkt llm-meter auf 127.0.0.1:8080
# (Messwerte pro Anfrage fuer tokdeck, Modellname-Umschreibung fuer alte pi-/AncientVoid-Sitzungen).
#   llm-radiance-run --check   nur die Konfiguration pruefen
set -eu
RAD=$HOME/repos/radiance/build/bin/radiance
CONFIG=$HOME/.config/radiance/nemochonk.yaml
PORT=${LLM_PORT:-8080}
INNER=8093
[ -x "$RAD" ] || { echo "FEHLER: radiance fehlt: $RAD" >&2; exit 1; }
if [ "${1:-}" = "--check" ]; then exec "$RAD" --config "$CONFIG" --check; fi

( set +e; while :; do /usr/bin/node $HOME/.local/bin/llm-meter.mjs \
    --listen "127.0.0.1:$PORT" --upstream "http://127.0.0.1:$INNER"; sleep 1; done ) &

exec "$RAD" --config "$CONFIG"
