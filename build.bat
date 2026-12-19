@echo off
chcp 65001 >nul
echo === WVT Countdown: exe bauen ===
where node >nul 2>nul || (echo Node.js fehlt. Bitte von https://nodejs.org installieren ^(LTS^) und dann nochmal starten. & pause & exit /b 1)
call npm install || (echo npm install fehlgeschlagen & pause & exit /b 1)
call npm run dist || (echo Build fehlgeschlagen & pause & exit /b 1)
echo.
echo Fertig! Die exe liegt im Ordner "dist".
pause
