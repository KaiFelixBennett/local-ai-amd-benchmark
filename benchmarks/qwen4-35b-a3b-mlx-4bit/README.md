# Qwen4-35B-A3B · MLX 4-bit

Die Läufe [`moorhuhn-normal`](moorhuhn-normal/) und [`moorhuhn-openspec`](moorhuhn-openspec/) nutzten `nace-ai/Qwen4-35B-A3B-MLX-4bit` auf diesem Rechner.

## Hardware

| Komponente | Spezifikation |
|---|---|
| Rechner | Mac Studio (Mac17,14) |
| Chip | Apple M5 Max |
| CPU | 18 Kerne (6 Super, 12 Performance) |
| GPU | 40 Kerne |
| Arbeitsspeicher | 64 GB Unified Memory |
| Betriebssystem | macOS 27.0.1 (Build 26A434) |

## Kapitsa

Version: 0.2.43 (ba83336)

```bash
kapitsa serve \
  --model nace-ai/Qwen4-35B-A3B-MLX-4bit \
  --host 0.0.0.0 \
  --port 1234 \
  --context 524288 \
  --slots 3 \
  --idle-unload auto \
  --disk-cache 32G \
  --prefill-chunk 4096 \
  --verbose \
  --timing both
```
