# Run as a child PowerShell process. Only the disposable project is removed.
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$project='vmcheck'+[guid]::NewGuid().ToString('N')
$env:VM_DOMAIN='localhost'
$env:DB_PASSWORD=[guid]::NewGuid().ToString('N')
$env:JWT_SECRET=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N')
$compose=@('compose','-p',$project,'-f','compose.yaml','-f','rehearsal.yaml')
docker @compose config --quiet
if($LASTEXITCODE){throw 'Invalid configuration'}
try {
    docker @compose up --build -d
    if($LASTEXITCODE){
        docker @compose logs db --tail 30 | Select-String 'ERROR|denied|not found|failed|cannot|syntax|invalid|unknown'
        throw 'Build or startup failed'
    }
    $ready=$false
    for($i=0;$i -lt 60;$i++){
        try{
            $r=Invoke-RestMethod 'http://127.0.0.1:5199/api/products?size=1' -TimeoutSec 3
            if($r.totalElements -eq 88){$ready=$true;break}
        }catch{}
        Start-Sleep -Seconds 2
    }
    if(!$ready){docker @compose ps -a; docker @compose logs api web --tail 50 | Select-String "ERROR|Caused by|parsing|unrecognized";throw 'Isolated catalog unavailable'}
    $binding=docker @compose port web 80
    if($binding -ne '127.0.0.1:5199'){throw 'Unexpected web binding'}
    $env:VM_TEST_STACK=$project
    node ../frontend/tests/deployment.mjs
    if($LASTEXITCODE){throw 'Deployment checks failed'}
} finally {
    docker @compose down --volumes --rmi local
    if($LASTEXITCODE){throw "Check cleanup of $project"}
}