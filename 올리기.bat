@echo off
chcp 65001 >nul
cd /d "%~dp0"

where git >nul 2>nul
if errorlevel 1 (
  echo [오류] Git이 설치되어 있지 않습니다. Git for Windows를 먼저 설치해 주세요.
  pause
  exit /b 1
)

if not exist ".git" (
  echo [오류] 이 폴더는 Git 저장소와 연결되어 있지 않습니다.
  echo GitHub Desktop으로 저장소를 클론한 폴더 안에 넣어 주세요.
  pause
  exit /b 1
)

set /p MSG="수정 내용 메모(엔터 시 자동 입력): "
if "%MSG%"=="" set MSG=update shop files

git add .
git commit -m "%MSG%"
if errorlevel 1 (
  echo [안내] 새로 커밋할 변경 사항이 없습니다.
)

git push
if errorlevel 1 (
  echo [오류] 업로드에 실패했습니다. 로그인 상태나 브랜치 설정을 확인해 주세요.
  pause
  exit /b 1
)

echo [완료] GitHub에 업로드되었습니다. Pages 반영까지 잠시 기다려 주세요.
pause