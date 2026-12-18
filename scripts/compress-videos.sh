#!/usr/bin/env bash
# ============================================================================
# VIDEO COMPRESSOR — Compress MP4 videos (H.264/AAC) for web streaming
# Project: Netflix-MyQueen
# Date: 2026-08-27
# Usage: bash scripts/compress-videos.sh
# ============================================================================
#
# Script ini mengompresi semua video MP4 di src/videos/ menggunakan ffmpeg
# dengan codec H.264 (video) + AAC (audio) yang dioptimasi untuk web streaming.
#
# Prerequisites: ffmpeg harus terinstall
# ============================================================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VIDEOS_DIR="${PROJECT_ROOT}/src/videos"

log()   { echo -e "${CYAN}[INFO]${NC} $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC} $1"; }
ok()    { echo -e "${GREEN}[OK]${NC} $1"; }
err()   { echo -e "${RED}[ERROR]${NC} $1"; }

echo ""
echo "=============================================="
echo "  VIDEO COMPRESSOR — MP4 (H.264/AAC)"
echo "=============================================="
echo ""

# --------------------------------------------------------------------------
# STEP 1: Check ffmpeg availability
# --------------------------------------------------------------------------
log "STEP 1/3 — Checking ffmpeg..."

if command -v ffmpeg &> /dev/null; then
    ok "ffmpeg available: $(ffmpeg -version 2>&1 | head -1)"
else
    err "ffmpeg not found. Install: sudo apt install ffmpeg (Ubuntu) or brew install ffmpeg (macOS)"
    exit 1
fi

# --------------------------------------------------------------------------
# STEP 2: Find and compress videos
# --------------------------------------------------------------------------
log "STEP 2/3 — Compressing videos..."

VIDEO_COUNT=0
COMPRESSED=0
SKIPPED=0
FAILED=0

# Find all MP4 files in src/videos/
while IFS= read -r -d '' video; do
    VIDEO_COUNT=$((VIDEO_COUNT + 1))
    REL_PATH="${video#${PROJECT_ROOT}/}"
    FILE_SIZE=$(du -h "${video}" 2>/dev/null | cut -f1)
    log "Processing: ${REL_PATH} (${FILE_SIZE})"

    # Create temp output file
    OUTPUT="${video}.tmp.mp4"

    # Compress with ffmpeg: H.264 + AAC, web-optimized
    if ffmpeg -y -i "${video}" \
        -c:v libx264 -preset medium -crf 23 \
        -c:a aac -b:a 128k \
        -movflags +faststart \
        -vf "scale='min(1920,iw)':'min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2" \
        -pix_fmt yuv420p \
        "${OUTPUT}" \
        -loglevel error 2>/dev/null; then

        NEW_SIZE=$(du -h "${OUTPUT}" 2>/dev/null | cut -f1)
        # Replace original with compressed version
        mv "${OUTPUT}" "${video}"
        ok "  Compressed: ${FILE_SIZE} → ${NEW_SIZE}"
        COMPRESSED=$((COMPRESSED + 1))
    else
        rm -f "${OUTPUT}"
        warn "  Failed to compress: ${REL_PATH} — keeping original"
        FAILED=$((FAILED + 1))
    fi

    SKIPPED=$((SKIPPED + 0))  # Placeholder for skip logic

done < <(find "${VIDEOS_DIR}" -type f -name "*.mp4" -print0)

# --------------------------------------------------------------------------
# STEP 3: Summary
# --------------------------------------------------------------------------
log "STEP 3/3 — Summary"
echo ""
echo "  ┌──────────────────────────────────┐"
echo "  │ Videos found:    ${VIDEO_COUNT}"
echo "  │ Compressed:      ${COMPRESSED}"
echo "  │ Failed:          ${FAILED}"
echo "  └──────────────────────────────────┘"
echo ""

if [ "${FAILED}" -gt 0 ]; then
    warn "Some videos failed to compress. Check ffmpeg installation."
fi

ok "Video compression complete."
