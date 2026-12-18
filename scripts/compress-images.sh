#!/usr/bin/env bash
# =============================================================================
# IMAGE COMPRESSOR — PNG Lossless (in-place)
# Project: Netflix-MyQueen
# Date: 2026-08-19
# Usage: bash scripts/compress-images.sh
# =============================================================================
#
# Script ini mengompresi semua gambar di src/images/ secara lossless:
#   - PNG: re-compress in-place dengan compressionLevel 9
#   - JPG/JPEG: konversi ke PNG (lossless) lalu compress
#
# TIDAK menghasilkan file .webp — semua output tetap PNG.
#
# Prerequisites: Node.js >= 20 + sharp (npm install sharp --save-dev)
# =============================================================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IMG_DIR="${PROJECT_ROOT}/src/images"

log()   { echo -e "${CYAN}[INFO]${NC} $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC} $1"; }
ok()    { echo -e "${GREEN}[OK]${NC} $1"; }
err()   { echo -e "${RED}[ERROR]${NC} $1"; }

echo ""
echo "=============================================="
echo "  IMAGE COMPRESSOR — PNG Lossless (in-place)"
echo "=============================================="
echo ""

# --------------------------------------------------------------------------
# STEP 1: Cek sharp tersedia
# --------------------------------------------------------------------------
log "STEP 1/4 — Memeriksa sharp..."

if node -e "require('sharp')" 2>/dev/null; then
  ok "sharp tersedia via Node.js."
else
  err "sharp tidak ditemukan. Install: npm install sharp --save-dev"
  exit 1
fi

# --------------------------------------------------------------------------
# STEP 2: Hitung gambar yang akan dikompresi
# --------------------------------------------------------------------------
log "STEP 2/4 — Menghitung gambar..."

PNG_COUNT=$(find "${IMG_DIR}" -type f -name "*.png" | wc -l)
JPG_COUNT=$(find "${IMG_DIR}" -type f \( -name "*.jpg" -o -name "*.jpeg" \) | wc -l)
IMAGE_COUNT=$((PNG_COUNT + JPG_COUNT))
log "Ditemukan ${IMAGE_COUNT} gambar (PNG: ${PNG_COUNT}, JPG: ${JPG_COUNT})."

TOTAL_BEFORE=$(du -sh "${IMG_DIR}" 2>/dev/null | cut -f1 || echo "N/A")
log "Ukuran total sebelum: ${TOTAL_BEFORE}"

# --------------------------------------------------------------------------
# STEP 3: Kompresi gambar (PNG lossless + JPG→PNG conversion)
# --------------------------------------------------------------------------
log "STEP 3/4 — Mengompresi gambar (PNG lossless, compression level 9)..."

node -e "
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const imgDir = '${IMG_DIR}';
const results = { pngCompressed: 0, jpgConverted: 0, skipped: 0, failed: 0 };

function compressPng(inputPath) {
  const tmpPath = inputPath + '.tmp';
  try {
    const input = fs.readFileSync(inputPath);
    sharp(input).png({ compressionLevel: 9, effort: 10, adaptiveFiltering: true }).toFile(tmpPath).then(() => {
      const before = fs.statSync(inputPath).size;
      const after = fs.statSync(tmpPath).size;
      if (after < before) {
        fs.renameSync(tmpPath, inputPath);
        const savings = Math.round((1 - after / before) * 100);
        console.log('  PNG compressed: ' + path.basename(inputPath) + ' (' + savings + '% smaller)');
        results.pngCompressed++;
      } else {
        fs.unlinkSync(tmpPath);
        results.skipped++;
      }
    }).catch((err) => {
      try { fs.unlinkSync(tmpPath); } catch(e) {}
      console.error('  Failed: ' + path.basename(inputPath) + ' — ' + err.message);
      results.failed++;
    });
  } catch (err) {
    console.error('  Failed: ' + path.basename(inputPath) + ' — ' + err.message);
    results.failed++;
  }
}

function convertJpgToPng(inputPath) {
  const pngPath = inputPath.replace(/\.(jpg|jpeg)$/i, '.png');
  // If PNG already exists and is newer, skip
  if (fs.existsSync(pngPath)) {
    const jpgStat = fs.statSync(inputPath);
    const pngStat = fs.statSync(pngPath);
    if (pngStat.mtimeMs >= jpgStat.mtimeMs) {
      results.skipped++;
      return;
    }
  }
  try {
    const input = fs.readFileSync(inputPath);
    sharp(input).png({ compressionLevel: 9, effort: 10, adaptiveFiltering: true }).toFile(pngPath).then(() => {
      const before = fs.statSync(inputPath).size;
      const after = fs.statSync(pngPath).size;
      const savings = Math.round((1 - after / before) * 100);
      console.log('  JPG→PNG: ' + path.basename(inputPath) + ' → ' + path.basename(pngPath) + ' (' + savings + '% change)');
      // Remove original JPG after successful conversion
      fs.unlinkSync(inputPath);
      results.jpgConverted++;
    }).catch((err) => {
      console.error('  Failed: ' + path.basename(inputPath) + ' — ' + err.message);
      results.failed++;
    });
  } catch (err) {
    console.error('  Failed: ' + path.basename(inputPath) + ' — ' + err.message);
    results.failed++;
  }
}

function walkDir(dir) {
  for (const item of fs.readdirSync(dir)) {
    const fp = path.join(dir, item);
    if (fs.statSync(fp).isDirectory()) {
      walkDir(fp);
    } else if (/\\.png$/i.test(item)) {
      compressPng(fp);
    } else if (/\\.(jpg|jpeg)$/i.test(item)) {
      convertJpgToPng(fp);
    }
  }
}

walkDir(imgDir);
setTimeout(() => {
  console.log('');
  console.log('Summary:');
  console.log('  PNG compressed (in-place): ' + results.pngCompressed);
  console.log('  JPG→PNG converted: ' + results.jpgConverted);
  console.log('  Skipped (already optimal): ' + results.skipped);
  console.log('  Failed: ' + results.failed);
}, 8000);
" 2>&1 || warn "Sharp library error."

# --------------------------------------------------------------------------
# STEP 4: Hitung ukuran setelah kompresi
# --------------------------------------------------------------------------
log "STEP 4/4 — Menghitung hasil kompresi..."

PNG_AFTER=$(find "${IMG_DIR}" -type f -name "*.png" | wc -l)
JPG_AFTER=$(find "${IMG_DIR}" -type f \( -name "*.jpg" -o -name "*.jpeg" \) | wc -l)
TOTAL_AFTER=$(du -sh "${IMG_DIR}" 2>/dev/null | cut -f1 || echo "N/A")

echo ""
ok "Kompresi selesai!"
log "PNG: ${PNG_AFTER} file | JPG: ${JPG_AFTER} file"
log "Ukuran total: ${TOTAL_BEFORE} → ${TOTAL_AFTER}"
echo ""
log "Catatan:"
log "  - Semua gambar dalam format PNG (lossless, compression level 9)"
log "  - File JPG asli dihapus setelah konversi ke PNG"
log "  - TIDAK ada file .webp — format tetap PNG untuk semua aset"
log "  - Prerequisites: Node.js >= 20 + npm install sharp --save-dev"
echo ""
