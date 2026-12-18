param([switch]$NoBrowser,[switch]$Standalone,[switch]$Existing)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$homeDir=Join-Path $env:LOCALAPPDATA 'VirtualMart'
$myBin='C:\Program Files\MySQL\MySQL Server 8.0\bin'
$mysql=Join-Path $myBin 'mysql.exe'
function New-MartKey {
    $bytes=New-Object byte[] 36
    $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
    try {$rng.GetBytes($bytes)} finally {$rng.Dispose()}
    return [Convert]::ToBase64String($bytes).Replace('+','-').Replace('/','_')
}
function Test-MartPort([int]$port){
    $client=New-Object Net.Sockets.TcpClient
    try {$client.Connect('127.0.0.1',$port); return $true} catch {return $false} finally {$client.Dispose()}
}
function Protect-MartKey($value){ConvertTo-SecureString $value -AsPlainText -Force}
function Read-MartKey($secret){[Net.NetworkCredential]::new('local',$secret).Password}
[void](New-Item -ItemType Directory -Path $homeDir -Force)

$settings=Join-Path $homeDir 'database.xml'
if(!(Test-Path $settings)){
    if(!$Standalone -and !$Existing){throw 'Choose -Standalone for dedicated MySQL or -Existing for MySQL80.'}
    $port=if($Standalone){3307}else{3306}
    if($Standalone -and (Test-MartPort 3307)){throw 'Port 3307 is already in use'}
    $config=[PSCustomObject]@{
        port=$port
        user='mart_'+[guid]::NewGuid().ToString('N').Substring(0,10)
        password=Protect-MartKey (New-MartKey)
        jwt=Protect-MartKey (New-MartKey)
        setup=Protect-MartKey (New-MartKey)
        manager=if($Standalone){Protect-MartKey (New-MartKey)}else{$null}
    }
    if($Standalone){$config|Export-Clixml $settings}
}else{
    $config=Import-Clixml $settings
    $port=$config.port
}
$localData=Join-Path $homeDir 'mysql-data'
$setupDone=Join-Path $homeDir 'initialized'
$opts=@('--no-defaults','--protocol=tcp','-h127.0.0.1',"-P$port",'--ssl-mode=REQUIRED','-N')
if($port -eq 3307){
    $daemon=Join-Path $myBin 'mysqld.exe'
    $env:MYSQL_PWD=Read-MartKey $config.manager
    $initFile=Join-Path $homeDir 'first-start.sql'
    if(!(Test-Path "$localData\mysql")){
        & $daemon --no-defaults --initialize-insecure "--datadir=$localData" "--log-error=$homeDir\initialize.log"
        if($LASTEXITCODE){throw 'MySQL data initialization failed'}
        [IO.File]::WriteAllText($initFile,"ALTER USER 'root'@'localhost' IDENTIFIED BY '$env:MYSQL_PWD';")
    }
    if(!(Test-MartPort 3307)){
        $argsDb=@('--no-defaults',('--datadir="'+$localData+'"'),'--mysqlx=OFF','--bind-address=127.0.0.1','--port=3307','--console')
        if(Test-Path $initFile){$argsDb+=('--init-file="'+$initFile+'"')}
        $dbProcess=Start-Process $daemon -ArgumentList $argsDb -WindowStyle Hidden -PassThru -RedirectStandardError "$homeDir\mysql.log"
        for($i=0;$i -lt 80;$i++){
            if($dbProcess.HasExited){throw "MySQL stopped. See $homeDir\mysql.log"}
            if(Test-MartPort 3307){break}
            Start-Sleep -Milliseconds 300
        }
    }
    $actual=& $mysql @opts -uroot --raw -e 'SELECT @@datadir'
    if(!$actual -or $actual.TrimEnd('\') -ne $localData){throw 'Unexpected MySQL installation on port 3307'}
    if(Test-Path $initFile){Remove-Item -LiteralPath $initFile}
}
if(!(Test-Path $setupDone)){
    $manager='root'
    if($port -eq 3306){
        $credential=Get-Credential -UserName root -Message 'MySQL80 database administrator for VirtualMart installation'
        if(!$credential){throw 'Setup cancelled'}
        $manager=$credential.UserName
        $env:MYSQL_PWD=$credential.GetNetworkCredential().Password
        $tables=& $mysql @opts "--user=$manager" -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='virtualmart_db'"
        if($LASTEXITCODE){throw 'MySQL80 login failed'}
        if([int]$tables -gt 0){throw 'Existing virtualmart_db found. Review before importing.'}
        $config|Export-Clixml $settings
    }
    Push-Location ..\database
    try {
        & $mysql @opts "--user=$manager" -e 'source init.sql'
        if($LASTEXITCODE){throw 'Database import failed'}
        $appPass=Read-MartKey $config.password
        $appName=$config.user
        $grant="CREATE USER IF NOT EXISTS '$appName'@'127.0.0.1' IDENTIFIED BY '$appPass'; GRANT SELECT,INSERT,UPDATE,DELETE ON virtualmart_db.* TO '$appName'@'127.0.0.1';"
        $grant | & $mysql @opts "--user=$manager"
        if($LASTEXITCODE){throw 'Application user setup failed'}
        Set-Content -LiteralPath $setupDone -Value $port
    }finally{Pop-Location}
}

$env:DB_USERNAME=$config.user
$env:DB_PASSWORD=Read-MartKey $config.password
$env:MYSQL_PWD=$env:DB_PASSWORD
$env:JWT_SECRET=Read-MartKey $config.jwt
$env:DB_URL="jdbc:mysql://127.0.0.1:$port/virtualmart_db?sslMode=REQUIRED&connectionTimeZone=UTC"
$env:SPRING_PROFILES_ACTIVE='mysql'
$env:SERVER_ADDRESS='127.0.0.1'
$env:SERVER_PORT='8081'
$env:FRONTEND_ORIGINS='http://127.0.0.1:5177,http://localhost:5177,http://localhost:5173,http://127.0.0.1:5173'
$opts=@('--no-defaults','--protocol=tcp','-h127.0.0.1',"-P$port","-u$env:DB_USERNAME",'--ssl-mode=REQUIRED','-N','virtualmart_db')
$admins=& $mysql @opts -e "SELECT COUNT(*) FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE r.code='ADMIN'"
if($LASTEXITCODE){throw 'Application database login failed'}
& $mysql @opts -e "SELECT DATABASE(),@@port,COUNT(*) AS products FROM products; SELECT COUNT(*) FROM product_shelf_positions;"
Remove-Item Env:MYSQL_PWD
$env:VM_ADMIN_SETUP_KEY=Read-MartKey $config.setup
$java=(Get-ChildItem "$HOME\.jdks\jdk-21*\bin\java.exe" | Select-Object -First 1).FullName
if(!$java){$java=(Get-Command java.exe).Source}
if(!(Test-Path 'target\virtualmart-api.jar')){& .\mvnw.cmd -B -ntp package; if($LASTEXITCODE){throw 'Build failed'}}
if(!(Test-MartPort 8081)){
    Copy-Item -LiteralPath 'target\virtualmart-api.jar' -Destination "$homeDir\api.jar" -Force
    $api=Start-Process $java -WindowStyle Hidden -PassThru -WorkingDirectory $homeDir -ArgumentList '-jar api.jar' -RedirectStandardOutput "$homeDir\app.log" -RedirectStandardError "$homeDir\err.log"
    for($i=0;$i -lt 100;$i++){
        if($api.HasExited){throw "Backend stopped. See $homeDir\app.log"}
        if(Test-MartPort 8081){break}
        Start-Sleep -Milliseconds 500
    }
    $api.Id | Set-Content "$homeDir\api.pid"
}elseif(!(Test-Path "$homeDir\api.pid") -or !(Get-Process -Id (Get-Content "$homeDir\api.pid") -ErrorAction SilentlyContinue)){throw 'Port 8081 is occupied by another server'}
Remove-Item Env:DB_PASSWORD,Env:JWT_SECRET,Env:VM_ADMIN_SETUP_KEY
$null=Invoke-RestMethod 'http://127.0.0.1:8081/api/products?size=1'
Set-Location ..\frontend
if(!(Test-Path 'dist\index.html')){& npm.cmd run build; if($LASTEXITCODE){throw 'Frontend build failed'}}
if(!(Test-MartPort 5177)){
    $web=Start-Process node.exe -WindowStyle Hidden -PassThru -WorkingDirectory $PWD.Path -ArgumentList 'local-store.mjs' -RedirectStandardOutput "$homeDir\web.log" -RedirectStandardError "$homeDir\web-error.log"
    for($i=0;$i -lt 30;$i++){
        if($web.HasExited){throw "Frontend stopped. See $homeDir\web-error.log"}
        if(Test-MartPort 5177){break}
        Start-Sleep -Milliseconds 300
    }
    $web.Id | Set-Content "$homeDir\web.pid"
}elseif(!(Test-Path "$homeDir\web.pid") -or !(Get-Process -Id (Get-Content "$homeDir\web.pid") -ErrorAction SilentlyContinue)){throw 'Port 5177 is occupied by another server'}
$origin='http://127.0.0.1:5177'
$catalog=Invoke-RestMethod "$origin/api/products?size=1"
Write-Host "VirtualMart ready at $origin with $($catalog.totalElements) products."
if([int]$admins -eq 0){
    $setupFile=Join-Path $homeDir 'Create admin.url'
    [IO.File]::WriteAllText($setupFile,"[InternetShortcut]"+[Environment]::NewLine+"URL=$origin/admin#setup=$(Read-MartKey $config.setup)")
    Write-Host 'First admin setup available in %LOCALAPPDATA%\VirtualMart\Create admin.url'
    if(!$NoBrowser){Start-Process -FilePath $setupFile}
}elseif(!$NoBrowser){Start-Process -FilePath $origin}
