# Déploiement KPIBoard sur Ubuntu 24.04

Ce guide déploie KPIBoard sur une VM Ubuntu en utilisant Node.js, PM2 et le port 8080.

## 1. Prérequis VM

Se connecter en SSH :

```bash
ssh sofkpiaiqa_adammak@10.241.109.121
```

Installer Node.js 20 LTS et PM2 :

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
node -v
pm2 -v
```

Créer le dossier de déploiement et ouvrir le port :

```bash
sudo mkdir -p /opt/kpiboard
sudo chown $USER:$USER /opt/kpiboard
sudo ufw allow OpenSSH
sudo ufw allow 8080/tcp
sudo ufw status
```

## 2. Générer le livrable localement

Depuis le poste de développement, dans le dossier KPIBoard :

```powershell
npm ci
npm run typecheck
npm test
npm run build
```

Le build frontend est créé dans `dist/client`.

## 3. Transférer les fichiers vers la VM

Depuis le dossier local `D:\technique\KPIBoard`, lancer la commande suivante dans une seule ligne :

```powershell
scp -r .\dist .\src .\package.json .\package-lock.json .\ecosystem.config.cjs .\tsconfig.json sofkpiaiqa_adammak@10.241.109.121:/opt/kpiboard/
```

Le mot de passe SSH est demandé après le lancement de la commande. Il ne doit pas être inscrit dans la commande.

## 4. Créer la configuration de production

Sur la VM :

```bash
nano /opt/kpiboard/.env
```

Ajouter les valeurs suivantes et remplacer les valeurs Jira par celles du compte utilisé :

```dotenv
PORT=8080
JIRA_URL=https://portail.agir.orange.com
JIRA_EMAIL=prenom.nom@orange.com
JIRA_TOKEN=
JIRA_PROJECT_KEY=CONTRASTE
CACHE_TTL_SECONDS=300
WORKFLOW_SERVICE_ACCOUNT=workflow-bot
JIRA_ITERATIONS_FIELD=customfield_10020
```

Laisser `JIRA_TOKEN` vide pour afficher la page de connexion Jira au lancement. Chaque utilisateur renseigne alors son token dans l'application.

Dans nano : `Ctrl+O`, Entrée, puis `Ctrl+X` pour enregistrer et quitter.

## 5. Installer et démarrer l'application

Sur la VM :

```bash
cd /opt/kpiboard
npm ci
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

La dernière commande affiche une commande commençant par `sudo env`. La copier et l'exécuter une seule fois pour redémarrer automatiquement PM2 après un reboot de la VM.

Vérifier le statut :

```bash
pm2 status
curl http://localhost:8080/api/auth/status
```

L'application est accessible à l'adresse :

```text
http://10.241.109.121:8080/
```

## 6. Commandes PM2 courantes

```bash
pm2 status
pm2 logs kpiboard
pm2 logs kpiboard --lines 50 --nostream
pm2 restart kpiboard
pm2 stop kpiboard
pm2 start kpiboard
pm2 delete kpiboard
pm2 save
```

- `restart` : recharge le code et les variables du fichier `.env`.
- `stop` : arrête l'application sans supprimer sa configuration.
- `start` : redémarre une application précédemment arrêtée.
- `delete` : supprime l'application de PM2.
- `logs` : affiche les erreurs et messages du serveur.

## 7. Mettre à jour l'application

Sur le poste local :

```powershell
npm ci
npm run typecheck
npm test
npm run build
scp -r .\dist .\src .\package.json .\package-lock.json .\ecosystem.config.cjs .\tsconfig.json sofkpiaiqa_adammak@10.241.109.121:/opt/kpiboard/
```

Puis sur la VM :

```bash
cd /opt/kpiboard
npm ci
pm2 restart kpiboard
pm2 save
```

Ne pas remplacer `/opt/kpiboard/.env` : il contient les paramètres et secrets propres à la VM.

## 8. Diagnostic rapide

Si PM2 indique `stopped` ou `errored` :

```bash
pm2 logs kpiboard --lines 50 --nostream
ls -la /opt/kpiboard/.env
ls /opt/kpiboard/node_modules/.bin/tsx
ls /opt/kpiboard/dist/client/index.html
```

Si l'URL ne répond pas depuis le poste local mais fonctionne avec `curl` sur la VM, vérifier le firewall :

```bash
sudo ufw status
sudo ss -ltnp | grep 8080
```
