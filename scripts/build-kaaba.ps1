# A 3D-looking Kaaba for the Qibla widget, drawn here so no outside picture is needed
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap 240, 240
$g = [System.Drawing.Graphics]::FromImage($bmp); $g.SmoothingMode = 'AntiAlias'
function Color($a, $r, $gr, $b) { [System.Drawing.Color]::FromArgb($a, $r, $gr, $b) }
function Pt($x, $y) { New-Object System.Drawing.PointF ([float]$x), ([float]$y) }
# a point on a wall: u goes along the wall (0..1), v goes down it (0..1)
function On($tl, $tr, $bl, $u, $v) { Pt ($tl.X + ($tr.X - $tl.X) * $u + ($bl.X - $tl.X) * $v) ($tl.Y + ($tr.Y - $tl.Y) * $u + ($bl.Y - $tl.Y) * $v) }
function Fill($brush, $points) { $g.FillPolygon($brush, [System.Drawing.PointF[]]$points) }
function Solid($c) { New-Object System.Drawing.SolidBrush $c }
function Shade($p1, $p2, $c1, $c2) { New-Object System.Drawing.Drawing2D.LinearGradientBrush $p1, $p2, $c1, $c2 }
function Quad($wall, $u1, $u2, $v1, $v2) { @((On $wall[0] $wall[1] $wall[2] $u1 $v1), (On $wall[0] $wall[1] $wall[2] $u2 $v1), (On $wall[0] $wall[1] $wall[2] $u2 $v2), (On $wall[0] $wall[1] $wall[2] $u1 $v2)) }

# marble ground and its shadow
$g.FillEllipse((Solid (Color 235 232 228 218)), 14, 160, 212, 70)
$g.FillEllipse((Solid (Color 90 0 0 0)), 34, 170, 178, 46)

$top = Pt 120 22; $left = Pt 36 60; $mid = Pt 120 98; $right = Pt 204 60; $down = 108
$lw = @($left, $mid, (Pt 36 (60 + $down)))   # left wall: top-left, top-right, bottom-left
$rw = @($mid, $right, (Pt 120 (98 + $down)))  # right wall
Fill (Shade (Pt 36 60) (Pt 120 206) (Color 255 46 46 50) (Color 255 14 14 16)) (Quad $lw 0 1 0 1)
Fill (Shade (Pt 120 98) (Pt 204 170) (Color 255 24 24 27) (Color 255 4 4 5)) (Quad $rw 0 1 0 1)
Fill (Shade (Pt 120 22) (Pt 120 98) (Color 255 120 116 108) (Color 255 70 68 64)) @($top, $right, $mid, $left)

# the gold band with its lines of script, brighter on the lit side
foreach ($w in @(@($lw, (Color 255 236 196 92)), @($rw, (Color 255 186 146 56)))) {
  Fill (Solid $w[1]) (Quad $w[0] 0 1 0.2 0.34)
  $ink = New-Object System.Drawing.Pen ((Color 255 70 50 10), 2)
  for ($u = 0.07; $u -lt 0.93; $u += 0.085) {
    $g.DrawBezier($ink, (On $w[0][0] $w[0][1] $w[0][2] $u 0.30), (On $w[0][0] $w[0][1] $w[0][2] ($u + 0.02) 0.21), (On $w[0][0] $w[0][1] $w[0][2] ($u + 0.04) 0.33), (On $w[0][0] $w[0][1] $w[0][2] ($u + 0.065) 0.24))
  }
  Fill (Solid $w[1]) (Quad $w[0] 0 1 0.37 0.39)
  Fill (Solid (Color 255 205 200 188)) (Quad $w[0] 0 1 0.96 1.0)   # white base
}
# the golden door, raised above the ground
Fill (Shade (Pt 140 110) (Pt 175 190) (Color 255 250 214 110) (Color 255 150 108 30)) (Quad $rw 0.28 0.62 0.48 0.9)
$trim = New-Object System.Drawing.Pen ((Color 255 90 62 12), 2)
$g.DrawPolygon($trim, [System.Drawing.PointF[]](Quad $rw 0.32 0.58 0.52 0.87))
$g.DrawLine($trim, (On $rw[0] $rw[1] $rw[2] 0.45 0.52), (On $rw[0] $rw[1] $rw[2] 0.45 0.87))
# light catching the edges
$edge = New-Object System.Drawing.Pen ((Color 200 255 255 255), 2)
$g.DrawLines($edge, [System.Drawing.PointF[]]@($left, $top, $right, $mid, $left))
$g.DrawLine($edge, $mid, (Pt 120 (98 + $down)))
$bmp.Save((Join-Path $PSScriptRoot '..\icons\widgets\kaaba.png'))
$g.Dispose(); $bmp.Dispose()
