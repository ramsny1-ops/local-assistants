#!/usr/bin/env bash
set -euo pipefail
ACTION="${1:-help}"
case "$ACTION" in
  build) docker build -t awesome-local-ai-studio:2.0.0 . ;;
  up) docker compose up -d --build ;;
  down) docker compose down ;;
  logs) docker compose logs -f studio ;;
  status) docker compose ps ;;
  restart) docker compose restart studio ;;
  *) echo 'Usage: bash scripts/docker.sh {build|up|down|logs|status|restart}' ;;
esac
