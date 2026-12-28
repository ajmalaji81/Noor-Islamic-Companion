# Pictures of the home screen widgets (sample data), for Settings and Android's widget list
param([switch]$Bare)
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\icons\widgets'
$white = [System.Drawing.Color]::White
$gold = [System.Drawing.Color]::FromArgb(255, 255, 211, 107)
$soft = [System.Drawing.Color]::FromArgb(255, 207, 232, 221)

function New-Card($w, $h) {
  $script:bmp = New-Object System.Drawing.Bitmap $w, $h
  $script:g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = 56
  $p.AddArc(0, 0, $d, $d, 180, 90); $p.AddArc($w - $d, 0, $d, $d, 270, 90)
  $p.AddArc($w - $d, $h - $d, $d, $d, 0, 90); $p.AddArc(0, $h - $d, $d, $d, 90, 90); $p.CloseFigure()
  if (-not $Bare) { $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 11, 61, 46))), $p) }
}
function Write-Text($text, $size, $color, $x, $y, $w, $h, $align = 'Center', $bold = $false) {
  $style = if ($bold) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }
  $font = New-Object System.Drawing.Font 'Segoe UI', $size, $style, ([System.Drawing.GraphicsUnit]::Pixel)
  $f = New-Object System.Drawing.StringFormat
  $f.Alignment = $align; $f.LineAlignment = 'Center'
  $g.DrawString($text, $font, (New-Object System.Drawing.SolidBrush $color), (New-Object System.Drawing.RectangleF $x, $y, $w, $h), $f)
}
function Save-Card($name) { $file = if ($Bare) { "$name-bare.png" } else { "$name.png" }; $bmp.Save((Join-Path $out $file)); $g.Dispose(); $bmp.Dispose() }

New-Card 320 320
Write-Text 'Next prayer - Sharjah' 22 $white 0 40 320 34
Write-Text 'Asr' 52 $gold 0 84 320 70 'Center' $true
Write-Text '3:15 PM' 40 $white 0 160 320 54
Write-Text 'in 1:24:10' 26 $soft 0 224 320 40
Save-Card 'next'

New-Card 440 440
Write-Text 'Rajab 8, 1448 AH' 28 $gold 0 24 440 50 'Center' $true
$rows = @(@('Fajr', '5:41 AM'), @('Dhuhr', '12:21 PM'), @('> Asr', '3:15 PM'), @('Maghrib', '5:37 PM'), @('Isha', '7:00 PM'))
$y = 90
foreach ($r in $rows) {
  $c = if ($r[0].StartsWith('>')) { $gold } else { $white }
  Write-Text $r[0] 30 $c 40 $y 200 62 'Near'
  Write-Text $r[1] 30 $c 200 $y 200 62 'Far'
  $y += 65
}
Save-Card 'day'

New-Card 640 320
Write-Text ([string]::new([char[]](0x641,0x625,0x646,0x20,0x645,0x639,0x20,0x627,0x644,0x639,0x633,0x631,0x20,0x64A,0x633,0x631,0x627))) 46 $gold 20 36 600 90
Write-Text 'For indeed, with hardship comes ease.' 30 $white 20 150 600 70
Write-Text 'Quran 94:5' 22 $soft 20 236 600 40
Save-Card 'quote'

New-Card 320 320
Write-Text 'SubhanAllah' 28 $white 0 28 320 42
Write-Text '12' 120 $gold 0 72 320 150 'Center' $true
Write-Text 'of 33' 26 $white 0 222 320 36
Write-Text 'Open >' 22 $soft 0 264 320 36
Save-Card 'tasbih'

New-Card 320 320
$g.DrawEllipse((New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(110, 255, 255, 255)), 7), 50, 24, 220, 220)
Write-Text 'N' 30 $white 0 32 320 42
$g.TranslateTransform(160, 134); $g.RotateTransform(258)
$pts = [System.Drawing.Point[]]@((New-Object System.Drawing.Point 0, -52), (New-Object System.Drawing.Point 22, 20), (New-Object System.Drawing.Point 0, 0), (New-Object System.Drawing.Point -22, 20))
$g.FillPolygon((New-Object System.Drawing.SolidBrush $gold), $pts)
$g.ResetTransform()
# the Kaaba where the arrow points (258 degrees), upright
$kx = 160 + [Math]::Sin(258 * [Math]::PI / 180) * 68; $ky = 134 - [Math]::Cos(258 * [Math]::PI / 180) * 68
$kaaba = [System.Drawing.Image]::FromFile((Join-Path $out 'kaaba.png'))
$g.DrawImage($kaaba, [float]($kx - 36), [float]($ky - 36), 72, 72)
$kaaba.Dispose()
Write-Text 'Tap for live compass' 22 $white 0 260 320 40
Save-Card 'qibla'

New-Card 320 320
$g.DrawEllipse((New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(110, 255, 255, 255)), 9), 20, 20, 280, 280)
Write-Text 'N' 40 $white 0 30 320 52
$g.TranslateTransform(160, 160); $g.RotateTransform(258); $g.ScaleTransform(1.3, 1.3)
$pts = [System.Drawing.Point[]]@((New-Object System.Drawing.Point 0, -52), (New-Object System.Drawing.Point 22, 20), (New-Object System.Drawing.Point 0, 0), (New-Object System.Drawing.Point -22, 20))
$g.FillPolygon((New-Object System.Drawing.SolidBrush $gold), $pts)
$g.ResetTransform()
$kaaba = [System.Drawing.Image]::FromFile((Join-Path $out 'kaaba.png'))
$g.DrawImage($kaaba, [float](160 + [Math]::Sin(258 * [Math]::PI / 180) * 92 - 48), [float](160 - [Math]::Cos(258 * [Math]::PI / 180) * 92 - 48), 96, 96)
$kaaba.Dispose()
Save-Card 'mini'
