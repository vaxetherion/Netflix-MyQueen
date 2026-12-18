#!/usr/bin/env bash
# ============================================================================
# SECURITY CLEAN SCRIPT — Purge Malicious Artifacts & Rebuild Dependencies
# Project: Netflix-MyQueen
# Date: 2026-08-19
# Usage: bash scripts/security-clean.sh
# ============================================================================
#
# Script ini menghapus SEMUA artefak berpotensi terinfeksi:
#   - node_modules (seluruh dependency tree)
#   - Lockfiles (package-lock.json, yarn.lock, pnpm-lock.yaml)
#   - Cache NPM / Yarn / PNPM global & lokal
#   - Artefak build (dist, .cache, build, out, .next)
#   - File log & temp
#
# Script ini IDEMPOTENT — aman dijalankan berulang kali.
# ============================================================================

set -euo pipefail

# Warna untuk output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

log()   { echo -e "${CYAN}[INFO]${NC} $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC} $1"; }
ok()    { echo -e "${GREEN}[OK]${NC} $1"; }
err()   { echo -e "${RED}[ERROR]${NC} $1"; }

echo ""
echo "=============================================="
echo "  SECURITY CLEAN — Netflix-MyQueen Project"
echo "=============================================="
echo ""
log "Project root: ${PROJECT_ROOT}"
echo ""

# --------------------------------------------------------------------------
# STEP 1: Hapus node_modules
# --------------------------------------------------------------------------
log "STEP 1/6 — Menghapus node_modules..."
if [ -d "${PROJECT_ROOT}/node_modules" ]; then
  rm -rf "${PROJECT_ROOT}/node_modules"
  ok "node_modules berhasil dihapus."
else
  warn "node_modules tidak ditemukan (sudah bersih)."
fi

# --------------------------------------------------------------------------
# STEP 2: Hapus Lockfiles
# --------------------------------------------------------------------------
log "STEP 2/6 — Menghapus lockfiles..."
LOCKFILES=(
  "package-lock.json"
  "yarn.lock"
  "pnpm-lock.yaml"
  "npm-shrinkwrap.json"
)
for lf in "${LOCKFILES[@]}"; do
  if [ -f "${PROJECT_ROOT}/${lf}" ]; then
    rm -f "${PROJECT_ROOT}/${lf}"
    ok "  Dihapus: ${lf}"
  else
    warn "  Tidak ditemukan: ${lf}"
  fi
done

# --------------------------------------------------------------------------
# STEP 3: Bersihkan Cache NPM / Yarn / PNPM
# --------------------------------------------------------------------------
log "STEP 3/6 — Membersihkan cache package manager..."

# NPM cache
if command -v npm &> /dev/null; then
  npm cache clean --force 2>/dev/null || true
  ok "  NPM cache dibersihkan."
else
  warn "  npm tidak ditemukan."
fi

# Yarn cache
if command -v yarn &> /dev/null; then
  yarn cache clean 2>/dev/null || true
  ok "  Yarn cache dibersihkan."
else
  warn "  yarn tidak ditemukan."
fi

# PNPM store
if command -v pnpm &> /dev/null; then
  pnpm store prune 2>/dev/null || true
  ok "  PNPM store dipangkas."
else
  warn "  pnpm tidak ditemukan."
fi

# Hapus cache NPM lokal proyek
if [ -d "${PROJECT_ROOT}/.npm" ]; then
  rm -rf "${PROJECT_ROOT}/.npm"
  ok "  .npm lokal proyek dihapus."
fi

# --------------------------------------------------------------------------
# STEP 4: Hapus Artefak Build
# --------------------------------------------------------------------------
log "STEP 4/6 — Menghapus artefak build & cache..."
BUILD_DIRS=(
  "dist"
  ".cache"
  "build"
  "out"
  ".next"
  ".nuxt"
  ".output"
  ".turbo"
  ".parcel-cache"
  "coverage"
  ".coverage"
)
for dir in "${BUILD_DIRS[@]}"; do
  if [ -d "${PROJECT_ROOT}/${dir}" ]; then
    rm -rf "${PROJECT_ROOT}/${dir}"
    ok "  Dihapus: ${dir}/"
  fi
done

# --------------------------------------------------------------------------
# STEP 5: Hapus File Log & Temp
# --------------------------------------------------------------------------
log "STEP 5/6 — Menghapus file log & temp..."
find "${PROJECT_ROOT}" -maxdepth 3 -name "*.log" -type f -delete 2>/dev/null || true
find "${PROJECT_ROOT}" -maxdepth 3 -name "*.tmp" -type f -delete 2>/dev/null || true
find "${PROJECT_ROOT}" -maxdepth 3 -name "*.temp" -type f -delete 2>/dev/null || true
find "${PROJECT_ROOT}" -maxdepth 3 -name ".DS_Store" -type f -delete 2>/dev/null || true
find "${PROJECT_ROOT}" -maxdepth 3 -name "Thumbs.db" -type f -delete 2>/dev/null || true
ok "File log & temp dibersihkan."

# --------------------------------------------------------------------------
# STEP 6: Install Ulang Dependencies Bersih
# --------------------------------------------------------------------------
log "STEP 6/6 — Install ulang dependencies..."
cd "${PROJECT_ROOT}"

if command -v npm &> /dev/null; then
  npm install
  ok "Dependencies berhasil diinstall ulang via npm."
else
  err "npm tidak ditemukan! Install dependencies secara manual."
fi

echo ""
echo "=============================================="
echo "  PEMBERSIHAN SELESAI ✅"
echo "=============================================="
echo ""
log "Hasil pembersihan:"
log "  - node_modules: fresh install"
log "  - lockfiles: regenerated"
log "  - cache: cleared"
log "  - build artifacts: removed"
log ""
log "Langkah selanjutnya:"
log "  1. Jalankan: bash scripts/git-sanitize.sh"
log "  2. Jalankan: bash scripts/security-audit.sh"
log "  3. Jalankan: npm run build:css"
log "  4. Jalankan: npx playwright test"
echo ""
