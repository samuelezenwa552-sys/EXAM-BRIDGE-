@echo off
setlocal
if exist "src\components\shared\BiometricLoginButton.tsx" del /f /q "src\components\shared\BiometricLoginButton.tsx"
if exist "src\components\shared\BiometricSetup.tsx" del /f /q "src\components\shared\BiometricSetup.tsx"
echo Removed unused fingerprint login and setup UI components.
echo Passkey server actions remain in place but are not exposed in the interface.
endlocal
