#!/bin/bash
# Builds the Management app (Release: JS bundled, production API) and installs it on the iPhone connected by cable.
# Needs: Xcode signed in to an Apple account (Settings → Accounts), the phone paired with Developer Mode on.
# Optional: TEAM_ID=<team> to pick the signing team; DEVICE=<udid> to pick the phone; CONFIG=Debug for a Metro build.
set -euo pipefail
cd "$(dirname "$0")/../ios"
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
CONFIG="${CONFIG:-Release}"
DERIVED="${DERIVED:-$PWD/build/device}"

DEVICE="${DEVICE:-$(xcrun devicectl list devices 2>/dev/null | awk '/physical/ && (/available/ || /connected/) {for (i=1;i<=NF;i++) if ($i ~ /^[0-9A-F]{8}-[0-9A-F]{16}$/) print $i}' | head -1)}"
[ -n "$DEVICE" ] || { echo "No iPhone found. Plug it in, unlock it and tap Trust."; exit 1; }

TEAM_ID="${TEAM_ID:-$(defaults read com.apple.dt.Xcode IDEProvisioningTeamByIdentifier 2>/dev/null | awk -F'"' '/teamID/ {print $2; exit}' || true)}"
[ -n "$TEAM_ID" ] || TEAM_ID="$(defaults read com.apple.dt.Xcode IDEProvisioningTeamByIdentifier 2>/dev/null | awk '/teamID/ {gsub(/[;" ]/, "", $3); print $3; exit}' || true)"
[ -n "$TEAM_ID" ] || { echo "No signing team. In Xcode: Settings → Accounts → + → Apple Account, then run this again (or set TEAM_ID)."; exit 1; }

[ -d Pods ] || pod install
echo "Building ${CONFIG} for ${DEVICE} with team ${TEAM_ID}..."
xcodebuild -workspace ArcadiaManagement.xcworkspace -scheme ArcadiaManagement -configuration "$CONFIG" \
  -destination "id=$DEVICE" -derivedDataPath "$DERIVED" -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="$TEAM_ID" CODE_SIGN_STYLE=Automatic build | grep -E "error:|warning: .*signing|BUILD (SUCCEEDED|FAILED)" || true

APP="$DERIVED/Build/Products/$CONFIG-iphoneos/ArcadiaManagement.app"
[ -d "$APP" ] || { echo "Build failed: see the xcodebuild output above."; exit 1; }
xcrun devicectl device install app --device "$DEVICE" "$APP"
xcrun devicectl device process launch --device "$DEVICE" ro.callantis.arcadia.management || echo "Installed. If iOS says the developer is not trusted: Settings → General → VPN & Device Management → trust your Apple account, then open Arcadia Management."
