# Bíður þar til 1,9 GB eru laus (mest 20 mín.) og keyrir þá keyra.ps1.
param([string]$a)
$t = Get-Date
while (((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1MB) -lt 1.9) { if (((Get-Date) - $t).TotalMinutes -gt 20) { "GAFST UPP: minnid losnadi ekki"; exit 1 }; Start-Sleep 5 }
& "$PSScriptRoot\keyra.ps1" $a
