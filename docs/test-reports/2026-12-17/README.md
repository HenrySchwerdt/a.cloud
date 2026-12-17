# Funktionstest vom 17. Dezember 2026

Geprüft wurde Commit 37c15a3 (PR 9) wie von einem normalen Menschen: im echten Browser, mit mehreren Konten, jede Aktion auf einem zweiten Weg nachgesehen. Kein Code wurde dafür geändert.

| Bericht | OK | Hakt | Kaputt | Fehlt | Nicht getestet |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Dateien, Teilen, Suche, Konto, Verwaltung](dateien.md) | 37 | 15 | 1 | 2 | 4 |
| [Mail, Kalender, Kontakte](mail-kalender-kontakte.md) | 40 | 23 | 6 | 10 | 7 |
| [Chat, Wiki, Projekte, Zusammenspiel der Apps](chat-wiki-projekte-verbindung.md) | 36 | 28 | 8 | 7 | 4 |
| Docs, Sheets, Slides | | | | | Test läuft noch, Bericht folgt |

Kein Tester fand Datenverlust an Dateien, falsche Rechte oder einen Weg an fremde Inhalte. Beim Import und Export von Kalendern gehen aber Aufgaben verloren.

Dazu die Anleitung [Kalender und Kontakte aus Nextcloud holen](kalender-und-kontakte-aus-nextcloud-holen.md). Dateien spiegeln steht in [dateien.md](dateien.md).

## Zuerst beheben

| Wo | Was | Ursache oder Bericht |
| --- | --- | --- |
| Dateien | Word-, Excel- und PowerPoint-Dateien öffnen sich aus der Liste nicht im Editor | dateien.md, 2 |
| Dateien | Nach Hochladen oder neuem Ordner steht jeder Eintrag doppelt da | dateien.md, 1 |
| Projekte | Anlegen und Ziehen gelingt, die Seite zeigt es erst nach dem Neuladen | `features/projects/model/nav.ts`: `reload` fordert Board, Backlog und Listen nicht an |
| Chat | Geteilte Datei öffnet Rohdaten statt der Datei | chat-wiki-projekte-verbindung.md, K1 |
| Chat | Nach einem Verbindungsabbruch fehlen Nachrichten | K5 |
| Dateien | Hinweis auf einen Kommentar führt ins Leere | K2 |
| Kalender | Aufgaben (VTODO) gehen bei Import und Export ohne Hinweis verloren | mail-kalender-kontakte.md, 1 und 2 |
| Kalender | Einladungen an die Mail-Adresse eines lokalen Kontos kommen nicht an | mail-kalender-kontakte.md, 6 |
| Mail | "Fett" verschickt Sternchen | mail-kalender-kontakte.md, 5 |
| Mail | DNS-Seite nennt `localhost.` als MX und meldet fremde Werte als gefunden | mail-kalender-kontakte.md, 3 und 4 |
| Wiki | PDF-Export lässt Code-Blöcke und Nummern weg | K4 |

## Außerhalb der Berichte aufgefallen

- **Bauen auf macOS scheitert:** `features/shell/Overlays.tsx` und `overlays.ts` unterscheiden sich nur in der Schreibweise.
- **Sheets:** Diagramme sind schwarz. `sheets/ui/ChartLayer.tsx` nutzt `--c-chart-1` bis `--c-chart-3`, die Farben kommen nicht an.
- **Sheets:** Nach Fett oder Farbe wird die Schrift beim Neuladen zu Calibri 11.
- **Docs:** Bei mehreren Bildern antwortet `/office/{id}/media` für einzelne mit 404, weil pro Person nur zwei Umwandlungen gleichzeitig laufen und der Fehler als "nicht gefunden" gemeldet wird.
- **Wiki, noch nicht nachgestellt:** Beim Veröffentlichen über die Schnittstelle fehlten danach Leerzeichen am Rand von Textstücken. Im Editor trat es beim Test nicht auf.
