#!/usr/bin/env bash
set -euo pipefail

cd /home/starley/.gemini/antigravity/scratch/swr-compras-web

echo "1. Validando build..."
npm run build

echo "2. Enviando para a nuvem (GitHub Pages)..."
git add -A
if ! git diff --cached --quiet; then
  DATE_BR=$(date +"%d/%m/%Y %H:%M")
  git commit -m "Atualizacao SWR Compras Web ($DATE_BR)"
fi
git push origin main

echo ""
echo "✅ SWR Compras Web publicado!"
echo "🌐 Web na nuvem: https://lobopmw.github.io/swr-compras-web/"
