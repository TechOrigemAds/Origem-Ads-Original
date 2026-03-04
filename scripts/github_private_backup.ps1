param(
  [string]$RepoName = "origem-ads-backup",
  [string]$Owner = "",
  [switch]$SkipCommit
)

$ErrorActionPreference = "Stop"

function Invoke-Git([string[]]$GitArgs) {
  & git @GitArgs
  if ($LASTEXITCODE -ne 0) {
    throw "git $($GitArgs -join ' ') failed"
  }
}

function Invoke-Gh([string[]]$GhArgs) {
  $ghPath = "C:\Program Files\GitHub CLI\gh.exe"
  if (Test-Path $ghPath) {
    & $ghPath @GhArgs
  } else {
    & gh @GhArgs
  }

  if ($LASTEXITCODE -ne 0) {
    throw "gh $($GhArgs -join ' ') failed"
  }
}

Write-Host "[1/6] Validando GitHub CLI..."
$ghPath = "C:\Program Files\GitHub CLI\gh.exe"
if (-not (Test-Path $ghPath)) {
  throw "GitHub CLI não encontrado. Instale: winget install --id GitHub.cli -e --source winget"
}

Write-Host "[2/6] Validando autenticação GitHub..."
$prevErrorAction = $ErrorActionPreference
$ErrorActionPreference = "SilentlyContinue"
& $ghPath auth status -h github.com *> $null
$authExit = $LASTEXITCODE
$ErrorActionPreference = $prevErrorAction

if ($authExit -ne 0) {
  Write-Host "Login necessário. Abrindo autenticação no navegador..."
  & $ghPath auth login -h github.com -p https -w
  if ($LASTEXITCODE -ne 0) {
    throw "Não foi possível autenticar no GitHub. Execute novamente após concluir o login."
  }
}

& $ghPath auth status -h github.com

Write-Host "[3/6] Inicializando git local (se necessário)..."
$insideRepo = Test-Path ".git"

if (-not $insideRepo) {
  Invoke-Git -GitArgs @("init")
  Invoke-Git -GitArgs @("checkout", "-B", "main")
}

$branch = ([string](& git branch --show-current)).Trim()
if ([string]::IsNullOrWhiteSpace($branch) -or $branch -eq "HEAD") {
  Invoke-Git -GitArgs @("checkout", "-B", "main")
  $branch = "main"
}

if ([string]::IsNullOrWhiteSpace($Owner)) {
  $Owner = (& $ghPath api user --jq ".login").Trim()
  if ([string]::IsNullOrWhiteSpace($Owner)) {
    throw "Não foi possível resolver o usuário dono do repositório no GitHub."
  }
}

$fullRepo = "$Owner/$RepoName"

# Ensure local git identity exists to allow first commit in fresh machines
$prevErrorAction = $ErrorActionPreference
$ErrorActionPreference = "SilentlyContinue"
$currentGitNameRaw = & git config --get user.name 2>$null
$currentGitNameExit = $LASTEXITCODE
$currentGitEmailRaw = & git config --get user.email 2>$null
$currentGitEmailExit = $LASTEXITCODE
$ErrorActionPreference = $prevErrorAction

$currentGitName = if ($currentGitNameExit -eq 0) { ([string]$currentGitNameRaw).Trim() } else { "" }
$currentGitEmail = if ($currentGitEmailExit -eq 0) { ([string]$currentGitEmailRaw).Trim() } else { "" }

if ([string]::IsNullOrWhiteSpace($currentGitName)) {
  $prevErrorAction = $ErrorActionPreference
  $ErrorActionPreference = "SilentlyContinue"
  $displayNameRaw = & $ghPath api user --jq ".name" 2>$null
  $displayNameExit = $LASTEXITCODE
  $ErrorActionPreference = $prevErrorAction

  $displayName = if ($displayNameExit -eq 0) { ([string]$displayNameRaw).Trim() } else { "" }
  if ([string]::IsNullOrWhiteSpace($displayName)) {
    $displayName = $Owner
  }

  Invoke-Git -GitArgs @("config", "user.name", $displayName)
}

if ([string]::IsNullOrWhiteSpace($currentGitEmail)) {
  $fallbackEmail = "$Owner@users.noreply.github.com"
  Invoke-Git -GitArgs @("config", "user.email", $fallbackEmail)
}

Write-Host "[4/6] Preparando commit de backup..."
if (-not $SkipCommit) {
  Invoke-Git -GitArgs @("add", ".")

  $prevErrorAction = $ErrorActionPreference
  $ErrorActionPreference = "SilentlyContinue"
  & git diff --cached --quiet
  $hasStagedChanges = $LASTEXITCODE -ne 0
  $ErrorActionPreference = $prevErrorAction

  if ($hasStagedChanges) {
    $backupMessage = "backup: Origem Ads $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
    & git commit -m $backupMessage
    if ($LASTEXITCODE -ne 0) {
      throw "Falha ao criar commit. Verifique git config user.name/user.email."
    }
  } else {
    Write-Host "Sem mudanças para commit; seguindo com push." 
  }
}

Write-Host "[5/6] Criando/validando repositório privado no GitHub..."
$repoExists = $true
$prevErrorAction = $ErrorActionPreference
$ErrorActionPreference = "SilentlyContinue"
& $ghPath repo view $fullRepo --json name --jq ".name" *> $null
$repoViewExit = $LASTEXITCODE
$ErrorActionPreference = $prevErrorAction

if ($repoViewExit -ne 0) {
  $repoExists = $false
}

if (-not $repoExists) {
  Invoke-Gh -GhArgs @(
    "repo", "create", $fullRepo,
    "--private",
    "--source", ".",
    "--remote", "origin",
    "--push",
    "--description", "Backup repository for Origem Ads"
  )
} else {
  $remotes = (& git remote)
  if ($remotes -notcontains "origin") {
    Invoke-Git -GitArgs @("remote", "add", "origin", "https://github.com/$fullRepo.git")
  }

  & git push -u origin $branch
  if ($LASTEXITCODE -ne 0) {
    throw "Falha no push para origin/$branch"
  }
}

Write-Host "[6/6] Backup concluído com sucesso: https://github.com/$fullRepo"
