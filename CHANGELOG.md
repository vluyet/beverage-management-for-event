# Changelog

Toutes les modifications notables de ce projet seront documentées dans ce fichier.

Le format s’inspire de “Keep a Changelog” et ce projet adhère à Semantic Versioning.

## [1.0.0] - 2025-08-14

### Ajouté
- Paramètres (Settings) avec sections: Général, Évènements, Articles & défauts, Unités, Modèles, Gestion, Rapport & impression, Développeur.
- Thème: clair / sombre / auto (suit le système) + script inline dans `<head>` pour appliquer avant paint (évite le flash).
- Mode sombre (CSS) avec bascule `data-theme` et prise en charge `prefers-color-scheme` en mode Auto.
- Import JSON via modale (glisser-déposer, sélection de fichier, validation, aperçu, confirmation).
- Export: PDF (par défaut), CSV (délimiteur configurable), XLSX (SheetJS), TXT (tabulations), JSON.
- Impression A4 paysage: en-tête “Rapport de stock” et pied (nom de l’évènement + date/heure suisse), rendu propre.
- Forçage automatique du thème clair pendant Impression et Export PDF (restauration du thème après).
- Modèles (Templates) éditables dans Paramètres (format: `Nom | unité`) + bouton “Restaurer les modèles par défaut”.
- Toasts de confirmation (succès/erreur) et retour visuel rapide.
- Écran de démarrage (aucun évènement) pour onboarding.
- Bouton développeur “Effacer données locales” (option Paramètres) et bouton “Tests” (optionnel) dans le Rapport.
- Icônes Google Material Symbols (remplace les SVG inline).

### Changé
- “Exporter” dans Rapport devient un bouton scindé: action principale = PDF; menu pour CSV/XLSX/TXT.
- Flux d’ajout dans “Créer le stock”: ajout rapide + options avancées (unité, initial), raccourcis clavier (Entrée, Cmd/Ctrl+Entrée).
- Bouton “Paramètres” déplacé à droite, après les actions de l’évènement.
- Bouton de suppression dans “Créer le stock” passé en icône seule (accessibilité conservée via `title`/`aria-label`).
- Alignements globaux des boutons/icônes (inline-flex, vertical-align, gaps) pour corriger les décalages visuels.
- Style personnalisé du sélecteur d’évènements (flèche SVG, focus/hover, compatibilité thème).
- Valeurs par défaut des unités: “btl, pcs”.

### Corrigé
- CSS du mode sombre: suppression des erreurs de syntaxe (@media/enchâssement), règles valides et ciblées.
- Hash d’intégrité (SRI) pour html2pdf.js corrigé (évite le blocage du chargement).
- Rendu Imprimer/PDF: toujours en thème clair, contenu complet (titre, tableau, footer).
- Robustesse des modales (Import/Paramètres): fermeture via icône et zone de fond, détection améliorée.
- Gestion des chevauchements/alignements dans l’onglet Gérer (desktop) et sélection automatique au focus.
- Persistance de l’onglet actif et visibilité correcte après rafraîchissement.
- Suppression du dernier évènement: état “zéro évènement” supporté.

---

[1.0.0]: https://example.com/releases/1.0.0
