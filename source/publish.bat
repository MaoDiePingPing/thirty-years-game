@echo off
chcp 65001 >nul
rem 三十年-国家推演 一键发布：内联打包 standalone.html，自动识别 OneDrive 桌面并复制
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 没找到 node，请先安装 Node.js。
  pause
  exit /b 1
)
node tools\bundle.js
echo.
echo 打包完成，去桌面双击「三十年-国家推演.html」即可游玩。
pause
