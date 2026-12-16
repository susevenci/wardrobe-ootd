@echo off
rem ============================================================
rem  衣橱项目 一键启动脚本（Windows）
rem  用法：直接双击本文件
rem  作用：新开两个命令行窗口，分别启动后端与前端
rem        本地数据库为 SQLite 文件（DB_DRIVER=sqlite），数据存 backend\data\wardrobe.db，重启不丢
rem ============================================================
setlocal
title 衣橱项目 · 一键启动

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

echo ============================================================
echo   衣橱项目启动器
echo   项目目录：%ROOT%
echo   后端接口：http://localhost:3001/api   （SQLite 文件库，重启数据不丢）
echo   前端页面：http://localhost:5173
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 22 及以上版本再运行本脚本。
  echo.
  pause
  exit /b 1
)

if not exist "%ROOT%\backend\package.json" (
  echo [错误] 未找到 backend 目录，请把本脚本放在项目根目录下。
  echo.
  pause
  exit /b 1
)
if not exist "%ROOT%\frontend\package.json" (
  echo [错误] 未找到 frontend 目录，请把本脚本放在项目根目录下。
  echo.
  pause
  exit /b 1
)

if not exist "%ROOT%\backend\node_modules" (
  echo [1/2] 后端依赖缺失，正在安装依赖，首次可能需要几分钟 ...
  pushd "%ROOT%\backend"
  call npm install
  popd
  echo.
)
if not exist "%ROOT%\frontend\node_modules" (
  echo [2/2] 前端依赖缺失，正在安装依赖，首次可能需要几分钟 ...
  pushd "%ROOT%\frontend"
  call npm install
  popd
  echo.
)

echo 正在打开后端窗口 ...
start "后端 API 3001" /D "%ROOT%\backend" cmd /k "set DB_DRIVER=sqlite&& npm run dev"

echo 正在打开前端窗口 ...
start "前端 Vite" /D "%ROOT%\frontend" cmd /k "npm run dev"

echo.
echo 两个窗口已打开：
echo   - 后端窗口出现监听提示后，接口即就绪（http://localhost:3001/api）
echo   - 前端窗口打印 Local 地址后，浏览器打开该地址（默认 http://localhost:5173，
echo     若 5173 已被占用，Vite 会自动顺延到 5174 等，以窗口打印的地址为准）
echo   - 关闭对应窗口即停止该服务
echo.
echo 本窗口 5 秒后自动关闭。
ping -n 6 127.0.0.1 >nul 2>&1
endlocal
exit /b 0
