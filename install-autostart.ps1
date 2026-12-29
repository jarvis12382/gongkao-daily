$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$startup = [Environment]::GetFolderPath('Startup')
$launcher = Join-Path $startup 'GongkaoDaily.vbs'
$serverCmd = Join-Path $root 'start-server.cmd'
$lines = @(
  "' Gongkao Daily - auto start the local server",
  'Set shell = CreateObject("WScript.Shell")',
  ('shell.Run "cmd.exe /c ""' + $serverCmd + '""", 0, False')
)
Set-Content -LiteralPath $launcher -Value $lines -Encoding ASCII

Write-Host ''
Write-Host '  Autostart installed for the current Windows user:'
Write-Host ('  ' + $launcher)
Write-Host '  Run start-server.cmd now to start the server if it is not running.'
Write-Host ''
