#!/usr/bin/env bash
set -euo pipefail

# Deploys this component (Harper config + schema + resources.js + the built
# Vite site in web/dist) to the hosted Harper. Used two ways:
#   • locally:  ./deploy.sh          (prompts for the Harper password)
#   • from CI:  .github/workflows/deploy.yml sets HARPER_PW from GitHub
#               secrets and runs this same script, so there is exactly one
#               deploy recipe.
#
# Optional env:
#   HARPER_PW    Harper password (skips the interactive prompt)
#   HARPER_USER  Harper username         (default: HDB_ADMIN)
#   TARGET_URL   operations API endpoint (default: the hosted Harper below)

# --- edit these if needed ---
PROJECT="bailey"                                              # MUST match the component name already deployed
TARGET="${TARGET_URL:-https://bailey.portfolio.harperfabric.com:9925}"  # operations API endpoint
USERNAME="${HARPER_USER:-HDB_ADMIN}"
PUBLIC_URL="https://bailey.portfolio.harperfabric.com"         # verified after the deploy
# ----------------------------

cd "$(dirname "$0")"

echo "Building the web client (web/dist) ..."
# build:seo = vite build + scripts/prerender.mjs, which writes a real HTML file
# per route (so link previews and non-JS crawlers see the right title/description)
# and regenerates dist/sitemap.xml from the routes that actually exist.
npm --prefix web run build:seo

if [[ ! -f web/dist/index.html ]]; then
  echo "ERROR: web/dist/index.html is missing after the build." >&2
  exit 1
fi

# Vite fingerprints its entry bundle (assets/index-<hash>.js) and index.html
# references it by name, so that filename is a per-build stamp we can look for
# in the served HTML afterwards to prove the deploy actually landed.
STAMP="$(grep -o 'assets/index-[A-Za-z0-9_-]*\.js' web/dist/index.html | head -1)"
if [[ -z "$STAMP" ]]; then
  echo "ERROR: could not find the hashed entry bundle in web/dist/index.html." >&2
  exit 1
fi
echo "Build stamp: $STAMP"

# Harper packages the WHOLE directory when you omit `package=`, and it ignores
# .gitignore, so deploying from the repo root would upload node_modules and
# web/node_modules along with it. Instead, stage ONLY the component files into
# a temp dir and deploy that. The staged package.json declares no dependencies
# so the server doesn't try to install the harper CLI (a dev-only tool here)
# onto itself.
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

cp config.yaml schema.graphql resources.js "$STAGE"/
mkdir -p "$STAGE/web"
cp -R web/dist "$STAGE/web/dist"
cat > "$STAGE/package.json" <<'JSON'
{
  "name": "portfolio",
  "version": "1.0.0",
  "type": "module",
  "main": "resources.js",
  "dependencies": {}
}
JSON

echo
echo "Staged component contents:"
du -sh "$STAGE"
echo

if [[ -z "${HARPER_PW:-}" ]]; then
  # Only prompt when a human is attached — in CI an empty HARPER_PW means the
  # secret is missing/misnamed, and prompting would hang the job until timeout.
  if [[ ! -t 0 ]]; then
    echo "ERROR: HARPER_PW is empty and there's no TTY to prompt on." >&2
    echo "       Set the HARPER_PASSWORD repo secret (see .github/workflows/deploy.yml)." >&2
    exit 1
  fi
  read -s -p "Harper password for $USERNAME: " HARPER_PW
  echo
fi

echo "Deploying '$PROJECT' to $TARGET ..."
cd "$STAGE"
harper deploy \
  project="$PROJECT" \
  target="$TARGET" \
  username="$USERNAME" \
  password="$HARPER_PW" \
  restart=rolling \
  replicated=true
cd - >/dev/null

# Confirm the public entry point is actually serving THIS build before calling
# the deploy good — a rolling restart can report success while a node keeps
# serving the previous component.
echo
echo "Verifying deployment (expecting $STAMP) ..."

check_endpoint() {
  local url="$1"
  local served
  for attempt in 1 2 3 4 5 6 7 8; do
    served="$(curl -fsS --max-time 10 "$url/" 2>/dev/null || true)"
    if [[ "$served" == *"$STAMP"* ]]; then
      echo "  OK   $url"
      return 0
    fi
    sleep 5
  done
  echo "  FAIL $url — did not serve $STAMP within the retry window." >&2
  echo "       That node did not take the deploy (stale component or broken replication)." >&2
  return 1
}

check_endpoint "$PUBLIC_URL"

# Add the custom domain here once Fabric finishes verifying it and issues a
# certificate — until then the TLS handshake fails and this check would too:
# check_endpoint "https://www.baileydunning.com"

echo "Deploy verified."
