---
name: "KPIBoard App Control"
description: "Demarre, arrete, redemarre ou affiche le statut de l'application locale"
mode: agent
tools: [run_in_terminal]
argument-hint: "Action: start | stop | restart | status"
---

# KPIBoard App Control

Pilote l'application locale via le skill PowerShell du projet.

## Comportement attendu

1. Se placer a la racine du repository.
2. Charger le skill:

```powershell
. .\.github\skills\app-control-skill\script.ps1
```

3. Selon l'argument utilisateur, executer exactement une action:

- `start` -> `Start-KPIBoardApp`
- `stop` -> `Stop-KPIBoardApp`
- `restart` -> `Restart-KPIBoardApp`
- `status` -> `Get-KPIBoardAppStatus`

Si aucun argument n'est fourni, utiliser `status` par defaut.

## Reponse

- Afficher l'action executee
- Resumer le statut frontend (port 5173) et backend (port 3001)
- Si une erreur survient, proposer la commande suivante la plus utile (`status` ou `stop`)
