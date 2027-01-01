# HFS Apps

Landingpage: https://vondano.github.io/HFS-Stuff/

## Neue App hinzufügen

1. Eigenen Ordner anlegen, zum Beispiel `meine-app/`, mit der App als `index.html` darin.
2. Optional ein Vorschaubild (16:9) in `vorschau/` legen.
3. In `apps.json` einen Eintrag mit `name`, `beschreibung`, `pfad` (`meine-app/`) und `bild` ergänzen.

Der QR-Code entsteht automatisch. Ordner und Dateien später nicht umbenennen, sonst funktionieren verteilte QR-Codes nicht mehr.

QR-Codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) von Kazuhiko Arase, MIT-Lizenz.

Schriften in `assets/fonts/`: Atkinson Hyperlegible, Space Grotesk und Inter, SIL Open Font License 1.1 (Lizenztexte liegen dabei). Magnetfeld-Labor und Potentiometer nutzen [Three.js](https://threejs.org), MIT-Lizenz.
