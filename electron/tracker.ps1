[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class FNWin {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [StructLayout(LayoutKind.Sequential)] public struct LII { public uint cbSize; public uint dwTime; }
  [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref LII p);
  public static uint IdleSeconds() {
    LII l = new LII(); l.cbSize = (uint)Marshal.SizeOf(l); GetLastInputInfo(ref l);
    return ((uint)Environment.TickCount - l.dwTime) / 1000;
  }
}
"@
$descCache = @{}
while ($true) {
  $h = [FNWin]::GetForegroundWindow()
  $sb = New-Object System.Text.StringBuilder 512
  [void][FNWin]::GetWindowText($h, $sb, 512)
  $procId = [uint32]0
  [void][FNWin]::GetWindowThreadProcessId($h, [ref]$procId)
  $name = ''
  $desc = ''
  $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
  if ($p) {
    $name = $p.ProcessName
    if (-not $descCache.ContainsKey($name)) {
      $d = ''
      try { $d = $p.MainModule.FileVersionInfo.FileDescription } catch {}
      $descCache[$name] = "$d"
    }
    $desc = $descCache[$name]
  }
  $o = @{ t = $sb.ToString(); p = $name; d = $desc; i = [FNWin]::IdleSeconds() }
  [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress))
  [Console]::Out.Flush()
  Start-Sleep -Seconds 2
}
