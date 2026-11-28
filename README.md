<p align="center"><img src="branding/logo-mit-schriftzug.png" alt="Budgetkompass Schweiz" width="320"></p>

# Budgetkompass Schweiz

Eine einfache, werbefreie Budget-App für Menschen mit IV-Rente, Ergänzungsleistungen (EL) oder Sozialhilfe in der Schweiz – nutzbar aber für alle.

**App öffnen:** https://krigu87.github.io/Budgetkompass/

## Was die App kann

- Einnahmen und Ausgaben erfassen, Kontostand rechnet automatisch mit
- Fixposten (Rente, EL, Miete, Krankenkasse …) werden jeden Monat automatisch gebucht
- Krankheitsbelege mit Status per Klick: Offen → Eingereicht → Rückerstattet (Rückerstattung wird gutgeschrieben)
- Erinnerung an die 15-Monats-Frist für Krankheitskosten bei der EL
- Warnungen zu Vermögensgrenzen (EL) und zum Vermögensfreibetrag in der Sozialhilfe (Werte pro Kanton gemäss SKOS, Stand 1.1.2026)
- Ratgeber zu Meldepflichten
- Optionale PIN mit Verschlüsselung (AES-GCM), Sicherungskopie als Datei

## Datenschutz

- Alle Daten bleiben **nur auf dem eigenen Gerät** (Browser-Speicher). Es gibt keinen Server, kein Konto, keine Bankverbindung, kein Tracking und keine Werbung.
- Die App lädt nichts aus dem Internet nach (keine CDNs, keine Schriften von Google).

## Hinweis

Der Ratgeber ist eine vereinfachte Übersicht und **keine Rechtsberatung**. Massgebend sind die Verfügungen und Auskünfte der EL-Stelle bzw. des Sozialdienstes.

## Entwicklung

```bash
npm install
node build.js
```

- Quellcode: `src/app.html`
- `node build.js` erzeugt
  - `docs/` – die Webseite für GitHub Pages
  - `dist/Budgetkompass.html` – eine einzelne Datei, die auch ohne Internet direkt geöffnet werden kann
