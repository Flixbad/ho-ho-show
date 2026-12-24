# Ho Ho Show · V2

Jeu de soirée en français. Une TV et jusqu’à 30 téléphones dans un salon privé par code, sans compte. Jouer à plusieurs pour les votes, le bluff, la bombe et l’imposteur.

## Lancer une partie

1. Sur le PC relié à la TV, créer une partie, activer le son puis passer en plein écran.
2. Chaque invité scanne le QR code et choisit un avatar et un pseudo distinct avant le départ.
3. Pour piloter la soirée depuis un téléphone, ouvrir « Associer mon téléphone » sur la TV. Entrer le code organisateur sur un seul téléphone, puis refermer le panneau sur la TV.
4. Sur la TV, choisir un programme, les filtres et les médias. Lancer depuis la TV ou le téléphone associé.

| Programme | Contenu |
|---|---|
| Quiz uniquement | 10, 20, 30 ou 50 questions |
| Express | 6 questions, 3 votes, 3 questions finales |
| Grande soirée | 10 questions, 5 extraits, 5 votes, 3 cadeaux, un dessin par personne, 5 questions finales |
| Réveillon | Les 12 jeux suivis de 5 questions finales |
| Personnalisé | 0 à 50 tours par activité, 250 tours au total |

La banque contient 250 associations dans les deux sens, soit 500 formulations sur 10 thèmes. Les niveaux sont indicatifs. Une question identique ne revient jamais dans la partie. Les filtres trop stricts sont signalés au lancement.

## Pendant le jeu

Le quiz accorde 20 secondes, puis 100 à 200 points par bonne réponse selon la rapidité. La finale double ces points. Dès que tout le monde a répondu, le résultat arrive après un court délai. Les résultats restent cinq secondes et le classement sept secondes entre jeux.

La télécommande donne accès à la pause, au volume, au classement, à l’exclusion, au passage d’un tour sans points et au changement de jeu. Avancer écourte la phase actuelle. Pour les réponses orales, attribuer les points avant la fin des 60 secondes. Sans validation, aucun point. Le premier buzz apparaît à l’écran. Le bluff se joue oralement avec deux vérités et un mensonge. Les missions sont libres et sans score automatique.

Le mode Blind test propose 5, 10 ou 15 extraits de Noël de 20 secondes en streaming depuis Wikimedia Commons. Le fichier music.json référence 18 enregistrements signalés dans le domaine public avec les pages sources. Les titres sont tirés sans remise avant renouvellement du catalogue. Quatre titres sont proposés et les points suivent le barème du quiz. Sélectionner des fichiers audio sur la TV remplace ce mode par le buzzer avec validation manuelle. Ils restent locaux. Activer le son sur la TV et utiliser les commandes audio si la lecture automatique est bloquée. 

## Serveur

Node.js 22 ou 24. Exécuter `npm ci`, `npm test`, puis `npm start`. Entrée Hostinger `server.js`, branche main, racine du dépôt, sans compilation. Utiliser une seule instance et le port fourni par PORT ou 3000. En local ouvrir l’adresse réseau du PC sur le port 3000 avant de scanner le QR.

Les salons sont en mémoire. Garder les onglets ouverts. En cas de perte réseau, laisser la page ouverte. Le serveur réserve la place pendant deux minutes et suspend le chronomètre si la TV se déconnecte. Un rechargement de page, une fermeture définitive de la TV ou un redémarrage du serveur ne permettent pas cette reprise. Les codes sont destinés à un usage entre proches. Ne pas publier les médias privés.

## Discothèque privée

Ouvrir /admin avec le code personnel. Le serveur lit HHS_DB, HHS_USER, HHS_PASSWORD et HHS_ADMIN_HASH (SHA-256 hexadécimal du code aléatoire) depuis les variables Hostinger. Ne jamais placer ces valeurs dans le dépôt. La base hhs_tracks est initialisée au premier démarrage avec les 18 enregistrements Commons. Sans paramètres MySQL, le jeu fonctionne avec le catalogue intégré.

Une référence est une fiche descriptive. Elle devient jouable une fois un extrait autorisé associé et la fiche activée. Le CSV reprend les colonnes de /exemple.csv. Pour le lot, utiliser Artiste - Titre.mp3. Le navigateur extrait du WAV mono 22 050 Hz avant envoi. Un extrait de 20 secondes occupe environ 882 ko. La base reste sur Hostinger lors des déploiements. Les joueurs peuvent entendre les extraits dans les parties publiques.

Recharger le salon pour voir les nouvelles catégories. Les défis par artiste, œuvre et année demandent quatre réponses distinctes disponibles au catalogue. Le mode Flash dure cinq secondes. Les médias choisis localement sur la TV restent prioritaires.

## Blind test YouTube · Essai

Associer un téléphone organisateur depuis le salon. Garder la page visible sur ce téléphone et utiliser un autre téléphone pour répondre. Choisir le mode YouTube sur la TV. Le tirage sans répétition porte sur 30 liens prédéfinis et se limite au nombre de clips correspondant aux filtres. La recherche par artiste est locale.

Appuyer sur Lecture sur le téléphone organisateur. Le lecteur YouTube officiel signale le début de la manche de 15 secondes. Si une vidéo refuse l’intégration, passer le clip ou ouvrir son lien sur YouTube, lancer le chrono manuellement depuis la TV, puis arrêter la vidéo et revenir au salon. Aucun fichier vidéo ou audio YouTube n’est stocké.

## Figurines

Le sélecteur conserve les six choix dans le navigateur local. Sur le réseau, le serveur valide et transmet uniquement les indices des options. Le modèle Three.js est manipulable au doigt. Les appareils sans WebGL utilisent 36 aperçus fixes par personnage et couleur. Les accessoires sont transmis même depuis ces appareils.

Modifier figures.js puis exécuter npm run avatars pour reconstruire public/toys.js avant publication. Le fichier compilé est servi localement avec la licence Three.js.
