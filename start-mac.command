#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null; then echo "Please install Node.js from https://nodejs.org first."; read -r; exit 1; fi
(sleep 1; open http://localhost:8080) &
node serve.js
