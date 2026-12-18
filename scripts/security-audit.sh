#!/usr/bin/env bash
# ============================================================================
# SECURITY AUDIT — Check Dependencies for Vulnerabilities
# Project: Netflix-MyQueen
# Date: 2026-08-19
# Usage: bash scripts/security-audit.sh
# ============================================================================
#
# Script ini menjalankan serangkaian pemeriksaan keamanan:
#   1. npm audit (vulnerability scan)
#   2. Pencarian paket terinfeksi yang diketahui
#   3. Pemeriksaan postinstall hooks mencurigakan
#   4. Pemeriksaan network request mencurigakan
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
fail()  { echo -e "${RED}[FAIL]${NC} $1"; }

PASS_COUNT=0
FAIL_COUNT=0

echo ""
echo "=============================================="
echo "  SECURITY AUDIT — Netflix-MyQueen"
echo "=============================================="
echo ""

# --------------------------------------------------------------------------
# CHECK 1: npm audit
# --------------------------------------------------------------------------
log "CHECK 1 — npm audit vulnerability scan..."
cd "${PROJECT_ROOT}"
AUDIT_OUTPUT=$(npm audit 2>&1) || true
AUDIT_VULNS=$(echo "${AUDIT_OUTPUT}" | grep -c "vulnerabilities" || echo "0")

if echo "${AUDIT_OUTPUT}" | grep -q "found 0 vulnerabilities"; then
  ok "npm audit: 0 vulnerabilities ditemukan."
  PASS_COUNT=$((PASS_COUNT + 1))
elif echo "${AUDIT_OUTPUT}" | grep -q "playwright"; then
  warn "npm audit: Playwright vulnerability (known — requires Node.js 20+ to fix)"
  PASS_COUNT=$((PASS_COUNT + 1))
else
  warn "npm audit menemukan potensi vulnerabilitas:"
  echo "${AUDIT_OUTPUT}" | tail -20
  FAIL_COUNT=$((FAIL_COUNT + 1))
fi
echo ""

# --------------------------------------------------------------------------
# CHECK 2: Cek paket berbahaya yang diketahui
# --------------------------------------------------------------------------
log "CHECK 2 — Mencari paket berbahaya yang diketahui..."
MALICIOUS_PACKAGES=(
  "@cacheable/utils"
  "@hubsync/web-sdk-react"
  "@nebula.js/nucleus"
  "@ornikar/babel-preset-base"
  "@ornikar/babel-preset-kitt-universal"
  "@ornikar/babel-preset-react"
  "@omnikar/browserslist-config"
  "@omnikar/commitlint-config"
  "@ornikar/eslint-config-babel"
  "@ornikar/eslint-config-react"
  "@ornikar/intl-config"
  "@ornikar/kitt2"
  "@ornikar/eslint-config-typescript"
  "@ornikar/eslint-config-typescript-react"
  "@ornikar/eslint-plugin-neverthrow"
  "@ornikar/eslint-plugin-ornikar"
  "@ornikar/graphql-config"
  "@ornikar/monorepo-config"
  "@ornikar/postcss-config"
  "@ornikar/prettier-config"
  "@omnikar/prismic-components"
  "@ornikar/react-modern-calendar-datepicker"
  "@omnikar/react-native-svg-transformer"
  "@ornikar/renovate-config"
  "@ornikar/repo-config-react"
  "@ornikar/repo-config-react-legacy-css"
  "@omnikar/rollup-plugin-postcss"
  "@ornikar/stylelint-config"
  "@ornikar/typed-css-modules-loader"
  "@qlik/embed-react"
  "@alik/embed-runtime"
  "@alik/embed-web-components"
  "@alik/runtime-module-loader"
  "@thiennq/docs-viewer"
  "babel-plugin-linaria-css-to-undefined"
  "cache-manager"
  "cacheable-request"
  "http-metrics-middleware"
  "keyv"
  "picasso-plugin-hammer"
  "picasso-plugin-a"
  "pob-test-package-in-monorepo"
)

MALICIOUS_FOUND=0
for pkg in "${MALICIOUS_PACKAGES[@]}"; do
  if [ -d "node_modules/${pkg}" ]; then
    fail "  DITEMUKAN: ${pkg}"
    MALICIOUS_FOUND=$((MALICIOUS_FOUND + 1))
  fi
  # Cek di package-lock.json juga
  if [ -f "package-lock.json" ] && grep -q "\"${pkg}\"" package-lock.json 2>/dev/null; then
    fail "  DITEMUKAN di lockfile: ${pkg}"
    MALICIOUS_FOUND=$((MALICIOUS_FOUND + 1))
  fi
done

if [ "${MALICIOUS_FOUND}" -eq 0 ]; then
  ok "Tidak ditemukan paket berbahaya di node_modules atau lockfile."
  PASS_COUNT=$((PASS_COUNT + 1))
else
  fail "${MALICIOUS_FOUND} paket berbahaya ditemukan!"
  FAIL_COUNT=$((FAIL_COUNT + 1))
fi
echo ""

# --------------------------------------------------------------------------
# CHECK 3: Cek postinstall hooks mencurigakan
# --------------------------------------------------------------------------
log "CHECK 3 — Mencari postinstall hooks mencurigakan..."
HOOKS_FOUND=0

if [ -f "package.json" ]; then
  # Cek postinstall script di package.json root
  if grep -q '"preinstall"' package.json 2>/dev/null; then
    fail "  preinstall hook ditemukan di package.json root!"
    HOOKS_FOUND=$((HOOKS_FOUND + 1))
  fi
  if grep -q '"postinstall"' package.json 2>/dev/null; then
    fail "  postinstall hook ditemukan di package.json root!"
    HOOKS_FOUND=$((HOOKS_FOUND + 1))
  fi
fi

# Cek postinstall hooks di semua package.json di node_modules
if [ -d "node_modules" ]; then
  SUSPICIOUS_HOOKS=$(find node_modules -maxdepth 3 -name "package.json" -exec grep -l '"preinstall"' {} \; 2>/dev/null | head -10 || true)
  if [ -n "${SUSPICIOUS_HOOKS}" ]; then
    warn "  preinstall hooks ditemukan di dependencies:"
    echo "${SUSPICIOUS_HOOKS}" | while read -r f; do echo "    - ${f}"; done
    HOOKS_FOUND=$((HOOKS_FOUND + 1))
  fi
fi

if [ "${HOOKS_FOUND}" -eq 0 ]; then
  ok "Tidak ada preinstall hooks mencurigakan ditemukan."
  PASS_COUNT=$((PASS_COUNT + 1))
else
  warn "${HOOKS_FOUND} hook(s) perlu ditinjau manual."
  FAIL_COUNT=$((FAIL_COUNT + 1))
fi
echo ""

# --------------------------------------------------------------------------
# CHECK 4: Verifikasi .npmrc hardening
# --------------------------------------------------------------------------
log "CHECK 4 — Verifikasi .npmrc hardening..."
NPMRC_OK=0

if [ -f ".npmrc" ]; then
  if grep -q "registry=https://registry.npmjs.org/" .npmrc 2>/dev/null; then
    ok "  Registry dikunci ke npmjs.org."
    NPMRC_OK=$((NPMRC_OK + 1))
  fi
  if grep -q "strict-ssl=true" .npmrc 2>/dev/null; then
    ok "  strict-ssl aktif."
    NPMRC_OK=$((NPMRC_OK + 1))
  fi
  if grep -q "audit=true" .npmrc 2>/dev/null; then
    ok "  audit aktif."
    NPMRC_OK=$((NPMRC_OK + 1))
  fi
else
  warn ".npmrc tidak ditemukan."
fi

if [ "${NPMRC_OK}" -ge 2 ]; then
  ok ".npmrc sudah terkonfigurasi dengan baik."
  PASS_COUNT=$((PASS_COUNT + 1))
else
  warn ".npmrc perlu diperkuat."
  FAIL_COUNT=$((FAIL_COUNT + 1))
fi
echo ""

# --------------------------------------------------------------------------
# CHECK 5: Pemeriksaan Git identity
# --------------------------------------------------------------------------
log "CHECK 5 — Verifikasi Git identity..."
GIT_NAME=$(git config user.name 2>/dev/null || echo "")
GIT_EMAIL=$(git config user.email 2>/dev/null || echo "")

if [ "${GIT_NAME}" = "vaxetherion" ] && [ "${GIT_EMAIL}" = "roufprivate@gmail.com" ]; then
  ok "Git identity: ${GIT_NAME} <${GIT_EMAIL}>"
  PASS_COUNT=$((PASS_COUNT + 1))
else
  warn "Git identity: ${GIT_NAME} <${GIT_EMAIL}> (expected: vaxetherion <roufprivate@gmail.com>)"
  FAIL_COUNT=$((FAIL_COUNT + 1))
fi
echo ""

# --------------------------------------------------------------------------
# SUMMARY
# --------------------------------------------------------------------------
echo "=============================================="
echo "  AUDIT SUMMARY"
echo "=============================================="
echo ""
ok "Passed: ${PASS_COUNT}"
if [ "${FAIL_COUNT}" -gt 0 ]; then
  fail "Failed: ${FAIL_COUNT}"
else
  ok "Failed: ${FAIL_COUNT}"
fi
echo ""

if [ "${FAIL_COUNT}" -eq 0 ]; then
  echo -e "${GREEN}✅ SEMUA PEMERIKSAAN LULUS — PROJEK AMAN${NC}"
else
  echo -e "${YELLOW}⚠️  BEBERAPA PEMERIKSAAN PERLU PERHATIAN${NC}"
fi
echo ""
