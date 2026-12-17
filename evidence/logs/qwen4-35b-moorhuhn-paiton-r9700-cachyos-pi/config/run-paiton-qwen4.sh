#!/bin/sh
# llm-paiton-run - Qwen4-35B-A3B ueber vLLM 0.29 + Paiton-Plugin (ROCm 10, Docker) auf 127.0.0.1:8080.
# Gestartet von llm-paiton.service (ExecStart), laeuft im Vordergrund; die Unit beendet den Container.
# Image per Digest festgenagelt (am 2026-12-11 geprueft: Digest = Angabe im Repo, ClamAV-Scan, Code-Review).
# 4-Bit-Gewichte (EliovpAI/Qwen4-35B-A3B-W4A8-Paiton-RDNA4 @ fcad171c), lokal geprueft per SHA256SUMS.
# Optionen: 262K Kontext (4-Bit-Grenze), Bilder (--vision), Prefix-Cache (Agent-Sitzungen), Thinking an.
set -eu
IMAGE=ghcr.io/eliovp/paiton-vllm-plugin@sha256:b2546799380b254547b0abdec47e877b67c4e8202d0c598f79b6cd1d36a7c95f
NAME=paiton-qwen4
WEIGHTS=/data/paiton-models/qwen4-35b-w4a8
CACHE=/data/paiton-models/qwen4-35b-cache
LISTEN=${PAITON_LISTEN:-127.0.0.1}
PORT=${LLM_PORT:-8080}          # nach aussen: llm-meter (Messpunkt pro Anfrage)
INNER=${PAITON_INNER_PORT:-8090} # Paiton selbst, nur lokal

# die R9700 (PCI 1002:7551) per Render-Knoten finden, wie run-qwen4-35b.sh
RENDER=""
for d in /sys/class/drm/renderD*; do
  [ "$(cat "$d/device/vendor" 2>/dev/null)" = 0x1002 ] && [ "$(cat "$d/device/device" 2>/dev/null)" = 0x7551 ] \
    && { RENDER=/dev/dri/$(basename "$d"); break; }
done
[ -n "$RENDER" ] || { echo "Keine Radeon AI PRO R9700 (1002:7551) gefunden" >&2; exit 1; }
mkdir -p "$CACHE"
# Messpunkt vor Paiton: reicht alles durch, misst jede Anfrage (tokdeck liest /meter/snapshot).
# Laeuft im selben Dienst; stirbt er, startet die Schleife ihn neu; beim Stoppen beendet systemd beide.
( set +e; while :; do /usr/bin/node $HOME/.local/bin/llm-meter.mjs --listen "127.0.0.1:$PORT" --upstream "http://127.0.0.1:$INNER" --model qwen4; sleep 1; done ) &
docker rm -f "$NAME" >/dev/null 2>&1 || true
exec docker run --rm --name "$NAME" \
  --device /dev/kfd --device "$RENDER" \
  --group-add "$(stat -c %g /dev/kfd)" --group-add "$(stat -c %g "$RENDER")" --ipc host \
  -p "$LISTEN:$INNER:8000" \
  -v "$CACHE:/models/cache" -v "$WEIGHTS:/weights:ro" \
  "$IMAGE" --weights 4bit --weights-dir /weights --vision --prefix-cache --thinking on "$@"
