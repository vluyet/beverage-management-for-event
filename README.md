# Beverage management for event — v1

An ultra-light web app to prepare, manage, and export beverage stock for any event. 100% local (localStorage), no server or build.

## Table of contents
- Quick overview
- Features
- Settings
- Import / export
- Print & PDF
- Themes (light/dark/auto)
- Templates
- Keyboard shortcuts
- Start / Deploy
- Tech & privacy
- Troubleshooting

## Quick overview
- Tabs: Setup • Manage • Report
- Event bar: choose, create, rename, delete (persistent)
- Export button: PDF by default; menu for CSV, XLSX, TXT

## Features
- Events
  - Add, rename, delete; browser persistence
  - Quick selection via dropdown, updates instantly
- Setup
  - Quick add (name) + advanced options (unit, initial)
  - Icon-only delete button for compact rows
  - Templates: “Load templates” injects customizable items (see Templates)
  - JSON import (drag/drop or file), validation + preview before confirm
  - JSON export, and “danger zone” actions with confirmations
- Manage
  - Ordered + (+1 or free input), Remaining (−/+/input)
  - Auto-select on focus (optional)
  - Save on change/blur; fast toasts
- Report
  - Per-row math (Total, Sold) and grand TOTAL
  - Exports: PDF (default), CSV, XLSX, TXT
  - Print A4 landscape, header + footer with Swiss timestamp

## Settings
Open from the header (“Settings”).
- General: Theme (Auto/Light/Dark), confirm destructive actions
- Events: Default tab on open, name pattern
- Items & defaults: Default unit, default initial, remember last values, duplicate policy
- Units: Presets (defaults “btl, pcs”)
- Templates: Editable list (one per line, “Name | unit”), reset to defaults
- Manage: Auto-select inputs on focus
- Report & print: CSV delimiter
- Developer: Show “Tests”, show “Clear local data”

Settings are persisted in localStorage and applied immediately.

## Import / export
- Import JSON
  - Validation de structure, normalisation des id/valeurs, aperçu
  - Remplace les données existantes après confirmation
- Export JSON: état complet de l’app (évènements + items)
- Export CSV: délimiteur configurable (Paramètres > Rapport)
- Export XLSX: table “Rapport” complète via SheetJS
- Export TXT: tabulations (TSV)

## Print & PDF
- Impression (navigateur)
  - A4 paysage, entête « Rapport de stock », pied « Nom évènement » + « Généré le JJ.MM.AAAA, HH:MM:SS » (fr-CH)
  - Thème forcé en clair pendant l’impression
- Export PDF
  - Bouton principal “Exporter PDF” utilise html2pdf sur un conteneur dédié
  - Inclut le même en-tête et pied que l’impression
  - Thème forcé en clair durant l’export puis restauration

## Themes (light/dark/auto)
- Choix: Auto (suit le système), Clair, Sombre
- Script inline en `<head>` pour appliquer le thème avant le chargement des styles (évite le flash)
- Styles dark appliqués via `data-theme="dark"` ou automatiquement via `prefers-color-scheme: dark`
- Impression/PDF: forcés en clair pour une sortie propre

## Templates
- Éditer la liste dans Paramètres > Modèles (une par ligne)
- Format: `Nom | unité` (l’unité est optionnelle; défaut pris depuis Paramètres)
- Utilisation: bouton “Charger modèles” dans Créer le stock

## Keyboard shortcuts
- Créer le stock > Champ “Nom”
  - Entrée: ajouter
  - Cmd/Ctrl + Entrée: ajouter sans vider le champ “Nom”

## Start / deploy
- Lancer
  - Ouvrir `index.html` dans un navigateur moderne (Chrome, Edge, Safari, Firefox)
  - Pour éviter des restrictions locales ponctuelles, on peut aussi servir via un mini serveur HTTP
- Déploiement statique
  - GitHub Pages / Netlify / Vercel: publier le dossier tel quel (fichiers statiques)

## Tech & privacy
- Stack: HTML + Tailwind via CDN, custom CSS, vanilla JS (no build)
- Icons: Google Material Symbols
- Export libs: html2pdf.js, SheetJS (XLSX)
- Persistence: `localStorage`
  - Data: `bevstock_v1`
  - Settings: `bevstock_v1_settings`
- Privacy: local-only, no server

## Troubleshooting
- PDF bloqué (intégrité CDN)
  - Le hash d’intégrité (SRI) est en place; si problème, vérifier la connexion et recharger
- PDF rendu vide ou tronqué
  - Assurer que l’onglet Rapport est rendu (l’app le force); réessayer
- CORS local (rare)
  - Si une extension/bloqueur empêche le rendu canvas, lancer depuis un petit serveur local
- Réinitialiser les données
  - Via le bouton “Effacer données locales” (si activé dans Paramètres > Développeur) ou vider le `localStorage`

---
Bonnes ventes et bonne gestion de stock !