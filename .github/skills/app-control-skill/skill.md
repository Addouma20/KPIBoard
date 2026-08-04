# KPIBoard App Control Skill

## Description

Skill PowerShell pour **demarrer**, **arreter**, **redemarrer** et **verifier l'etat** de l'application KPIBoard (frontend Vite + backend Node/TS).

## Chargement

```powershell
. .\.github\skills\app-control-skill\script.ps1
```

## Commandes

```powershell
Start-KPIBoardApp
Stop-KPIBoardApp
Restart-KPIBoardApp
Get-KPIBoardAppStatus
```

## Alias rapides

```powershell
kpiboard-start
kpiboard-stop
kpiboard-restart
kpiboard-status
```

## Details techniques

- Frontend: `npm run dev -- --host 0.0.0.0 --port 5173`
- Backend: `npm run dev:server`
- PIDs stockes dans `.github/skills/app-control-skill/.runtime/`
- Logs rediriges vers:
  - `.github/skills/app-control-skill/.runtime/frontend.log`
  - `.github/skills/app-control-skill/.runtime/frontend.err.log`
  - `.github/skills/app-control-skill/.runtime/backend.log`
  - `.github/skills/app-control-skill/.runtime/backend.err.log`

## Quick Start

```powershell
# 1) Charger le skill
. .\.github\skills\app-control-skill\script.ps1

# 2) Demarrer les deux serveurs
kpiboard-start

# 3) Verifier l'etat
kpiboard-status

# 4) Arreter les deux serveurs
kpiboard-stop
```

## Depannage

| Probleme | Cause probable | Solution |
|----------|----------------|----------|
| `npm.cmd` introuvable | Node.js non installe ou PATH invalide | Installer Node.js et relancer le terminal |
| `node_modules` absent | Dependances non installees | Executer `npm install` a la racine du projet |
| Port deja utilise | Un autre process ecoute sur 5173/3001 | `kpiboard-stop` puis relancer |
