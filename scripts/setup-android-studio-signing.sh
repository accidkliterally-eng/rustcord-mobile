#!/usr/bin/env bash
set -euo pipefail

# Writes a gitignored src-tauri/gen/android/keystore.properties pointing to
# the persistent PKCS12 release keystore stored outside the repository so
# local Android Studio / Gradle release builds match GitHub Actions signatures.

SIGNING_DIR="${HOME}/.rustcord-signing"
KEYSTORE_PATH="${SIGNING_DIR}/release.keystore"
CREDS_FILE="${SIGNING_DIR}/credentials.txt"
TARGET_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/src-tauri/gen/android"
OUT_FILE="${TARGET_DIR}/keystore.properties"

if [[ ! -f "${KEYSTORE_PATH}" ]]; then
  echo "ERROR: Persistent keystore not found at ${KEYSTORE_PATH}" >&2
  exit 1
fi

if [[ ! -f "${CREDS_FILE}" ]]; then
  echo "ERROR: Credentials file not found at ${CREDS_FILE}" >&2
  exit 1
fi

# shellcheck disable=SC1090
source "${CREDS_FILE}"

: "${ANDROID_KEY_ALIAS:?ANDROID_KEY_ALIAS missing in credentials.txt}"
: "${ANDROID_KEYSTORE_PASSWORD:?ANDROID_KEYSTORE_PASSWORD missing in credentials.txt}"
: "${ANDROID_KEY_PASSWORD:?ANDROID_KEY_PASSWORD missing in credentials.txt}"

mkdir -p "${TARGET_DIR}"

cat > "${OUT_FILE}" <<EOF
storeFile=${KEYSTORE_PATH}
storePassword=${ANDROID_KEYSTORE_PASSWORD}
keyAlias=${ANDROID_KEY_ALIAS}
keyPassword=${ANDROID_KEY_PASSWORD}
EOF

chmod 600 "${OUT_FILE}"
echo "Wrote ${OUT_FILE} pointing to ${KEYSTORE_PATH} (alias: ${ANDROID_KEY_ALIAS})."
