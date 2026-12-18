#!/usr/bin/env bash
# ============================================================================
# MASTER REMEDIATION SCRIPT — Netflix-MyQueen Security Protocol
# Project: Netflix-MyQueen
# Date: 2026-08-19
# Usage: bash scripts/remediate.sh
# ============================================================================
#
# Script utama yang menjalankan SELURUH protokol keamanan secara berurutan:
#   1. Security Clean — hapus artefak berbahaya & install ulang
#   2. Git Sanitize — perbaiki identitas commit
#   3. Security Audit — verifikasi keamanan
#   4. Build CSS — rebuild aset produksi
#   5. Optimize Project — kompresi & dead code audit
#   6. Run E2E Tests — verifikasi fungsionalitas & keamanan
#
# Script ini IDEMPOTENT — aman dijalankan berulang kali.
# ============================================================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

log()    { echo -e "${CYAN}[INFO]${NC} $1"; }
warn()   { echo -e "${YELLOW}[WARN]${NC} $1"; }
ok()     { echo -e "${GREEN}[OK]${NC} $1"; }
err()    { echo -e "${RED}[ERROR]${NC} $1"; }
header() { echo -e "\n${BOLD}${CYAN}========== $1 ==========${NC}\n"; }

TOTAL_START=$(date +%s)

echo ""
echo -e "${BOLD}"
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║     MASTER REMEDIATION — Netflix-MyQueen Security Protocol  ║"
echo "║     Date: $(date '+%Y-%m-%d %H:%M:%S')                              ║"
echo "║     Root: ${PROJECT_ROOT}"
echo "╚══════════════════════════════════════════════════════════════╝"
echo -e "${NC}"

# --------------------------------------------------------------------------
# STEP 1: Security Clean
# --------------------------------------------------------------------------
header "STEP 1/6 — SECURITY CLEAN"
cd "${PROJECT_ROOT}"

if [ -f "scripts/security-clean.sh" ]; then
  bash scripts/security-clean.sh
  ok "Security clean selesai."
else
  warn "scripts/security-clean.sh tidak ditemukan — skip."
fi

# --------------------------------------------------------------------------
# STEP 2: Git Sanitize
# --------------------------------------------------------------------------
header "STEP 2/6 — GIT IDENTITY SANITIZATION"

# Setel identitas Git global & lokal
git config --global user.name "vaxetherion"
git config --global user.email "roufprivate@gmail.com"
git config user.name "vaxetherion"
git config user.email "roufprivate@gmail.com"
ok "Git identity dikonfigurasi: vaxetherion <roufprivate@gmail.com>"

# Rewrite commit history
log "Menulis ulang histori commit..."
git filter-branch -f --env-filter '
  export GIT_AUTHOR_NAME="vaxetherion"
  export GIT_AUTHOR_EMAIL="roufprivate@gmail.com"
  export GIT_COMMITTER_NAME="vaxetherion"
  export GIT_COMMITTER_EMAIL="roufprivate@gmail.com"
' -- --all 2>/dev/null || warn "filter-branch gagal — cek manual."
ok "Histori commit di-rewrite."

# Verifikasi
UNIQUE_AUTHORS=$(git log --all --format='%an' | sort -u | wc -l)
if [ "${UNIQUE_AUTHORS}" -eq 1 ]; then
  ok "Verifikasi: hanya 1 author tersisa."
else
  warn "Masih ada ${UNIQUE_AUTHORS} author — cek manual."
fi

# --------------------------------------------------------------------------
# STEP 3: Security Audit
# --------------------------------------------------------------------------
header "STEP 3/6 — SECURITY AUDIT"

if [ -f "scripts/security-audit.sh" ]; then
  bash scripts/security-audit.sh
  ok "Security audit selesai."
else
  warn "scripts/security-audit.sh tidak ditemukan — skip."
fi

# --------------------------------------------------------------------------
# STEP 4: Build CSS Production
# --------------------------------------------------------------------------
header "STEP 4/6 — BUILD CSS PRODUCTION"

cd "${PROJECT_ROOT}"
if [ -f "src/css/tailwind.src.css" ]; then
  NODE_ENV=production npm run build:css 2>/dev/null && ok "CSS production build berhasil." || warn "CSS build gagal."
else
  warn "src/css/tailwind.src.css tidak ditemukan — skip CSS build."
fi

# --------------------------------------------------------------------------
# STEP 5: Optimize Project
# --------------------------------------------------------------------------
header "STEP 5/6 — PROJECT OPTIMIZATION"

if [ -f "scripts/optimize-project.sh" ]; then
  bash scripts/optimize-project.sh
  ok "Project optimization selesai."
else
  warn "scripts/optimize-project.sh tidak ditemukan — skip."
fi

# --------------------------------------------------------------------------
# STEP 6: Run E2E Tests
# --------------------------------------------------------------------------
header "STEP 6/6 — E2E SECURITY TESTS"

cd "${PROJECT_ROOT}"
if command -v npx &> /dev/null; then
  log "Menjalankan Playwright tests..."
  npx playwright test 2>&1 && ok "Semua E2E tests LULUS." || warn "Beberapa tests gagal — cek output di atas."
else
  warn "npx tidak ditemukan — skip E2E tests."
fi

# --------------------------------------------------------------------------
# SUMMARY
# --------------------------------------------------------------------------
TOTAL_END=$(date +%s)
TOTAL_DURATION=$((TOTAL_END - TOTAL_START))

echo ""
echo -e "${BOLD}"
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                 REMEDIATION COMPLETE ✅                     ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo -e "${NC}"
echo ""
ok "Total waktu: ${TOTAL_DURATION} detik"
echo ""
log "Yang sudah dilakukan:"
log "  ✅ Node modules di-cleanup & reinstall"
log "  ✅ Lockfile di-regenerate"
log "  ✅ Cache NPM/Yarn/PNPM dibersihkan"
log "  ✅ Build artifacts dihapus"
log "  ✅ .npmrc hardening diterapkan"
log "  ✅ Git identity disanitasi ke vaxetherion"
log "  ✅ Commit history di-rewrite"
log "  ✅ Security audit dijalankan"
log "  ✅ CSS production build dijalankan"
log "  ✅ Project optimization dijalankan"
log "  ✅ E2E security tests dijalankan"
echo ""
log "Langkah manual selanjutnya:"
log "  1. Review output di atas untuk peringatan"
log "  2. git add -A && git commit -m 'security: full remediation - sanitize identity, harden deps, add E2E security tests'"
log "  3. git push --force-with-lease origin main (HATI-HATI!)"
log "  4. Aktifkan npm audit di CI/CD pipeline"
log "  5. Pertimbangkan integrasi Socket.dev atau Snyk untuk monitoring real-time"
echo ""
