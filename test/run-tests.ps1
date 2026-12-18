# Запуск автотестов «Ватрушка: Зимний спуск» в headless Edge/Chrome через CDP.
# Пример:  powershell -ExecutionPolicy Bypass -File test\run-tests.ps1
#          powershell -ExecutionPolicy Bypass -File test\run-tests.ps1 -Test test\play-test.mjs
param(
  [string]$Node = 'node',
  [int]$Port = 9334,
  [string]$Test = 'test\smoke.mjs',
  [string]$Browser = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

if (-not $Browser) {
  $Browser = @(
    'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Google\Chrome\Application\chrome.exe',
    'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
  ) | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $Browser) { throw 'Не найден Edge или Chrome' }

$busy = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($busy) { throw "Порт $Port уже занят (закройте старый отладочный браузер)" }

$profileDir = Join-Path $PSScriptRoot 'profile-run'
if (Test-Path $profileDir) { Remove-Item -Recurse -Force $profileDir -ErrorAction SilentlyContinue }
New-Item -ItemType Directory -Force $profileDir | Out-Null

$browserArgs = @(
  '--headless=new',
  "--remote-debugging-port=$Port",
  "--user-data-dir=$profileDir",
  '--window-size=1280,800',
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-features=Translate,MediaRouter',
  '--autoplay-policy=no-user-gesture-required',
  '--mute-audio',
  '--force-device-scale-factor=1',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  'about:blank'
)
$proc = Start-Process -FilePath $Browser -ArgumentList $browserArgs -PassThru `
  -RedirectStandardError (Join-Path $profileDir 'err.log') `
  -RedirectStandardOutput (Join-Path $profileDir 'out.log')

$exitCode = 1
try {
  # Готовность отладочного порта ждёт сам Node-тест (fetch с повторами).
  Start-Sleep -Milliseconds 500
  Push-Location $root
  $env:CDP_PORT = "$Port"
  & $Node $Test
  $exitCode = $LASTEXITCODE
  Pop-Location
}
finally {
  try { & taskkill /PID $proc.Id /T /F 2>&1 | Out-Null } catch { }
  Start-Sleep -Milliseconds 300
  try {
    $left = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    if ($left) { & taskkill /PID $left.OwningProcess /T /F 2>&1 | Out-Null }
  } catch { }
}
exit $exitCode
