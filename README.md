# Ho Ho Show 🎄

Jeu de soirée en français pour une TV et jusqu’à 30 téléphones. Prototype Node.js, une seule instance, salons en mémoire.

## Démarrer

Node.js 22 ou 24. Exécuter `npm ci`, puis `npm start`. Tests avec `npm test`.
Sur Hostinger, importer la branche main comme application Node.js, racine du dépôt, entrée server.js, sans compilation. Le serveur utilise PORT ou 3000. Les connexions Socket.IO doivent atteindre la même instance.

Ouvrir l’URL publique sur le PC relié à la TV et créer une partie. En réseau local, utiliser l’adresse IP du PC avec le port 3000 à la place de localhost avant de générer le QR. Chaque invité scanne le code et choisit un pseudo distinct.

## Animer

Choisir les manches à la main. Pour une partie express, jouer cinq manches. Cocher ×2 pour la finale et terminer avec Podium. Pour personnaliser un quiz, séparer par | la question, la bonne réponse puis trois mauvaises réponses.

Les votes récompensent ceux qui ont choisi la réponse majoritaire. Le premier buzz s’affiche sur la TV. Pour les jeux à réponse orale, l’animateur clique sur le gagnant. Pour le bluff, le joueur désigné annonce deux vérités et un mensonge puis les autres devinent oralement. Pour la bombe, chacun donne un mot puis passe la main depuis son téléphone. Les missions se jouent sur l’honneur.

Photos et sons restent sur le navigateur de l’animateur. Ne pas ajouter de médias privés au dépôt. Garder les onglets ouverts. Une déconnexion efface le score du joueur et fermer la TV ou redémarrer le serveur supprime le salon. Utiliser entre proches, toute personne ayant le code peut entrer. Pas de sauvegarde ni de modération.
