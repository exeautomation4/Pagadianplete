$port = 8080
$folder = "C:\Users\Admin\.gemini\antigravity-ide\scratch\pagadian-fare-calculator"

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")

# Attempt to bind to LAN IP so mobile phones on the same Wi-Fi can connect
try {
    $ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -like "192.168.*" -or $_.IPAddress -like "10.*" } | Select-Object -First 1).IPAddress
    if ($ip) {
        $listener.Prefixes.Add("http://${ip}:$port/")
    }
} catch {
    # Ignore if not elevated for LAN binding
}

try {
    $listener.Start()
    Write-Host "Server running at:"
    Write-Host "  - Local PC: http://localhost:$port/"
    if ($ip) {
        Write-Host "  - Phone (same Wi-Fi): http://${ip}:$port/"
    }
} catch {
    # Fallback to localhost only
    $listener = New-Object System.Net.HttpListener
    $listener.Prefixes.Add("http://localhost:$port/")
    $listener.Start()
    Write-Host "Server running at http://localhost:$port/"
}

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        
        $path = $request.Url.LocalPath
        if ($path -eq "/" -or $path -eq "") {
            $path = "/index.html"
        }
        
        $filePath = Join-Path $folder $path.TrimStart('/')
        
        if (Test-Path $filePath -PathType Leaf) {
            $content = [System.IO.File]::ReadAllBytes($filePath)
            
            $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
            $contentType = "text/plain"
            switch ($ext) {
                ".html"     { $contentType = "text/html; charset=utf-8" }
                ".css"      { $contentType = "text/css; charset=utf-8" }
                ".js"       { $contentType = "application/javascript; charset=utf-8" }
                ".json"     { $contentType = "application/json; charset=utf-8" }
                ".webmanifest" { $contentType = "application/manifest+json" }
                ".png"      { $contentType = "image/png" }
                ".jpg"      { $contentType = "image/jpeg" }
                ".svg"      { $contentType = "image/svg+xml" }
            }
            
            $response.ContentType = $contentType
            $response.ContentLength64 = $content.Length
            $response.OutputStream.Write($content, 0, $content.Length)
        } else {
            $response.StatusCode = 404
            $msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
            $response.OutputStream.Write($msg, 0, $msg.Length)
        }
        $response.Close()
    }
} finally {
    $listener.Stop()
}
