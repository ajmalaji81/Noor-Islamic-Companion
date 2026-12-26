# Makes the Android launcher icons and launch screens from icons/icon-512.png
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$res = Join-Path $root 'android\app\src\main\res'
$src = [System.Drawing.Bitmap]::FromFile((Join-Path $root 'icons\icon-512.png'))
$gold = [System.Drawing.Color]::FromArgb(245, 212, 142)
$dark = [System.Drawing.Color]::FromArgb(9, 56, 47)
$light = [System.Drawing.Color]::FromArgb(15, 90, 72)

# the crescent and star on their own, lifted off the green background
$mark = New-Object System.Drawing.Bitmap 512,512
for ($y = 90; $y -lt 420; $y++) {
  for ($x = 90; $x -lt 400; $x++) {
    $a = [Math]::Max(0, [Math]::Min(255, [int](($src.GetPixel($x, $y).R - 30) * 255 / 195)))
    if ($a -gt 8) { $mark.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($a, $gold)) }
  }
}
$box = New-Object System.Drawing.Rectangle 108,118,268,276   # where the mark sits

function New-Canvas($w, $h) {
  $b = New-Object System.Drawing.Bitmap ([int]$w), ([int]$h)
  $g = [System.Drawing.Graphics]::FromImage($b)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'AntiAlias'; $g.PixelOffsetMode = 'HighQuality'
  return $b, $g
}
function Add-Mark($g, $w, $h, $size) {
  $dst = New-Object System.Drawing.Rectangle ([int](($w - $size) / 2)), ([int](($h - $size) / 2)), ([int]$size), ([int]($size * 276 / 268))
  $g.DrawImage($mark, $dst, $box, [System.Drawing.GraphicsUnit]::Pixel)
}

$densities = @{ mdpi = 1; hdpi = 1.5; xhdpi = 2; xxhdpi = 3; xxxhdpi = 4 }
foreach ($d in $densities.Keys) {
  $k = $densities[$d]; $dir = Join-Path $res "mipmap-$d"
  # adaptive icon layer: the phone crops it to its own shape
  $b, $g = New-Canvas (108 * $k) (108 * $k); Add-Mark $g (108 * $k) (108 * $k) (50 * $k); $g.Dispose()
  $b.Save("$dir\ic_launcher_foreground.png"); $b.Dispose()
  $s = 48 * $k
  $b, $g = New-Canvas $s $s; $g.DrawImage($src, 0, 0, [int]$s, [int]$s); $g.Dispose()
  $b.Save("$dir\ic_launcher.png"); $b.Dispose()
  $b, $g = New-Canvas $s $s
  $rect = New-Object System.Drawing.Rectangle 0,0,([int]$s),([int]$s)
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $light, $dark, 45
  $g.FillEllipse($brush, $rect); Add-Mark $g $s $s ($s * 0.56); $g.Dispose()
  $b.Save("$dir\ic_launcher_round.png"); $b.Dispose()
}

foreach ($file in Get-ChildItem $res -Recurse -Filter splash.png) {
  $old = [System.Drawing.Image]::FromFile($file.FullName); $w = $old.Width; $h = $old.Height; $old.Dispose()
  $b, $g = New-Canvas $w $h; $g.Clear($dark); Add-Mark $g $w $h ([Math]::Min($w, $h) * 0.32); $g.Dispose()
  $b.Save($file.FullName); $b.Dispose()
}

$xml = "<?xml version=`"1.0`" encoding=`"utf-8`"?>`n<resources>`n    <color name=`"ic_launcher_background`">#0C4B3D</color>`n</resources>`n"
[IO.File]::WriteAllText((Join-Path $res 'values\ic_launcher_background.xml'), $xml)
$src.Dispose(); $mark.Dispose()
'icons and launch screens written'
