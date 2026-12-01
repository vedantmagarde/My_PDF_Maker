$wscript = New-Object -ComObject WScript.Shell

$projectDir = "C:\CODES__SSD512\My_PDF_Maker"
$launchBat = "$projectDir\Launch-PDF-Studio.bat"
$stopBat = "$projectDir\Stop-PDF-Studio.bat"

$startMenuPrograms = [System.IO.Path]::Combine($env:APPDATA, "Microsoft\Windows\Start Menu\Programs")
$desktop = [System.Environment]::GetFolderPath("Desktop")

$startMenuShortcutPath = Join-Path $startMenuPrograms "Offline Image-to-PDF Studio.lnk"
$shortcut = $wscript.CreateShortcut($startMenuShortcutPath)
$shortcut.TargetPath = $launchBat
$shortcut.WorkingDirectory = $projectDir
$shortcut.Description = "Launch Offline Image-to-PDF Studio"
$shortcut.IconLocation = "$env:SystemRoot\System32\shell32.dll,70"
$shortcut.Save()
Write-Host "Created Start Menu Shortcut: $startMenuShortcutPath"

$aliasShortcutPath = Join-Path $startMenuPrograms "PDF Studio.lnk"
$aliasShortcut = $wscript.CreateShortcut($aliasShortcutPath)
$aliasShortcut.TargetPath = $launchBat
$aliasShortcut.WorkingDirectory = $projectDir
$aliasShortcut.Description = "Launch Offline Image-to-PDF Studio"
$aliasShortcut.IconLocation = "$env:SystemRoot\System32\shell32.dll,70"
$aliasShortcut.Save()
Write-Host "Created Start Menu Alias Shortcut: $aliasShortcutPath"

$desktopShortcutPath = Join-Path $desktop "Offline Image-to-PDF Studio.lnk"
$desktopShortcut = $wscript.CreateShortcut($desktopShortcutPath)
$desktopShortcut.TargetPath = $launchBat
$desktopShortcut.WorkingDirectory = $projectDir
$desktopShortcut.Description = "Launch Offline Image-to-PDF Studio"
$desktopShortcut.IconLocation = "$env:SystemRoot\System32\shell32.dll,70"
$desktopShortcut.Save()
Write-Host "Created Desktop Shortcut: $desktopShortcutPath"

$stopShortcutPath = Join-Path $startMenuPrograms "Stop PDF Studio.lnk"
$stopShortcut = $wscript.CreateShortcut($stopShortcutPath)
$stopShortcut.TargetPath = $stopBat
$stopShortcut.WorkingDirectory = $projectDir
$stopShortcut.Description = "Stop Offline Image-to-PDF Studio"
$stopShortcut.IconLocation = "$env:SystemRoot\System32\shell32.dll,27"
$stopShortcut.Save()
Write-Host "Created Stop Shortcut: $stopShortcutPath"

Write-Host "`nAll shortcuts created successfully! Windows Search will now index them."
