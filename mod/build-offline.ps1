param(
    [string]$ModrinthRoot = (Join-Path $env:APPDATA 'ModrinthApp'),
    [string]$Profile = 'Fabric 1.21.11',
    [string]$LoaderVersion = '0.19.2',
    [string]$AsmVersion = '9.9'
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$meta = Join-Path $ModrinthRoot 'meta'
$libs = Join-Path $meta 'libraries'
$build = Join-Path $root '.build'
$dist = Join-Path $root 'dist'
$classes = Join-Path $build 'classes'
New-Item -ItemType Directory -Force -Path $build,$dist,$classes | Out-Null
$loader = Join-Path $libs "net\fabricmc\fabric-loader\$LoaderVersion\fabric-loader-$LoaderVersion.jar"
$asm = Get-ChildItem -LiteralPath (Join-Path $libs 'org\ow2\asm') -Recurse -Filter "*$AsmVersion.jar" | ForEach-Object {$_.FullName}
$mc = Join-Path $meta "versions\1.21.11-$LoaderVersion\1.21.11-$LoaderVersion.jar"
$map = Join-Path $libs 'net\fabricmc\intermediary\1.21.11\intermediary-1.21.11.jar'
$processed = Join-Path $ModrinthRoot "profiles\$Profile\.fabric\processedMods"
foreach($p in @($loader,$mc,$map,$processed)){if (!(Test-Path -LiteralPath $p)){throw "Missing installed dependency: $p"}}
$remapped = Join-Path $build 'mc-remapped.jar'
if (!(Test-Path -LiteralPath $remapped)) {
    $cp = (@($loader)+$asm) -join ';'
    javac -cp $cp -d $build (Join-Path $PSScriptRoot 'tools\RemapMinecraft.java')
    if($LASTEXITCODE){throw 'Remapping helper compile failed'}
    java -Xmx2G -cp "$build;$cp" RemapMinecraft $mc $map $remapped
    if($LASTEXITCODE){throw 'Minecraft remapping failed'}
}
$cp = @($remapped,$loader,(Join-Path $libs 'com\google\code\gson\gson\2.13.2\gson-2.13.2.jar'))
$cp += Join-Path $libs 'com\mojang\authlib\7.0.61\authlib-7.0.61.jar'
$cp += Get-ChildItem -LiteralPath $processed -Filter '*.jar' | Where-Object {$_.Name -match '^fabric-(api-base|command-api-v2|message-api-v1)'} | ForEach-Object {$_.FullName}
foreach($dep in @('com\mojang\brigadier','com\mojang\datafixerupper','com\google\guava\guava','it\unimi\dsi\fastutil','org\jetbrains\annotations')) {
    $dir=Join-Path $libs $dep
    if(Test-Path -LiteralPath $dir){$cp+=(Get-ChildItem -LiteralPath $dir -Recurse -Filter '*.jar' | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName}
}
$src = Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'src\main\java') -Recurse -Filter '*.java' | ForEach-Object {$_.FullName}
javac --release 21 -proc:none -cp ($cp -join ';') -d $classes $src
if($LASTEXITCODE){throw 'Clere compile failed'}
$testclasses = Join-Path $build 'testclasses'
New-Item -ItemType Directory -Force -Path $testclasses | Out-Null
javac --release 21 -cp $classes -d $testclasses (Join-Path $PSScriptRoot 'tools\AnnouncementTest.java')
if($LASTEXITCODE){throw 'Parser test compile failed'}
java -cp "$classes;$testclasses" AnnouncementTest
if($LASTEXITCODE){throw 'Parser tests failed'}
# Mirror the Worker roster locally so unlisted clients make no network requests.
$roster = Get-Content -Raw (Join-Path $root 'backend/src/roster.js')
$accounts = [regex]::Matches($roster, '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}') | ForEach-Object { $_.Value }
if ($accounts.Count -ne 10) { throw 'Expected ten approved Minecraft accounts' }
$accounts | Set-Content -Encoding ascii (Join-Path $classes 'clere-reporters.txt')
$jar = Join-Path $dist 'clere-0.4.0+1.21.11.jar'
jar --create --file $jar -C $classes . -C (Join-Path $PSScriptRoot 'src\main\resources') .
if($LASTEXITCODE){throw 'Packaging failed'}
Write-Output "Built: $jar"
