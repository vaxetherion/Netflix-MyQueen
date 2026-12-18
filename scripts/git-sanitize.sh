#!/usr/bin/env bash
# ============================================================================
# GIT SANITIZE — Rewrite Git Identity to vaxetherion
# Project: Netflix-MyQueen
# Date: 2026-08-19
# Usage: bash scripts/git-sanitize.sh
# ============================================================================
#
# Script ini melakukan:
#   1. Setel identitas Git global & lokal ke vaxetherion
#   2. Tulis ulang SELURUH histori commit agar menggunakan identitas tunggal
#   3. Verifikasi hasil sanitasi
#
# PERINGATAN: Script ini menggunakan git filter-branch (destructive operation)
# pada histori commit. Pastikan sudah backup atau push ke remote sebelum
# menjalankan script ini.
# ============================================================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CORRECT_NAME="vaxetherion"
CORRECT_EMAIL="roufprivate@gmail.com"

log()   { echo -e "${CYAN}[INFO]${NC} $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC} $1"; }
ok()    { echo -e "${GREEN}[OK]${NC} $1"; }
err()   { echo -e "${RED}[ERROR]${NC} $1"; }

echo ""
echo "=============================================="
echo "  GIT IDENTITY SANITIZATION"
echo "=============================================="
echo ""

# --------------------------------------------------------------------------
# STEP 1: Setel identitas Git global
# --------------------------------------------------------------------------
log "STEP 1/4 — Menyetel identitas Git global..."
git config --global user.name "${CORRECT_NAME}"
git config --global user.email "${CORRECT_EMAIL}"
ok "Git global: ${CORRECT_NAME} <${CORRECT_EMAIL}>"

# --------------------------------------------------------------------------
# STEP 2: Setel identitas Git lokal (proyek ini)
# --------------------------------------------------------------------------
log "STEP 2/4 — Menyetel identitas Git lokal..."
cd "${PROJECT_ROOT}"
git config user.name "${CORRECT_NAME}"
git config user.email "${CORRECT_EMAIL}"
ok "Git lokal: ${CORRECT_NAME} <${CORRECT_EMAIL}>"

# --------------------------------------------------------------------------
# STEP 3: Verifikasi identitas saat ini di config
# --------------------------------------------------------------------------
log "STEP 3/4 — Verifikasi identitas Git..."
CURRENT_NAME=$(git config user.name)
CURRENT_EMAIL=$(git config user.email)

if [ "${CURRENT_NAME}" = "${CORRECT_NAME}" ] && [ "${CURRENT_EMAIL}" = "${CORRECT_EMAIL}" ]; then
  ok "Identitas Git sudah benar: ${CURRENT_NAME} <${CURRENT_EMAIL}>"
else
  err "Identitas Git tidak cocok! Name=${CURRENT_NAME}, Email=${CURRENT_EMAIL}"
  exit 1
fi

# --------------------------------------------------------------------------
# STEP 4: Tulis ulang seluruh histori commit
# --------------------------------------------------------------------------
log "STEP 4/4 — Menulis ulang histori commit..."
echo ""
warn "PERINGATAN: Operasi ini akan mengubah SEMUA commit hash!"
warn "Semua commit akan di-rewrite agar author = ${CORRECT_NAME} <${CORRECT_EMAIL}>"
warn ""
warn "Tekan Ctrl+C untuk membatalkan, atau tunggu 5 detik untuk melanjutkan..."
sleep 5

# Gunakan git filter-branch untuk rewrite author di seluruh histori
git filter-branch -f --env-filter '
  export GIT_AUTHOR_NAME="'"${CORRECT_NAME}"'"
  export GIT_AUTHOR_EMAIL="'"${CORRECT_EMAIL}"'"
  export GIT_COMMITTER_NAME="'"${CORRECT_NAME}"'"
  export GIT_COMMITTER_EMAIL="'"${CORRECT_EMAIL}"'"
' -- --all

ok "Histori commit berhasil di-rewrite!"

# --------------------------------------------------------------------------
# STEP 5: Verifikasi hasil
# --------------------------------------------------------------------------
echo ""
log "Verifikasi hasil sanitasi:"
echo ""
echo "  Semua author commits:"
git log --all --format='%an <%ae>' | sort -u
echo ""

UNIQUE_AUTHORS=$(git log --all --format='%an' | sort -u | wc -l)
if [ "${UNIQUE_AUTHORS}" -eq 1 ]; then
  ok "Hanya 1 author yang tersisa — sanitasi berhasil!"
else
  warn "Masih ada ${UNIQUE_AUTHORS} author berbeda. Perlu pengecekan manual."
fi

echo ""
echo "=============================================="
echo "  GIT SANITIZATION SELESAI ✅"
echo "=============================================="
echo ""
log "Langkah selanjutnya:"
log "  1. git add -A && git commit -m 'chore: sanitize git identity'"
log "  2. git push --force-with-lease origin main (HATI-HATI!)"
echo ""
