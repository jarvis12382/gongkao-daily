$ErrorActionPreference = 'Continue'
$startup = [Environment]::GetFolderPath('Startup')
$launcher = Join-Path $startup 'GongkaoDaily.vbs'
if (Test-Path -LiteralPath $launcher) {
  Remove-Item -LiteralPath $launcher -Force
  Write-Host ('Removed startup launcher: ' + $launcher)
}
