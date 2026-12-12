# Runs the app on this computer only, at http://localhost:5173
param([int]$Port = 5173)
$root = Split-Path -Parent $PSScriptRoot
$types = @{
    '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'; '.webmanifest' = 'application/manifest+json; charset=utf-8'
    '.png' = 'image/png'; '.svg' = 'image/svg+xml'
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Game On Family is running at http://localhost:$Port"
try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $response = $context.Response
        try {
            $name = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart('/')
            if ($name -eq '' -or $name.EndsWith('/')) { $name += 'index.html' }
            $file = [IO.Path]::GetFullPath((Join-Path $root $name))
            $response.Headers.Add('Cache-Control', 'no-cache')
            if ($file.StartsWith($root + '\') -and [IO.File]::Exists($file)) {
                $bytes = [IO.File]::ReadAllBytes($file)
                $type = $types[[IO.Path]::GetExtension($file).ToLower()]
                if (-not $type) { $type = 'application/octet-stream' }
                $response.ContentType = $type
            } else {
                $response.StatusCode = 404
                $bytes = [Text.Encoding]::UTF8.GetBytes('Not found')
            }
            $response.ContentLength64 = $bytes.Length
            if ($context.Request.HttpMethod -ne 'HEAD') { $response.OutputStream.Write($bytes, 0, $bytes.Length) }
        } catch { Write-Host "Error: $($_.Exception.Message)" }
        finally { try { $response.Close() } catch {} }
    }
} finally { $listener.Stop() }
