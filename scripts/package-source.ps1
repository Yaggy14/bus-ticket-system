$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$projectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$outputDir = Join-Path $projectRoot '.local'
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null
$archivePath = Join-Path $outputDir ('bus-ticket-system-source-' + (Get-Date -Format 'yyyyMMdd-HHmmssfff') + '.zip')
$excludedDirs = @('node_modules', '.local', '.git', 'dist', 'build')

function Add-SourceDirectory($directory, $archive) {
    foreach ($entry in (Get-ChildItem -LiteralPath $directory -Force)) {
        if (($entry.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            continue
        }
        if ($entry.PSIsContainer) {
            if ($excludedDirs -notcontains $entry.Name) {
                Add-SourceDirectory $entry.FullName $archive
            }
        } else {
            if (($entry.Name -like '.env*') -and ($entry.Name -ne '.env.example')) { continue }
            if ($entry.Extension -eq '.log') { continue }
            $relative = $entry.FullName.Substring($projectRoot.Length + 1).Replace('\', '/')
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $archive, $entry.FullName, $relative, [System.IO.Compression.CompressionLevel]::Optimal
            ) | Out-Null
        }
    }
}

$zip = [System.IO.Compression.ZipFile]::Open($archivePath, [System.IO.Compression.ZipArchiveMode]::Create)
try { Add-SourceDirectory $projectRoot $zip }
finally { $zip.Dispose() }
Write-Output "Source archive created: $archivePath"
