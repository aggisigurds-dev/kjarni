# Keyrir raun.py og stöðvar AÐEINS þá keyrslu sem hér er ræst, fari laust minni undir 0,7 GB.
param([string]$a)
$p = Start-Process -FilePath "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -ArgumentList "-b --factory-startup --disable-autoexec -P raun.py -- $a" -WorkingDirectory $PSScriptRoot -RedirectStandardOutput "$PSScriptRoot\ut\keyrsla.log" -RedirectStandardError "$PSScriptRoot\ut\villur.log" -PassThru -WindowStyle Hidden
if (-not $p) { 'Blender 5.2 fannst ekki'; exit 1 }
$p.PriorityClass = 'Normal'; $t = Get-Date; $mest = 0
while (-not $p.HasExited) { Start-Sleep -Milliseconds 1500; $p.Refresh(); if (-not $p.HasExited) { $mest = [math]::Max($mest, $p.WorkingSet64 / 1GB) }; $l = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1MB; if ($l -lt 0.7) { $p.Kill(); "STODVAD: laust minni {0:n1} GB" -f $l; break } }
"{0:n0} s, mest {1:n1} GB" -f ((Get-Date) - $t).TotalSeconds, $mest
Get-Content "$PSScriptRoot\ut\keyrsla.log" | Select-String 'gluggar|BÚI|BÚ|Error|Traceback|VANTAR|File|stærð|line|st..r' | Select-Object -Last 14
Get-Content "$PSScriptRoot\ut\villur.log" -Tail 5

