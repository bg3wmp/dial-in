#!/bin/sh
# Publish the current version to https://bg3wmp.github.io/dial-in/
# Usage: ./deploy.sh "what changed"
set -e
cd "$(dirname "$0")"
git add -A
git commit -m "${1:-Update Dial It In}" || echo "Nothing new to commit."
git push origin main
echo "Pushed. GitHub Pages usually updates within 1-2 minutes: https://bg3wmp.github.io/dial-in/"
