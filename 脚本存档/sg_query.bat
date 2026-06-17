@echo off
title Skill Group Query

:loop
echo.
set /p sgid="Please input Skill Group ID (q=quit): "
if "%sgid%"=="q" goto end
if "%sgid%"=="Q" goto end
if "%sgid%"=="" goto loop
echo.
D:\node.exe "C:\Users\Administrator\Desktop\sg_query.js" %sgid%
goto loop

:end
echo Goodbye!
pause
