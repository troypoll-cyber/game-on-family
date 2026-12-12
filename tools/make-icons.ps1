# Draws the stopwatch app icons. Only needed if the logo changes.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$out = Join-Path (Split-Path -Parent $PSScriptRoot) 'img'
New-Item -ItemType Directory -Force $out | Out-Null

function New-Icon([string]$Name, [int]$Size, [single]$Zoom) {
    $bitmap = New-Object Drawing.Bitmap $Size, $Size
    $g = [Drawing.Graphics]::FromImage($bitmap)
    $g.SmoothingMode = 'AntiAlias'
    $g.PixelOffsetMode = 'HighQuality'
    $g.Clear([Drawing.ColorTranslator]::FromHtml('#FFC928'))

    # Same drawing as the home screen, on a 512 grid, centered and scaled.
    $g.TranslateTransform($Size / 2, $Size / 2)
    $g.ScaleTransform($Size / 512 * $Zoom, $Size / 512 * $Zoom)
    $g.TranslateTransform(-256, -247)

    $ink = New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#07363B'))
    $orange = New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#FF7A1A'))
    $teal = New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#12A597'))

    $g.FillRectangle($ink, 216, 32, 80, 40)
    $g.FillRectangle($ink, 238, 60, 36, 50)
    $state = $g.Save()
    $g.TranslateTransform(388, 154); $g.RotateTransform(45)
    $g.FillRectangle($ink, -32, -20, 64, 40)
    $g.Restore($state)

    $g.FillEllipse($ink, 80, 110, 352, 352)
    $g.FillEllipse($orange, 92, 122, 328, 328)
    $g.FillEllipse([Drawing.Brushes]::White, 116, 146, 280, 280)
    $g.FillPie($teal, 128, 158, 256, 256, -90, 45)

    $hand = New-Object Drawing.Pen $ink, 22
    $hand.StartCap = 'Round'; $hand.EndCap = 'Round'
    $g.DrawLine($hand, 238, 304, 330, 212)
    $g.FillEllipse($ink, 230, 260, 52, 52)

    $g.Dispose()
    $bitmap.Save((Join-Path $out $Name), [Drawing.Imaging.ImageFormat]::Png)
    $bitmap.Dispose()
}

New-Icon 'icon-192.png' 192 0.95
New-Icon 'icon-512.png' 512 0.95
New-Icon 'apple-touch-icon.png' 180 0.95
New-Icon 'icon-maskable-512.png' 512 0.76   # Extra margin: Android trims the edges.
'Icons drawn.'
