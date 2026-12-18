param([switch]$Integration,[switch]$AdminPreview,[switch]$Preview,[string]$MySqlBin='C:\Program Files\MySQL\MySQL Server 8.0\bin')
# Run in a child PowerShell process so credentials do not persist in a user shell.
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$env:VM_MAIL_FROM=" " # Keep test confirmations local.
$mysql=Join-Path $MySqlBin 'mysql.exe'
$daemon=Join-Path $MySqlBin 'mysqld.exe'
$jar=(Resolve-Path 'target\virtualmart-api.jar').Path
$java=if($env:JAVA_HOME){Join-Path $env:JAVA_HOME 'bin\java.exe'}else{'java.exe'}
function Get-AvailablePort {
    $listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0)
    $listener.Start()
    try { return $listener.LocalEndpoint.Port } finally { $listener.Stop() }
}
function New-TestSecret {
    $bytes=New-Object byte[] 36
    $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return [Convert]::ToBase64String($bytes)
}
$folderName='vm-api-'+[Guid]::NewGuid().ToString('N')
$root=Join-Path ([IO.Path]::GetFullPath($env:TEMP)) $folderName
$null=New-Item -ItemType Directory -Path $root
$data=Join-Path $root 'data'
$bootstrap=Join-Path $root 'bootstrap.sql'
$port=Get-AvailablePort
$opts=@('--no-defaults','--protocol=tcp','-h127.0.0.1',"-P$port",'-uroot','--get-server-public-key')
$api=$null
$server=$null
try {
    & $daemon --no-defaults --initialize-insecure "--datadir=$data" --console
    if($LASTEXITCODE){throw 'Temporary database initialization failed'}
    $env:MYSQL_PWD=New-TestSecret
    $env:DB_PASSWORD=New-TestSecret
    $env:DB_USERNAME='vm_check'
    $env:JWT_SECRET=New-TestSecret
    $env:VM_ADMIN_SETUP_KEY=(New-TestSecret).Replace('/','_').Replace('+','-')
    $env:DB_URL="jdbc:mysql://127.0.0.1:$port/virtualmart_db?allowPublicKeyRetrieval=true&sslMode=DISABLED"
    [IO.File]::WriteAllText($bootstrap,@"
ALTER USER 'root'@'localhost' IDENTIFIED BY '$env:MYSQL_PWD';
CREATE USER 'vm_check'@'127.0.0.1' IDENTIFIED BY '$env:DB_PASSWORD';
GRANT SELECT,INSERT,UPDATE,DELETE ON virtualmart_db.* TO 'vm_check'@'127.0.0.1';
"@)
    $server=Start-Process $daemon -WindowStyle Hidden -PassThru -ArgumentList @('--no-defaults',('--datadir="'+$data+'"'),('--init-file="'+$bootstrap+'"'),'--mysqlx=OFF','--bind-address=127.0.0.1',"--port=$port",'--console') -RedirectStandardError "$root\mysql.log"
    for($i=0;$i -lt 50;$i++){
        if($server.HasExited){throw 'Temporary MySQL exited'}
        Start-Sleep -Milliseconds 300
        $tcp=[Net.Sockets.TcpClient]::new()
        try {$tcp.Connect('127.0.0.1',$port);break} catch {} finally {$tcp.Dispose()}
    }
    $actual=& $mysql @opts --raw -N -e 'SELECT @@datadir'
    if(!$actual -or $actual.TrimEnd('\') -ne $data){throw 'Unexpected database instance'}
    Remove-Item -LiteralPath $bootstrap
    Push-Location ..\database
    try {
        & $mysql @opts -e 'source init.sql'
        if($LASTEXITCODE){throw 'Schema import failed'}
    } finally {Pop-Location}
    $env:VM_TEST_DB_PORT="$port"
    $env:VM_MYSQL=$mysql
    $env:SERVER_PORT=if($Preview){"8080"}else{"$(Get-AvailablePort)"}
    $env:SERVER_ADDRESS='127.0.0.1'
    $env:SPRING_PROFILES_ACTIVE='mysql'
    $env:VM_TEST_ORIGIN="http://127.0.0.1:$env:SERVER_PORT"
    $env:VM_PREVIEW_PORT=if($AdminPreview){"5176"}else{"$(Get-AvailablePort)"}
    $env:FRONTEND_ORIGINS="http://localhost:5173,http://127.0.0.1:5173,http://127.0.0.1:$env:VM_PREVIEW_PORT"
    Copy-Item -LiteralPath $jar -Destination "$root\server.jar"
    $jar="$root\server.jar"
    $api=Start-Process $java -WindowStyle Hidden -PassThru -WorkingDirectory $root -ArgumentList @('-jar',('"'+$jar+'"')) -RedirectStandardOutput "$root\app.log" -RedirectStandardError "$root\err.log"
    for($i=0;$i -lt 80;$i++){
        Start-Sleep -Milliseconds 500
        if($api.HasExited){throw 'Spring Boot exited'}
        if(Select-String -Quiet -Path "$root\app.log" -Pattern 'Started VirtualMartApplication'){break}
    }
    if($AdminPreview){
        $web=Start-Process node.exe -WindowStyle Hidden -PassThru -WorkingDirectory (Resolve-Path ..\frontend).Path -ArgumentList 'admin-preview.mjs' -RedirectStandardOutput "$root\preview.log" -RedirectStandardError "$root\preview-error.log"
        Start-Sleep -Seconds 3
        if($web.HasExited){throw 'Preview port 5176 unavailable'}
        $setupLink="http://127.0.0.1:5176/admin#setup=$env:VM_ADMIN_SETUP_KEY"
        $setupFile=Join-Path $env:LOCALAPPDATA 'VirtualMart-Market-Admin.url'
        [IO.File]::WriteAllText($setupFile,"[InternetShortcut]`r`nURL=$setupLink`r`n")
        Write-Host 'Open %LOCALAPPDATA%\VirtualMart-Market-Admin.url for first account setup. Preview expires in two hours.'
        $null=$api.WaitForExit(7200000)
        return
    }
    if($Preview){
        Write-Host 'Temporary checkout preview on localhost:8080. Expires after two hours.'
        $null=$api.WaitForExit(7200000)
        return
    }
    if($Integration){
        node ..\frontend\integration.mjs
        if($LASTEXITCODE){throw 'Browser integration failed'}
    }
    node .\api-check.mjs
    if($LASTEXITCODE){throw 'API verification failed'}
} catch {
    if(Test-Path "$root\app.log"){
        Get-Content "$root\app.log" | Select-String 'ERROR|Caused by:|Exception:' | Select-Object -Last 8
    }
    throw
} finally {
    if($web -and !$web.HasExited){$web.Kill();$web.WaitForExit()}
    if($api -and !$api.HasExited){$api.Kill();$api.WaitForExit()}
    if($server -and !$server.HasExited){
        & "$MySqlBin\mysqladmin.exe" @opts shutdown
        if(!$server.WaitForExit(15000)){throw 'Temporary database did not stop'}
    }
    $resolved=(Resolve-Path -LiteralPath $root).Path
    if($resolved -eq (Join-Path ([IO.Path]::GetFullPath($env:TEMP)) $folderName) -and $folderName -match '^vm-api-[a-f0-9]{32}$' -and !((Get-Item -LiteralPath $resolved).Attributes -band [IO.FileAttributes]::ReparsePoint)){
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}