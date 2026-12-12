# NOVA computer driver for Windows. Reads one action as JSON on stdin and writes one JSON result.
$ErrorActionPreference = "Stop"
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding $false
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

$source = @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class Nova {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, int dx, int dy, int data, UIntPtr extra);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern short VkKeyScan(char c);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr window);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr window);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr window, StringBuilder text, int max);

  [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx; public int dy; public uint data; public uint flags; public uint time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort vk; public ushort scan; public uint flags; public uint time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct UNION { [FieldOffset(0)] public MOUSEINPUT mouse; [FieldOffset(0)] public KEYBDINPUT key; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public UNION u; }
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint count, INPUT[] inputs, int size);

  public static void Unicode(char c) {
    INPUT[] inputs = new INPUT[2];
    for (int i = 0; i < 2; i++) {
      inputs[i].type = 1;
      inputs[i].u.key.scan = c;
      inputs[i].u.key.flags = (uint)(i == 0 ? 4 : 6);
    }
    if (SendInput(2, inputs, Marshal.SizeOf(typeof(INPUT))) != 2) throw new Exception("Windows blocked the keyboard input.");
  }

  public static string Title(IntPtr window) {
    StringBuilder text = new StringBuilder(512);
    GetWindowText(window, text, 512);
    return text.ToString();
  }
}
"@
Add-Type -TypeDefinition $source

$names = @{
  "return" = 0x0D; "enter" = 0x0D; "tab" = 0x09; "escape" = 0x1B; "esc" = 0x1B; "backspace" = 0x08; "delete" = 0x2E; "insert" = 0x2D;
  "space" = 0x20; "up" = 0x26; "down" = 0x28; "left" = 0x25; "right" = 0x27; "home" = 0x24; "end" = 0x23;
  "page_up" = 0x21; "pageup" = 0x21; "prior" = 0x21; "page_down" = 0x22; "pagedown" = 0x22; "next" = 0x22;
  "ctrl" = 0x11; "control" = 0x11; "shift" = 0x10; "alt" = 0x12; "super" = 0x5B; "win" = 0x5B; "meta" = 0x5B; "cmd" = 0x5B;
  "minus" = 0xBD; "plus" = 0xBB; "equal" = 0xBB; "comma" = 0xBC; "period" = 0xBE; "slash" = 0xBF; "print" = 0x2C; "menu" = 0x5D
}
$extended = @(0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2D, 0x2E, 0x5B, 0x5D)

function Get-Keys([string]$combo) {
  $codes = @()
  if ($combo -eq "+") { $parts = @("+") } else { $parts = $combo.Split("+") }
  foreach ($part in $parts) {
    $name = $part.ToLowerInvariant()
    if ($names.ContainsKey($name)) { $codes += $names[$name] }
    elseif ($name -match "^f([1-9]|1[0-9]|2[0-4])$") { $codes += 0x6F + [int]$Matches[1] }
    elseif ($part.Length -eq 1) {
      $scan = [Nova]::VkKeyScan([char]$part)
      if ($scan -eq -1) { throw "Unknown key: $part" }
      if (($scan -band 0x100) -and $parts.Count -eq 1) { $codes += 0x10 }
      $codes += $scan -band 0xFF
    }
    else { throw "Unknown key: $part" }
  }
  return ,$codes
}

function Send-Key([int]$code, [bool]$up) {
  $flags = 0
  if ($extended -contains $code) { $flags = 1 }
  if ($up) { $flags = $flags -bor 2 }
  [Nova]::keybd_event([byte]$code, 0, [uint32]$flags, [UIntPtr]::Zero)
}

function Press-Keys($codes) { foreach ($code in $codes) { Send-Key $code $false } }
function Release-Keys($codes) { for ($i = $codes.Count - 1; $i -ge 0; $i--) { Send-Key $codes[$i] $true } }

function Mouse([uint32]$flags, [int]$data = 0) { [Nova]::mouse_event($flags, 0, 0, $data, [UIntPtr]::Zero) }

try {
  $request = [Console]::In.ReadToEnd() | ConvertFrom-Json
  $action = $request.action
  $data = $request.input

  [void][Nova]::SetProcessDPIAware()
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $scale = [Math]::Min(1.0, [Math]::Min(1568.0 / [Math]::Max($screen.Width, $screen.Height), [Math]::Sqrt(1150000.0 / ($screen.Width * $screen.Height))))

  function Move-To($point) {
    if ($null -eq $point) { return }
    $x = [Math]::Max(0, [Math]::Min($screen.Width - 1, [int]($point[0] / $scale)))
    $y = [Math]::Max(0, [Math]::Min($screen.Height - 1, [int]($point[1] / $scale)))
    [void][Nova]::SetCursorPos($screen.X + $x, $screen.Y + $y)
    Start-Sleep -Milliseconds 60
  }

  function Test-Nova { return [Nova]::Title([Nova]::GetForegroundWindow()) -like "*NOVA AI*" }

  # Approving in the browser took focus away, so go back to the window being worked on.
  $target = [IntPtr][long]$request.window
  if ((Test-Nova) -and $target -ne [IntPtr]::Zero -and [Nova]::IsWindow($target)) {
    Send-Key 0x12 $false
    [void][Nova]::SetForegroundWindow($target)
    Send-Key 0x12 $true
    Start-Sleep -Milliseconds 300
  }
  $passive = @("screenshot", "zoom", "cursor_position", "wait", "mouse_move", "release") -contains $action
  if (-not $passive -and (Test-Nova) -and -not (@("key", "hold_key") -contains $action -and [string]$data.text -match "^(super|win)(\+|$)")) {
    throw "The NOVA window is in front, so this was not run. Open or switch to the app you want to use first (for example press super+r), then try again."
  }

  $result = @{ ok = $true }
  $clicks = @{ "left_click" = @(2, 4, 1); "double_click" = @(2, 4, 2); "triple_click" = @(2, 4, 3); "right_click" = @(8, 16, 1); "middle_click" = @(32, 64, 1) }

  if ($clicks.ContainsKey($action)) {
    $spec = $clicks[$action]
    $held = @()
    if ($data.text) { $held = Get-Keys $data.text }
    Move-To $data.coordinate
    try {
      Press-Keys $held
      for ($i = 0; $i -lt $spec[2]; $i++) { Mouse $spec[0]; Mouse $spec[1]; Start-Sleep -Milliseconds 60 }
    } finally { Release-Keys $held }
  }
  elseif ($action -eq "release") {
    foreach ($code in @(0x10, 0x11, 0x12, 0x5B, 0xA0, 0xA1, 0xA2, 0xA3, 0xA4, 0xA5)) { Send-Key $code $true }
    Mouse 4; Mouse 16; Mouse 64
  }
  elseif ($action -eq "mouse_move") { Move-To $data.coordinate }
  elseif ($action -eq "left_mouse_down") { Mouse 2 }
  elseif ($action -eq "left_mouse_up") { Mouse 4 }
  elseif ($action -eq "left_click_drag") {
    $held = @()
    if ($data.text) { $held = Get-Keys $data.text }
    Move-To $data.start_coordinate
    try { Press-Keys $held; Mouse 2; Start-Sleep -Milliseconds 100; Move-To $data.coordinate; Start-Sleep -Milliseconds 100 }
    finally { Mouse 4; Release-Keys $held }
  }
  elseif ($action -eq "scroll") {
    $held = @()
    if ($data.text) { $held = Get-Keys $data.text }
    Move-To $data.coordinate
    $amount = [Math]::Max(1, [Math]::Min(50, [int]$data.scroll_amount)) * 120
    try {
      Press-Keys $held
      if ($data.scroll_direction -eq "up") { Mouse 0x800 $amount }
      elseif ($data.scroll_direction -eq "down") { Mouse 0x800 (-$amount) }
      elseif ($data.scroll_direction -eq "right") { Mouse 0x1000 $amount }
      else { Mouse 0x1000 (-$amount) }
    } finally { Release-Keys $held }
  }
  elseif ($action -eq "type") {
    foreach ($c in ([string]$data.text).Replace("`r", "").ToCharArray()) {
      if ($c -eq "`n") { Press-Keys @(0x0D); Release-Keys @(0x0D) }
      elseif ($c -eq "`t") { Press-Keys @(0x09); Release-Keys @(0x09) }
      else { [Nova]::Unicode($c) }
      Start-Sleep -Milliseconds 5
    }
  }
  elseif ($action -eq "key" -or $action -eq "hold_key") {
    $codes = Get-Keys $data.text
    $repeat = 1
    if ($data.repeat -and $action -eq "key") { $repeat = [Math]::Max(1, [Math]::Min(100, [int]$data.repeat)) }
    for ($i = 0; $i -lt $repeat; $i++) {
      try {
        Press-Keys $codes
        if ($action -eq "hold_key") { Start-Sleep -Seconds ([Math]::Min(30, [double]$data.duration)) }
      } finally { Release-Keys $codes }
      Start-Sleep -Milliseconds 30
    }
  }
  elseif ($action -eq "wait") { Start-Sleep -Milliseconds ([int](1000 * [Math]::Min(30, [double]$data.duration))) }
  elseif ($action -eq "cursor_position") {
    $p = [System.Windows.Forms.Cursor]::Position
    $result.text = "X={0},Y={1}" -f [int](($p.X - $screen.X) * $scale), [int](($p.Y - $screen.Y) * $scale)
  }
  elseif ($action -ne "screenshot" -and $action -ne "zoom") { throw "Unknown action: $action" }

  if (@("screenshot", "zoom", "cursor_position", "release") -notcontains $action) { Start-Sleep -Milliseconds 800 }

  # Every result carries a fresh picture of the primary screen.
  $full = New-Object System.Drawing.Bitmap $screen.Width, $screen.Height
  $g = [System.Drawing.Graphics]::FromImage($full)
  $g.CopyFromScreen($screen.Location, [System.Drawing.Point]::Empty, $screen.Size)
  $g.Dispose()
  $width = [int]($screen.Width * $scale)
  $height = [int]($screen.Height * $scale)
  $crop = New-Object System.Drawing.Rectangle 0, 0, $screen.Width, $screen.Height
  if ($action -eq "zoom") {
    $r = $data.region
    $crop = New-Object System.Drawing.Rectangle ([int]($r[0] / $scale)), ([int]($r[1] / $scale)), ([int](($r[2] - $r[0]) / $scale)), ([int](($r[3] - $r[1]) / $scale))
    $crop.Intersect((New-Object System.Drawing.Rectangle 0, 0, $screen.Width, $screen.Height))
    if ($crop.Width -lt 1 -or $crop.Height -lt 1) { throw "The zoom region is empty." }
    $fit = [Math]::Min($width / $crop.Width, $height / $crop.Height)
    $width = [Math]::Max(1, [int]($crop.Width * $fit))
    $height = [Math]::Max(1, [int]($crop.Height * $fit))
  }
  $small = New-Object System.Drawing.Bitmap $width, $height
  $g = [System.Drawing.Graphics]::FromImage($small)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($full, (New-Object System.Drawing.Rectangle 0, 0, $width, $height), $crop, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  $stream = New-Object System.IO.MemoryStream
  $small.Save($stream, [System.Drawing.Imaging.ImageFormat]::Jpeg)
  $result.image = [Convert]::ToBase64String($stream.ToArray())
  $result.width = $width
  $result.height = $height
  if (-not (Test-Nova)) { $result.window = [Nova]::GetForegroundWindow().ToInt64() }
  $result | ConvertTo-Json -Compress
}
catch {
  @{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress
}
