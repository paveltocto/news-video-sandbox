#!/usr/bin/env bash
# Genera los videos de prueba del sandbox (no se versionan si pesan mucho).
set -euo pipefail
OUT="$(dirname "$0")/../test/fixtures/media"
mkdir -p "$OUT"
SRC="-f lavfi -i testsrc2=size=1280x720:rate=25"
TONE="-f lavfi -i sine=frequency=440:sample_rate=44100"
ff() { ffmpeg -hide_banner -loglevel error -y "$@"; }

# Válido: H.264 + AAC, 720p, 10 s, faststart
ff $SRC $TONE -t 10 -c:v libx264 -pix_fmt yuv420p -preset veryfast -b:v 1M -c:a aac -movflags +faststart "$OUT/valid-h264-aac-720p-10s.mp4"
# Válido sin audio
ff $SRC -t 5 -c:v libx264 -pix_fmt yuv420p -preset veryfast -b:v 800k "$OUT/valid-h264-noaudio-720p-5s.mp4"
# Válido con moov al final (sin faststart)
ff $SRC $TONE -t 5 -c:v libx264 -pix_fmt yuv420p -preset veryfast -b:v 800k -c:a aac "$OUT/valid-h264-moov-end-5s.mp4"
# Límite exacto 1920x1080, 15 s
ff -f lavfi -i testsrc2=size=1920x1080:rate=25 -t 15 -c:v libx264 -pix_fmt yuv420p -preset veryfast -b:v 600k "$OUT/limit-h264-1080p-15s.mp4"
# Inválido: duración 20 s
ff $SRC -t 20 -c:v libx264 -pix_fmt yuv420p -preset veryfast -b:v 300k "$OUT/invalid-h264-720p-20s.mp4"
# Inválido: resolución 2560x1440
ff -f lavfi -i testsrc2=size=2560x1440:rate=25 -t 3 -c:v libx264 -pix_fmt yuv420p -preset veryfast -b:v 800k "$OUT/invalid-h264-1440p-3s.mp4"
# Inválido: vertical 1080x1920
ff -f lavfi -i testsrc2=size=1080x1920:rate=25 -t 3 -c:v libx264 -pix_fmt yuv420p -preset veryfast -b:v 800k "$OUT/invalid-h264-portrait-3s.mp4"
# Inválido: HEVC dentro de .mp4
ff $SRC -t 3 -c:v libx265 -tag:v hvc1 -pix_fmt yuv420p -preset ultrafast -b:v 800k "$OUT/invalid-hevc-720p-3s.mp4"
# Inválido: MOV
ff $SRC -t 3 -c:v libx264 -pix_fmt yuv420p -preset veryfast "$OUT/invalid-h264-3s.mov"
# Inválido: archivo corrupto (bytes al azar con extensión .mp4)
head -c 200000 /dev/urandom > "$OUT/invalid-corrupt.mp4"
echo "Fixtures generados en $OUT"
