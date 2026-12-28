# Cria a chave que assina o APK. Rode UMA vez, no seu computador, e guarde o arquivo e a senha.
# Sem os dois, não dá para atualizar o aplicativo de quem já instalou. Nunca envie a chave para o GitHub.
$ErrorActionPreference = 'Stop'
$pasta = Join-Path $HOME 'chave-simulador'
$arquivo = Join-Path $pasta 'simulador.jks'
if (Test-Path $arquivo) { Write-Host "A chave já existe em $arquivo. Nada foi mudado."; exit }
if (-not (Get-Command keytool -ErrorAction SilentlyContinue)) { Write-Host 'Não achei o keytool. Instale o Java 17 (JDK) e tente de novo.'; exit 1 }
New-Item -ItemType Directory -Force $pasta | Out-Null
# O keytool pede a senha na tela: ela não fica no histórico do terminal
keytool -genkeypair -keystore $arquivo -storetype PKCS12 -alias simulador -keyalg RSA -keysize 4096 -validity 10000 -dname 'CN=Simulador de investimentos'
if ($LASTEXITCODE -ne 0) { exit 1 }
[Convert]::ToBase64String([IO.File]::ReadAllBytes($arquivo)) | Set-Clipboard
Write-Host "`nChave criada em $arquivo"
Write-Host 'O conteúdo dela está copiado. No GitHub: Settings > Secrets and variables > Actions > New repository secret'
Write-Host '  1. Nome ANDROID_CHAVE: cole (Ctrl+V)'
Write-Host '  2. Nome ANDROID_SENHA: digite a senha que você criou'
Write-Host 'Depois copie a pasta para um lugar seguro, como um pendrive.'
