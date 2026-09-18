#!/usr/bin/env bash

set -euo pipefail

project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$project_dir"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Node.js and npm are required. Install an active Node.js LTS release first."
  exit 1
fi

if [[ ! -f .env.local ]]; then
  cp .env.example .env.local
  echo "Created .env.local from .env.example. Add the remaining local API values before starting Expo."
fi

if [[ -f package-lock.json ]]; then
  npm ci
else
  echo "package-lock.json is missing; falling back to npm install."
  npm install
fi

echo "Setup complete. Run 'npm run start' for Expo or 'npm run web' for the browser."
