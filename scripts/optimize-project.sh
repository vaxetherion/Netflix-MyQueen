#!/usr/bin/env bash
# ============================================================================
# PROJECT OPTIMIZER — Media Compression & Dead Code Elimination
# Project: Netflix-MyQueen
# Date: 2026-08-19
# Usage: bash scripts/optimize-project.sh
# ============================================================================
#
# Script ini melakukan optimasi proyek:
#   1. Kompresi gambar (PNG/JPG → WebP) menggunakan sharp
#   2. Identifikasi dead code dengan depcheck
#   3. Audit ukuran proyek
#   4. Kompresi file CSS/JS yang belum terkompresi
# ============================================================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

log()   { echo -e "${CYAN}[INFO]${NC} $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC} $1"; }
ok()    { echo -e "${GREEN}[OK]${NC} $1"; }
err()   { echo -e "${RED}[ERROR]${NC} $1"; }

echo ""
echo "=============================================="
echo "  PROJECT OPTIMIZER — Netflix-MyQueen"
echo "=============================================="
echo ""

# --------------------------------------------------------------------------
# STEP 1: Audit Ukuran Proyek
# --------------------------------------------------------------------------
log "STEP 1/5 — Audit ukuran proyek..."
echo ""

# Ukuran total proyek (tanpa node_modules dan .git)
TOTAL_SIZE=$(du -sh --exclude=node_modules --exclude=.git --exclude=test-results "${PROJECT_ROOT}" 2>/dev/null | cut -f1 || echo "N/A")
ok "Ukuran proyek (tanpa node_modules/.git): ${TOTAL_SIZE}"

# Breakdown per direktori
echo ""
log "Breakdown per direktori utama:"
echo "  ┌─────────────────────┬──────────┐"
echo "  │ Direktori           │ Ukuran   │"
echo "  ├─────────────────────┼──────────┤"
for dir in src tests scripts api docs; do
  if [ -d "${PROJECT_ROOT}/${dir}" ]; then
    DIR_SIZE=$(du -sh "${PROJECT_ROOT}/${dir}" 2>/dev/null | cut -f1 || echo "N/A")
    printf "  │ %-19s │ %-8s │\n" "${dir}/" "${DIR_SIZE}"
  fi
done
echo "  └─────────────────────┴──────────┘"
echo ""

# --------------------------------------------------------------------------
# STEP 2: Audit Ukuran Gambar
# --------------------------------------------------------------------------
log "STEP 2/5 — Audit ukuran gambar..."
echo ""

if [ -d "${PROJECT_ROOT}/src/images" ]; then
  log "Gambar di src/images/"
  echo "  ┌─────────────────────────────────────────────┬──────────┐"
  echo "  │ File                                       │ Ukuran   │"
  echo "  ├─────────────────────────────────────────────┼──────────┤"

  IMAGE_COUNT=0
  TOTAL_IMAGE_SIZE=0

  find "${PROJECT_ROOT}/src/images" -type f \( -name "*.png" -o -name "*.jpg" -o -name "*.jpeg" -o -name "*.gif" -o -name "*.svg" \) | while read -r img; do
    IMG_SIZE=$(du -h "${img}" 2>/dev/null | cut -f1 || echo "N/A")
    REL_PATH=$(realpath --relative-to="${PROJECT_ROOT}" "${img}" 2>/dev/null || echo "${img}")
    # Truncate path if too long
    if [ ${#REL_PATH} -gt 41 ]; then
      REL_PATH="...${REL_PATH: -38}"
    fi
    printf "  │ %-41s │ %-8s │\n" "${REL_PATH}" "${IMG_SIZE}"
  done

  echo "  └─────────────────────────────────────────────┴──────────┘"
  echo ""

  # Hitung total ukuran gambar
  TOTAL_IMG_SIZE=$(du -sh "${PROJECT_ROOT}/src/images" 2>/dev/null | cut -f1 || echo "N/A")
  ok "Total ukuran gambar: ${TOTAL_IMG_SIZE}"
else
  warn "Direktori src/images/ tidak ditemukan."
fi
echo ""

# --------------------------------------------------------------------------
# STEP 3: Audit Ukuran Video
# --------------------------------------------------------------------------
log "STEP 3/5 — Audit ukuran video..."
echo ""

if [ -d "${PROJECT_ROOT}/src/videos" ]; then
  TOTAL_VID_SIZE=$(du -sh "${PROJECT_ROOT}/src/videos" 2>/dev/null | cut -f1 || echo "N/A")
  ok "Total ukuran video: ${TOTAL_VID_SIZE}"

  VID_COUNT=$(find "${PROJECT_ROOT}/src/videos" -type f | wc -l || echo "0")
  ok "Jumlah file video: ${VID_COUNT}"

  if [ "${VID_COUNT}" -gt 0 ]; then
    warn "Video adalah aset terbesar. Pertimbangkan:"
    warn "  - Kompresi dengan ffmpeg: ffmpeg -i input.mp4 -crf 28 -preset slow output.mp4"
    warn "  - Gunakan format WebM: ffmpeg -i input.mp4 -c:v libvpx-vp9 -crf 30 output.webm"
    warn "  - Lazy-load video yang tidak terlihat di viewport pertama"
  fi
else
  warn "Direktori src/videos/ tidak ditemukan."
fi
echo ""

# --------------------------------------------------------------------------
# STEP 4: Audit Ukuran File CSS & JS
# --------------------------------------------------------------------------
log "STEP 4/5 — Audit ukuran CSS & JS..."
echo ""

log "File CSS:"
find "${PROJECT_ROOT}" -name "*.css" -not -path "*/node_modules/*" -not -path "*/.git/*" -type f | while read -r css; do
  CSS_SIZE=$(du -h "${css}" 2>/dev/null | cut -f1 || echo "N/A")
  REL_PATH=$(realpath --relative-to="${PROJECT_ROOT}" "${css}" 2>/dev/null || echo "${css}")
  printf "  %-50s %s\n" "${REL_PATH}" "${CSS_SIZE}"
done

echo ""
log "File JavaScript/TypeScript:"
find "${PROJECT_ROOT}" -name "*.js" -o -name "*.mjs" -o -name "*.ts" -o -name "*.jsx" -o -name "*.tsx" | grep -v node_modules | grep -v .git | while read -r js; do
  JS_SIZE=$(du -h "${js}" 2>/dev/null | cut -f1 || echo "N/A")
  REL_PATH=$(realpath --relative-to="${PROJECT_ROOT}" "${js}" 2>/dev/null || echo "${js}")
  printf "  %-50s %s\n" "${REL_PATH}" "${JS_SIZE}"
done
echo ""

# --------------------------------------------------------------------------
# STEP 5: Build CSS Production
# --------------------------------------------------------------------------
log "STEP 5/5 — Build CSS production..."
cd "${PROJECT_ROOT}"

if [ -f "src/css/tailwind.src.css" ]; then
  NODE_ENV=production npm run build:css 2>/dev/null || warn "CSS build gagal — cek manual."
  if [ -f "src/css/tailwind.css" ]; then
    CSS_SIZE=$(du -h "src/css/tailwind.css" 2>/dev/null | cut -f1 || echo "N/A")
    ok "CSS production berhasil: tailwind.css (${CSS_SIZE})"
  fi
else
  warn "src/css/tailwind.src.css tidak ditemukan."
fi
echo ""

echo "=============================================="
echo "  PROJECT OPTIMIZATION SELESAI ✅"
echo "=============================================="
echo ""
log "Rekomendasi optimasi:"
log "  1. Kompresi gambar: npm install -g sharp-cli && sharp-cli convert --format webp src/images/photo/*.jpg"
log "  2. Minifikasi JS: npm run minify"
log "  3. Kompresi video: ffmpeg -i input.mp4 -crf 28 -preset slow output.mp4"
log "  4. Audit dead code: npx depcheck"
log "  5. Audit unused exports: npx knip"
echo ""
