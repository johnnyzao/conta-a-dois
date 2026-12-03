param(
    [string] $PrivateKeyPath,
    [guid] $ApplicationId = [guid]::Empty
)

$ErrorActionPreference = 'Stop'
if (-not $PrivateKeyPath) {
    $PrivateKeyPath = (Read-Host 'Caminho do ficheiro .pem descarregado do Enable Banking').Trim().Trim('"')
}
$privateKeyFile = Get-Item -LiteralPath $PrivateKeyPath
if ($privateKeyFile.Extension -ne '.pem' -or $privateKeyFile.Length -gt 20000 -or
    [IO.File]::ReadAllText($privateKeyFile.FullName) -notmatch '^-----BEGIN (RSA )?PRIVATE KEY-----') {
    throw 'Escolhe o ficheiro .pem com a chave privada da aplicação.'
}
if ($ApplicationId -eq [guid]::Empty -and
    -not [guid]::TryParse($privateKeyFile.BaseName, [ref] $ApplicationId)) {
    $ApplicationId = [guid] (Read-Host 'ID da aplicação no painel do Enable Banking')
}

$directory = Join-Path $env:LOCALAPPDATA 'ContaADois\Banking'
$configFile = Join-Path $directory 'config.json'
$certificateFile = Join-Path $directory 'localhost.cer'
$pfxFile = Join-Path $directory 'localhost.pfx'
$destinationKey = Join-Path $directory 'enable-banking.pem'
[void] (New-Item -ItemType Directory -Path $directory -Force)

$saved = $null
if ((Test-Path -LiteralPath $configFile) -and (Test-Path -LiteralPath $pfxFile) -and
    (Test-Path -LiteralPath $certificateFile)) {
    $saved = Get-Content -LiteralPath $configFile -Raw -Encoding utf8 | ConvertFrom-Json
    $certificate = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($certificateFile)
}

if (-not $saved -or $certificate.NotAfter -le (Get-Date).AddDays(14)) {
    $randomBytes = New-Object 'byte[]' 24
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($randomBytes) }
    finally { $generator.Dispose() }
    $tlsPassphrase = [Convert]::ToBase64String($randomBytes)
    $pfxPassword = ConvertTo-SecureString $tlsPassphrase -AsPlainText -Force
    $certificateOptions = @{
        DnsName = 'localhost'
        Type = 'SSLServerAuthentication'
        CertStoreLocation = 'Cert:\CurrentUser\My'
        FriendlyName = 'Conta a Dois - retorno Santander'
        KeyExportPolicy = 'Exportable'
        TextExtension = @('2.5.29.19={critical}{text}ca=false')
        NotAfter = (Get-Date).AddYears(2)
    }
    $certificate = New-SelfSignedCertificate @certificateOptions
    [void] (Export-PfxCertificate -Cert $certificate -FilePath $pfxFile -Password $pfxPassword -Force)
    [void] (Export-Certificate -Cert $certificate -FilePath $certificateFile -Force)
} else {
    $tlsPassphrase = $saved.tlsPassphrase
}

if ($privateKeyFile.FullName -ne $destinationKey) {
    Copy-Item -LiteralPath $privateKeyFile.FullName -Destination $destinationKey -Force
}
$config = @{ applicationId = $ApplicationId.ToString(); tlsPassphrase = $tlsPassphrase } | ConvertTo-Json
[IO.File]::WriteAllText($configFile, $config, [Text.UTF8Encoding]::new($false))

if (-not (Test-Path -LiteralPath ('Cert:\CurrentUser\Root\' + $certificate.Thumbprint))) {
    Write-Host 'O certificado e apenas para o retorno HTTPS em localhost e fica na tua conta Windows.'
    $answer = Read-Host 'Confiar neste certificado local agora? [s/N]'
    if ($answer -match '^[sS]$') {
        [void] (Import-Certificate -FilePath $certificateFile -CertStoreLocation 'Cert:\CurrentUser\Root')
    } else {
        Write-Host 'Podes executar este comando novamente para ativar a confianca no certificado.'
    }
}

Write-Host 'Endereco de retorno: https://localhost:5179/banking/callback'
Write-Host 'Reinicia a Conta a Dois e abre Definicoes > Santander.'
