# Cria a chave que assina o APK. Rode UMA vez, no seu computador, e guarde o arquivo e a senha.
# Sem os dois, não dá para atualizar o aplicativo de quem já instalou. Nunca envie a chave para o GitHub.
$ErrorActionPreference = 'Stop'
$pasta = Join-Path $HOME 'chave-rendario'
$arquivo = Join-Path $pasta 'rendario.jks'

function CopiarChave {
  [Convert]::ToBase64String([IO.File]::ReadAllBytes($arquivo)) | Set-Clipboard
  Write-Host ''
  Start-Process 'https://github.com/MitchellSec/simulador-investimentos/settings/secrets/actions'
  Write-Host 'A chave foi copiada e o GitHub abriu no navegador. Se nao abriu: Settings, Secrets and variables, Actions.'
  Write-Host 'Se o nome ja estiver na lista, clique no lapis ao lado dele. Se nao estiver, use New repository secret.'
  Write-Host '  1. Nome ANDROID_CHAVE. No campo Secret, cole com Ctrl+V.'
  Write-Host '  2. Nome ANDROID_SENHA. No campo Secret, digite a senha que voce criou.'
  Read-Host 'Depois de salvar o ANDROID_CHAVE, aperte Enter para limpar a area de transferencia' | Out-Null
  Set-Clipboard -Value ' '
  Write-Host "Pronto. Copie a pasta $pasta para um pendrive ou outro lugar seguro."
}

if (Test-Path $arquivo) { Write-Host "A chave ja existe em $arquivo. Nada foi mudado."; CopiarChave; exit }

# Procura o keytool: no caminho do Windows, no Java instalado, no Android Studio e no Java que vem com o VS Code
$keytool = (Get-Command keytool -ErrorAction SilentlyContinue).Source
if (-not $keytool) {
  $lugares = @(
    "$env:JAVA_HOME\bin\keytool.exe",
    "$env:ProgramFiles\*\*\bin\keytool.exe",
    "$env:ProgramFiles\Android\Android Studio\jbr\bin\keytool.exe",
    "$env:LOCALAPPDATA\Programs\*\*\bin\keytool.exe",
    "$HOME\.vscode\extensions\redhat.java-*\jre\*\bin\keytool.exe",
    "$HOME\.jdks\*\bin\keytool.exe"
  )
  $keytool = Get-ChildItem -Path $lugares -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $keytool) {
  Write-Host 'Nao achei o Java neste computador. Instale com o comando abaixo, feche o PowerShell e rode este arquivo de novo:'
  Write-Host '  winget install EclipseAdoptium.Temurin.17.JDK'
  exit 1
}

New-Item -ItemType Directory -Force $pasta | Out-Null
Write-Host 'Crie uma senha com 6 ou mais letras e numeros, sem acento nem espaco. Ela nao aparece enquanto voce digita. Anote em um lugar seguro.'
# O keytool pede a senha na tela: ela não fica no histórico do terminal
& $keytool -genkeypair -keystore $arquivo -storetype PKCS12 -alias simulador -keyalg RSA -keysize 4096 -validity 10000 -dname 'CN=Rendario'
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $arquivo)) { Write-Host 'A chave nao foi criada. Rode de novo.'; exit 1 }
Write-Host "Chave criada em $arquivo"
CopiarChave
