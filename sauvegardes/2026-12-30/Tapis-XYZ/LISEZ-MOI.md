# Tapis XYZ — correctif du pilote, 2026-12-30

Copie d’archive des trois modules du Tapis chargés par le site sur le VPS. Ces fichiers n’ajoutent aucun secret, jeton ni session d’appairage. Le push GitHub ne met pas à jour le site VPS. L’installation servie et son dossier de retour arrière restent séparés.

| Fichier | SHA-256 avant correction | SHA-256 corrigé |
|---|---|---|
| `raccord-ui.js` | `afeada27d3562349ea70118c63fbe4d8b4469093c29c2def751a2c0942507e66` | `900da00e90f4011dbeb9e5de161f4b8b91a5db5d96c9111e1389f8f27b247454` |
| `tapis-dix.js` | `9f7a83141f3114fed9308ba350d96b4f9b36580f751e7919aa0b7f035b2d3749` | `7a620334c44105cd8701a4877982b2606cb6260d575e72847d052f1499f65784` |
| `souris-claviers-couleurs.js` | `56870115b534767d9df58690d13a536cfc365e931d7cef18b0e15dfdfad7554c` | `7723b51e76d015511e612f1d7d8c425f4ead1ab00213db01cc4d5e8423cf49b3` |

Les couleurs suivent le pointeur choisi sur tous les écrans. Les positions XYZ ne sont plus rabattues sur F5. La génération des mouvements n’émet plus un appui immobile en double.

Vérification de la copie de travail : simulations locales des passages d’écran, du dessin déplacé en F4 sur le moniteur 12, des commandes F0 à F8 et de 30 clics sans transport.
