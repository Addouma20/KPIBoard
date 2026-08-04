#Requires -Version 5.1
# =============================================================================
# KPIBoard App Control Skill
# Start / stop / status helpers for frontend and backend dev servers.
# =============================================================================

$script:SkillRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$script:RepoRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $script:SkillRoot))
$script:RuntimeDir = Join-Path $script:SkillRoot ".runtime"
$script:FrontendPidFile = Join-Path $script:RuntimeDir "frontend.pid"
$script:BackendPidFile = Join-Path $script:RuntimeDir "backend.pid"
$script:FrontendLog = Join-Path $script:RuntimeDir "frontend.log"
$script:FrontendErrLog = Join-Path $script:RuntimeDir "frontend.err.log"
$script:BackendLog = Join-Path $script:RuntimeDir "backend.log"
$script:BackendErrLog = Join-Path $script:RuntimeDir "backend.err.log"
$script:FrontendPort = 5173
$script:BackendPort = 3001

function Ensure-AppControlRuntime {
    if (-not (Test-Path $script:RuntimeDir)) {
        New-Item -ItemType Directory -Path $script:RuntimeDir -Force | Out-Null
    }
}

function Get-PidFromFile {
    param(
        [Parameter(Mandatory)][string]$Path
    )

    if (-not (Test-Path $Path)) {
        return $null
    }

    $raw = Get-Content -Path $Path -Raw
    $trimmed = $raw.Trim()
    if ([string]::IsNullOrWhiteSpace($trimmed)) {
        return $null
    }

    $pidValue = 0
    if ([int]::TryParse($trimmed, [ref]$pidValue)) {
        return $pidValue
    }

    return $null
}

function Save-PidFile {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][int]$ProcessId
    )

    Set-Content -Path $Path -Value $ProcessId -NoNewline
}

function Remove-PidFileSafely {
    param(
        [Parameter(Mandatory)][string]$Path
    )

    if (Test-Path $Path) {
        Remove-Item -Path $Path -Force
    }
}

function Test-ProcessAlive {
    param(
        [Parameter(Mandatory)][int]$ProcessId
    )

    $proc = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
    return $null -ne $proc
}

function Get-ProcessByPort {
    param(
        [Parameter(Mandatory)][int]$Port
    )

    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
        Select-Object -First 1

    if ($null -eq $conn) {
        return $null
    }

    return Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue
}

function Start-FrontendServer {
    Ensure-AppControlRuntime

    $existingPid = Get-PidFromFile -Path $script:FrontendPidFile
    if ($existingPid -and (Test-ProcessAlive -ProcessId $existingPid)) {
        Write-Host "[INFO] Frontend already running (PID $existingPid)" -ForegroundColor Yellow
        return
    }

    if (-not (Test-Path (Join-Path $script:RepoRoot "node_modules"))) {
        Write-Host "[WARN] node_modules not found in repo root. Run: npm install" -ForegroundColor Yellow
    }

    $proc = Start-Process -FilePath "npm.cmd" `
        -ArgumentList @("run", "dev", "--", "--host", "0.0.0.0", "--port", "$script:FrontendPort") `
        -WorkingDirectory $script:RepoRoot `
        -PassThru `
        -RedirectStandardOutput $script:FrontendLog `
        -RedirectStandardError $script:FrontendErrLog

    Save-PidFile -Path $script:FrontendPidFile -ProcessId $proc.Id
    Write-Host "[OK] Frontend started on http://localhost:$($script:FrontendPort) (PID $($proc.Id))" -ForegroundColor Green
}

function Start-BackendServer {
    Ensure-AppControlRuntime

    $existingPid = Get-PidFromFile -Path $script:BackendPidFile
    if ($existingPid -and (Test-ProcessAlive -ProcessId $existingPid)) {
        Write-Host "[INFO] Backend already running (PID $existingPid)" -ForegroundColor Yellow
        return
    }

    if (-not (Test-Path (Join-Path $script:RepoRoot "node_modules"))) {
        Write-Host "[WARN] node_modules not found in repo root. Run: npm install" -ForegroundColor Yellow
    }

    $proc = Start-Process -FilePath "npm.cmd" `
        -ArgumentList @("run", "dev:server") `
        -WorkingDirectory $script:RepoRoot `
        -PassThru `
        -RedirectStandardOutput $script:BackendLog `
        -RedirectStandardError $script:BackendErrLog

    Save-PidFile -Path $script:BackendPidFile -ProcessId $proc.Id
    Write-Host "[OK] Backend started on http://localhost:$($script:BackendPort) (PID $($proc.Id))" -ForegroundColor Green
}

function Stop-ServerByPidFile {
    param(
        [Parameter(Mandatory)][string]$PidFile,
        [Parameter(Mandatory)][string]$Name
    )

    $pidValue = Get-PidFromFile -Path $PidFile
    if (-not $pidValue) {
        Write-Host "[INFO] No PID file for $Name" -ForegroundColor DarkGray
        return $false
    }

    if (Test-ProcessAlive -ProcessId $pidValue) {
        Stop-Process -Id $pidValue -Force -ErrorAction SilentlyContinue
        Write-Host "[OK] Stopped $Name (PID $pidValue)" -ForegroundColor Green
    }
    else {
        Write-Host "[INFO] $Name PID file found but process already stopped (PID $pidValue)" -ForegroundColor DarkGray
    }

    Remove-PidFileSafely -Path $PidFile
    return $true
}

function Stop-ServerByPort {
    param(
        [Parameter(Mandatory)][int]$Port,
        [Parameter(Mandatory)][string]$Name
    )

    $proc = Get-ProcessByPort -Port $Port
    if ($null -eq $proc) {
        return
    }

    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] Stopped $Name by port $Port (PID $($proc.Id))" -ForegroundColor Green
}

function Start-KPIBoardApp {
    <#
    .SYNOPSIS
        Start frontend and backend servers for KPIBoard.
    #>
    Start-BackendServer
    Start-FrontendServer
    Get-KPIBoardAppStatus
}

function Stop-KPIBoardApp {
    <#
    .SYNOPSIS
        Stop frontend and backend servers started for KPIBoard.
    #>
    $stoppedBackendByPid = Stop-ServerByPidFile -PidFile $script:BackendPidFile -Name "backend"
    $stoppedFrontendByPid = Stop-ServerByPidFile -PidFile $script:FrontendPidFile -Name "frontend"

    if (-not $stoppedBackendByPid) {
        Stop-ServerByPort -Port $script:BackendPort -Name "backend"
    }

    if (-not $stoppedFrontendByPid) {
        Stop-ServerByPort -Port $script:FrontendPort -Name "frontend"
    }

    Get-KPIBoardAppStatus
}

function Restart-KPIBoardApp {
    <#
    .SYNOPSIS
        Restart frontend and backend servers.
    #>
    Stop-KPIBoardApp
    Start-KPIBoardApp
}

function Get-KPIBoardAppStatus {
    <#
    .SYNOPSIS
        Print running status for frontend and backend servers.
    #>
    $frontendPid = Get-PidFromFile -Path $script:FrontendPidFile
    $backendPid = Get-PidFromFile -Path $script:BackendPidFile

    if ($frontendPid -and (Test-ProcessAlive -ProcessId $frontendPid)) {
        Write-Host "[OK] Frontend running on http://localhost:$($script:FrontendPort) (PID $frontendPid)" -ForegroundColor Green
    }
    else {
        Write-Host "[KO] Frontend not running" -ForegroundColor Red
    }

    if ($backendPid -and (Test-ProcessAlive -ProcessId $backendPid)) {
        Write-Host "[OK] Backend running on http://localhost:$($script:BackendPort) (PID $backendPid)" -ForegroundColor Green
    }
    else {
        Write-Host "[KO] Backend not running" -ForegroundColor Red
    }
}

Set-Alias kpiboard-start Start-KPIBoardApp
Set-Alias kpiboard-stop Stop-KPIBoardApp
Set-Alias kpiboard-restart Restart-KPIBoardApp
Set-Alias kpiboard-status Get-KPIBoardAppStatus

Write-Host "[OK] KPIBoard app-control skill loaded." -ForegroundColor Green
Write-Host "     Commands: Start-KPIBoardApp, Stop-KPIBoardApp, Restart-KPIBoardApp, Get-KPIBoardAppStatus" -ForegroundColor Gray
Write-Host "     Aliases : kpiboard-start, kpiboard-stop, kpiboard-restart, kpiboard-status" -ForegroundColor Gray
