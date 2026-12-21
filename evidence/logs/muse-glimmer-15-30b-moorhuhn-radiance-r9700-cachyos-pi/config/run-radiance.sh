#!/bin/sh
# llm-muse15unc-run - Meta Muse Glimmer 1.5 30B (guardrail-befreit, IQ4R) ueber radiance auf der R9700.
# Engine: radiance PR #1394 (bbf93b2 = v2.10.1+11), gebaut in ~/repos/radiance/build (gfx1201).
# Container: /data/models/muse-glimmer-1.5/Muse-Glimmer-1.5-30B-Uncensored-IQ4R.rad
#            (Danielkgr/Muse-Glimmer-1.5-30B-Uncensored-IQ4R-Radiance, SHA-256 gepinnt in
#             ~/.config/radiance/muse15.sha256, geprueft von llm-muse15unc-check im ExecStartPre).
# Konfiguration: ~/.config/radiance/muse15.yaml (radiance intern auf 127.0.0.1:8094).
# Gestartet von llm-muse15.service (ExecStart); davor der Messpunkt llm-meter auf 127.0.0.1:8080
# (Messwerte pro Anfrage fuer tokdeck, Modellname-Umschreibung fuer alte pi-/AncientVoid-Sitzungen).
#   llm-muse15unc-run --check   nur Konfiguration + Container pruefen (kein GPU-Griff)
set -eu
RAD=$HOME/repos/radiance/build/bin/radiance
CONFIG=$HOME/.config/radiance/muse15unc.yaml
PORT=${LLM_PORT:-8080}
INNER=8095
[ -x "$RAD" ] || { echo "FEHLER: radiance fehlt: $RAD" >&2; exit 1; }
if [ "${1:-}" = "--check" ]; then exec $HOME/.local/bin/llm-muse15unc-check; fi

# Messpunkt: startet innerhalb DIESER Unit (nie in einer blockierenden Vorabpruefung - siehe
# llm-wechsel-Regel: llm-check wartet auf 8080, ein Vorab-Messpunkt ausserhalb waerklemmt den Start).
( set +e; while :; do /usr/bin/node $HOME/.local/bin/llm-meter.mjs \
    --listen "127.0.0.1:$PORT" --upstream "http://127.0.0.1:$INNER"; sleep 1; done ) &

exec "$RAD" --config "$CONFIG"
