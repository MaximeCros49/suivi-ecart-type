# Suivi perso écart-type maxou

Version statique pour GitHub Pages, connectée au projet Supabase **suivi-ecart-type** déjà configuré.

## 1. Créer le compte de connexion

Dans Supabase : https://supabase.com/dashboard/project/jnoifupaznljrbazxuix/auth/users

- Ouvrir Authentication → Users → Add user → Create user.
- Saisir ton adresse e-mail et choisir un mot de passe solide et unique. Cocher la confirmation automatique de l'adresse si proposée.
- Dans Authentication → Sign In / Providers, désactiver l'inscription de nouveaux utilisateurs (Allow new users to sign up), tout en gardant la connexion email activée.
- Ne pas communiquer le mot de passe, ni le publier dans GitHub.

## 2. Mettre le site en ligne

1. Créer un dépôt GitHub nommé `suivi-ecart-type`.
2. Décompresser le ZIP et déposer **les fichiers à la racine** du dépôt, dont `index.html`. Le fichier `.nojekyll` est à conserver si possible.
3. Dans Settings → Pages, choisir Deploy from a branch, branche main, dossier / (root), puis Save.
4. Attendre la publication de la page et ouvrir l'adresse affichée dans Pages.
5. Se connecter avec le compte Supabase créé à l'étape 1.

Aucune compilation, installation de dépendance, clé secrète ou donnée historique à déposer sur GitHub. La clé publique dans config.js est destinée au navigateur et ne donne pas accès aux historiques sans connexion.

## 3. Récupérer l'historique

La nouvelle base démarre volontairement vide. L'ancien site reste inchangé.

- Méthode simple : importer le classeur 2022–2026 puis la dernière extraction 2026.
- Pour transférer l'historique actuel sans réimporter les classeurs : si tu peux ouvrir la réponse JSON en étant connecté à l'ancien site, rends-toi sur https://kpi-ecarts-types-cdd.twincarol64.chatgpt.site/api/history et enregistre la réponse JSON dans un fichier historique.json. Importe ce fichier via le bouton Importer Excel / JSON du nouveau site. Ne pas déposer ce fichier sur GitHub.
- Les prochaines extractions se fusionnent par année, date et série. Une extraction couvrant une année déjà enregistrée remplace cette année ; une extraction partielle remplace les groupes date/série concernés, sans toucher aux autres.

La sauvegarde JSON permet d'exporter l'historique intégral depuis le nouveau tableau. Le CSV exporte la période sélectionnée. Le bouton Vider les données exige le code de confirmation configuré côté serveur; cinq tentatives au maximum sur dix minutes.

## Protection des données

Les mesures sont stockées dans Supabase, séparées par compte et protégées par les fonctions authentifiées. Le code de suppression et les mesures ne figurent pas dans les fichiers du site. La session de connexion est mémorisée dans le navigateur ; se déconnecter après usage sur un ordinateur partagé. Ne publier ni classeurs, ni sauvegardes JSON, ni identifiants. Vérifier également l'autorisation de l'entreprise pour l'hébergement de données de production sur un service externe.

Le projet Supabase a été créé sur la formule gratuite. Les limites ou éventuels changements de l'offre sont à consulter auprès de Supabase.
