param(
    [switch]$Disable
)

$ErrorActionPreference = "Stop"

$projectRoot = $PSScriptRoot
$launcherPath = Join-Path $projectRoot "start_webserver_hidden.vbs"
$startupFolder = [Environment]::GetFolderPath("Startup")
$shortcutPath = Join-Path $startupFolder "iPerf3-WebUI.lnk"

if ($Disable) {
    if (Test-Path -LiteralPath $shortcutPath) {
        Remove-Item -LiteralPath $shortcutPath -Force
        Write-Host "Windows auto-start disabled: $shortcutPath"
    }
    else {
        Write-Host "Windows auto-start is already disabled."
    }
    return
}

if (-not (Test-Path -LiteralPath $launcherPath)) {
    throw "Launcher not found: $launcherPath"
}

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = Join-Path $env:SystemRoot "System32\wscript.exe"
$shortcut.Arguments = '"' + $launcherPath + '"'
$shortcut.WorkingDirectory = $projectRoot
$shortcut.Description = "Start the iPerf3-WebUI and iPerf3 server at Windows sign-in"
$shortcut.WindowStyle = 7

$iconPath = Join-Path $projectRoot "iperf3.exe"
if (Test-Path -LiteralPath $iconPath) {
    $shortcut.IconLocation = $iconPath + ",0"
}

$shortcut.Save()
Write-Host "Windows auto-start enabled: $shortcutPath"
Write-Host "Project: $projectRoot"
