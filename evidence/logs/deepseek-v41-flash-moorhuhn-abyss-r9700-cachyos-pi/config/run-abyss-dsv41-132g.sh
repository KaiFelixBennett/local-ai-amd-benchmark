#!/bin/sh
# DeepSeek V4.1 Flash 1017 (dsv41-132g) on Abyss: the dashboard and API (written by setup-deepseek.sh)
cd "/data/abyss/engine" || exit 1
exec "/data/abyss/engine/.venv/bin/python" "/data/abyss/engine/serve/server.py" --engine strata "--config" "/data/abyss/engine/abyss-dsv41-132g.json" "--port" "8080" "$@"
