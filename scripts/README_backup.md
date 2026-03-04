# Backup privado no GitHub

## Pré-requisitos

- Git instalado
- GitHub CLI instalado (`gh`)
- Login no GitHub CLI

## Uso rápido

No terminal PowerShell, dentro da pasta do projeto:

```powershell
Set-Location "c:\Users\João Bosco\Origem Ads MVP\dashboard"
.\scripts\github_private_backup.ps1 -RepoName "origem-ads-backup"
```

## Opções

- `-RepoName "nome-do-repo"` define o nome do repositório.
- `-Owner "seu-usuario-ou-org"` força o owner (senão usa o usuário autenticado).
- `-SkipCommit` pula criação de commit e faz apenas push do estado já commitado.

## Comportamento

O script:

1. valida autenticação do GitHub CLI;
2. inicializa git se necessário;
3. cria commit de backup (se houver mudanças);
4. cria repositório privado no GitHub se não existir;
5. faz push da branch atual para `origin`.
