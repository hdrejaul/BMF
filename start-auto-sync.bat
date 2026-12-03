@echo off
title Manobota (BMF) Auto-Sync to Live Site
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0auto-sync-watch.ps1"
pause
