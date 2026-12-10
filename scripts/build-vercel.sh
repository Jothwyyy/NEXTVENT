#!/usr/bin/env bash
set -euo pipefail

./node_modules/.bin/tsc
corepack pnpm@10 --dir frontend install --frozen-lockfile
corepack pnpm@10 --dir frontend build
