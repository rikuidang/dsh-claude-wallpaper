# capture-dsh.ps1 —— 把 DeepSeek Harness 窗口提到前台并只截它
# 用法: powershell -NoProfile -File capture-dsh.ps1 <输出png路径>
param([string]$Out = "$env:TEMP\dsh-window.png")

Add-Type -AssemblyName System.Windows.Forms, System.Drawing

$sig = @'
using System;
using System.Runtime.InteropServices;
public class Win {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
}
'@
Add-Type -TypeDefinition $sig

$target = $null
foreach ($p in Get-Process | Where-Object { $_.MainWindowTitle -ne '' }) {
  if ($p.MainWindowTitle -like '*DeepSeek Harness*') {
    $target = $p; break
  }
}
if ($null -eq $target) {
  # 退一步：找 Electron 进程
  foreach ($p in Get-Process | Where-Object { $_.MainWindowTitle -ne '' }) {
    if ($p.ProcessName -like '*electron*') { $target = $p; break }
  }
}
if ($null -eq $target) { Write-Output 'NO_WINDOW'; exit 1 }

[Win]::SetProcessDPIAware() | Out-Null
$h = $target.MainWindowHandle
[Win]::ShowWindow($h, 9) | Out-Null   # SW_RESTORE
[Win]::SetForegroundWindow($h) | Out-Null
Start-Sleep -Milliseconds 700

$r = New-Object Win+RECT
[Win]::GetWindowRect($h, [ref]$r) | Out-Null
$w = $r.Right - $r.Left
$ht = $r.Bottom - $r.Top
if ($w -le 0 -or $ht -le 0) { Write-Output 'BAD_RECT'; exit 1 }

$bmp = New-Object System.Drawing.Bitmap $w, $ht
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($r.Left, $r.Top, 0, 0, (New-Object System.Drawing.Size $w, $ht))
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()

Write-Output $Out
Write-Output ("{0}x{1} title={2}" -f $w, $ht, $target.MainWindowTitle)
