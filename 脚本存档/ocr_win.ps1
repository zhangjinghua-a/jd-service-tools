$imgPath = "C:\Users\Administrator\Desktop\111.jpg"
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile($imgPath)
Write-Host "Size: $($img.Width) x $($img.Height)"
$img.Dispose()
