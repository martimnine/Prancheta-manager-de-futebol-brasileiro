#!/usr/bin/env bash
# Assina o APK de release com a chave fixa do Prancheta.
#
#   scripts/assinar-apk.sh conferir
#   scripts/assinar-apk.sh assinar <apk-sem-assinatura> <apk-final>
#
# Lê do ambiente ANDROID_KEYSTORE_BASE64 (keystore PKCS12 em Base64) e
# ANDROID_KEYSTORE_PASSWORD. A senha só é passada às ferramentas por variável de
# ambiente, nunca por argumento, e a saída delas não vai para o log.
set -euo pipefail
umask 077

readonly KEY_ALIAS=prancheta
readonly WORK_DIR="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/prancheta-assinatura"
readonly KEYSTORE="$WORK_DIR/chave.p12"

fail() {
  echo "::error title=Assinatura do APK::$1" >&2
  exit 1
}

cleanup() { rm -rf "$WORK_DIR"; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

require_secrets() {
  local missing=()
  [[ -n "${ANDROID_KEYSTORE_BASE64:-}" ]] || missing+=(ANDROID_KEYSTORE_BASE64)
  [[ -n "${ANDROID_KEYSTORE_PASSWORD:-}" ]] || missing+=(ANDROID_KEYSTORE_PASSWORD)
  if ((${#missing[@]})); then
    fail "Falta cadastrar no GitHub (Settings > Secrets and variables > Actions): ${missing[*]}. O APK não foi gerado, porque uma chave nova impediria atualizar o jogo já instalado."
  fi
}

format_fingerprint() { tr 'a-f' 'A-F' | sed 's/../&:/g; s/:$//'; }

load_keystore() {
  rm -rf "$WORK_DIR"
  mkdir -p "$WORK_DIR"
  printf '%s' "$ANDROID_KEYSTORE_BASE64" | tr -d '[:space:]' | base64 -d >"$KEYSTORE" 2>/dev/null ||
    fail "ANDROID_KEYSTORE_BASE64 não é um texto Base64 válido. Copie a chave de novo e atualize o segredo."
  keytool -list -keystore "$KEYSTORE" -storepass:env ANDROID_KEYSTORE_PASSWORD >/dev/null 2>&1 ||
    fail "Não foi possível abrir a chave. Confira se ANDROID_KEYSTORE_PASSWORD é a senha dela e se ANDROID_KEYSTORE_BASE64 foi copiado inteiro."
  keytool -exportcert -alias "$KEY_ALIAS" -keystore "$KEYSTORE" \
    -storepass:env ANDROID_KEYSTORE_PASSWORD -file "$WORK_DIR/cert.der" >/dev/null 2>&1 ||
    fail "A chave não tem o alias '$KEY_ALIAS'."
  KEY_FINGERPRINT=$(sha256sum "$WORK_DIR/cert.der" | cut -d' ' -f1 | format_fingerprint)
}

find_build_tools() {
  local sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
  [[ -n "$sdk" ]] || fail "ANDROID_HOME não está definido."
  BUILD_TOOLS="$sdk/build-tools/${ANDROID_BUILD_TOOLS_VERSION:-37.0.0}"
  [[ -x "$BUILD_TOOLS/apksigner" ]] || fail "apksigner não encontrado em $BUILD_TOOLS."
}

sign_apk() {
  local input=$1 output=$2 signer_count apk_fingerprint
  [[ -f "$input" ]] || fail "APK sem assinatura não encontrado: $input"

  "$BUILD_TOOLS/zipalign" -f -P 16 4 "$input" "$WORK_DIR/alinhado.apk" >/dev/null ||
    fail "Falha ao alinhar o APK."
  "$BUILD_TOOLS/apksigner" sign \
    --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" \
    --ks-pass env:ANDROID_KEYSTORE_PASSWORD --key-pass env:ANDROID_KEYSTORE_PASSWORD \
    --v4-signing-enabled false \
    --out "$WORK_DIR/assinado.apk" "$WORK_DIR/alinhado.apk" >/dev/null 2>&1 ||
    fail "O apksigner não conseguiu assinar o APK com essa chave."

  "$BUILD_TOOLS/apksigner" verify --print-certs "$WORK_DIR/assinado.apk" >"$WORK_DIR/verificacao.txt" 2>/dev/null ||
    fail "A assinatura do APK pronto não é válida."
  signer_count=$(grep -c 'certificate SHA-256 digest:' "$WORK_DIR/verificacao.txt" || true)
  apk_fingerprint=$(sed -n 's/.*certificate SHA-256 digest: *//p' "$WORK_DIR/verificacao.txt" | format_fingerprint)
  [[ "$signer_count" == 1 && "$apk_fingerprint" == "$KEY_FINGERPRINT" ]] ||
    fail "O certificado do APK pronto não é o da chave cadastrada."

  mkdir -p "$(dirname "$output")"
  install -m 644 "$WORK_DIR/assinado.apk" "$output"
  echo "Certificado do APK (SHA-256): $apk_fingerprint"
  if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    printf 'Certificado do APK (SHA-256): %s\n' "$apk_fingerprint" >>"$GITHUB_STEP_SUMMARY"
  fi
}

case "${1:-}" in
  conferir)
    [[ $# == 1 ]] || fail "Uso: $0 conferir"
    require_secrets
    load_keystore
    echo "Chave de assinatura conferida."
    ;;
  assinar)
    [[ $# == 3 ]] || fail "Uso: $0 assinar <apk-sem-assinatura> <apk-final>"
    require_secrets
    find_build_tools
    load_keystore
    sign_apk "$2" "$3"
    ;;
  *)
    fail "Uso: $0 conferir | assinar <apk-sem-assinatura> <apk-final>"
    ;;
esac
