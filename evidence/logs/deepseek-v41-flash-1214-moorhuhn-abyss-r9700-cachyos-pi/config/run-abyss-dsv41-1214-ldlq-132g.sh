#!/bin/sh
# DeepSeek V4.1 Flash 1214 (zephel01 LDLQ) (dsv41-1214-ldlq-132g) on Abyss: the dashboard and API (written by setup-deepseek.sh)
cd "/data/abyss/engine-new" || exit 1
exec "/data/abyss/engine-new/.venv/bin/python" "/data/abyss/engine-new/serve/server.py" --engine strata "--config" "/data/abyss/engine-new/abyss-dsv41-1214-ldlq-132g.json" "--port" "8091" "$@"
