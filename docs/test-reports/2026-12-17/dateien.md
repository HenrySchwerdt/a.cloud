# Dateien, Freigaben, Suche, Konto, Verwaltung, Umzug von Nextcloud

Getestet: PR 9, Commit 37c15a3, Debug-Build, eigener Server Port 8092, Datenbank `pr9_t1` (Wiederherstellung in `pr9_t1_restore`).
Werkzeuge: Chromium über Playwright (de-DE, 1440x860, einmal 390x844), Python (HTTP-API und WebDAV), curl.
Konten: anna (Admin), bernd (Quota 5 MiB), clara, dora, emil, frieda, gerda, hanna. Alle Passwörter liegen in einer Datei mit Rechten 600 im Scratchpad, nichts davon steht hier.
Bilder liegen in `bilder/` und beginnen mit `dateien-`.

**Gesamteindruck:** Rechte, Freigaben, Quota, Papierkorb, Versionen, WebDAV, Suche mit Inhalt, Sicherung und Wiederherstellung funktionieren, und zwar sauber. Ich habe keinen Datenverlust und keine Rechteumgehung gefunden. Die schlimmsten Funde sind Oberflächenfehler: die doppelte Dateiliste nach jedem Upload, kein Weg, Office-Dateien aus der Dateiliste im Editor zu öffnen, und ein Suchfeld in „Dateien“, das keinen Inhalt findet.

## Übersicht

| Funktion | Urteil | Was passiert |
| --- | --- | --- |
| Liste nach Upload oder „Neuer Ordner“ | KAPUTT | Die Liste zeigt danach jeden Eintrag doppelt, bis man neu lädt. |
| Office-Datei aus der Dateiliste öffnen | FEHLT | Doppelklick oder „Öffnen“ auf .docx/.xlsx/.pptx zeigt „Für diesen Dateityp gibt es keine Vorschau“; der Editor ist nur über die Adresse `/office/<id>` erreichbar. |
| Suchfeld „In Dateien suchen“ | HAKT | Findet nur Namen; Inhaltswörter ergeben „Keine Ergebnisse“, die echte Inhaltssuche ist die globale Suche. |
| Upload einzeln, mehrere (20), Ordner | OK | Klappt; leere Unterordner werden beim Ordner-Upload nicht angelegt (Browser liefert sie nicht). |
| Upload 300 MB (Web 3,9 s, WebDAV 3,6 s) | OK | SHA-256 nach Download gleich, Bereichsabfrage (Range) geht, Speicher des Servers bleibt bei etwa 100 MB. |
| Gleicher Name zweimal | OK | Karte „Beide behalten“ (wird „name (1).txt“) oder „Ersetzen“; beides geprüft. |
| Download, ZIP (mehrere, Ordner, 1.500 Dateien) | OK | ZIP enthält alle 1.501 Einträge. |
| Ordner anlegen, umbenennen (F2), verschieben, kopieren | OK | Doppelte Namen, Namen mit `/`, `..`, leer, über 255 Zeichen werden mit klarem Code abgelehnt; Ordner in sich selbst verschieben abgelehnt. |
| Papierkorb, Wiederherstellen, endgültig löschen, leeren | OK | Auch Wiederherstellen aus dem Korb stellt die Suche wieder her. |
| Versionen, zurückgehen | OK | Ersetzen legt Version an, Wiederherstellen stellt den Inhalt her, WebDAV-Schreiben legt ebenfalls Versionen an. |
| Markieren (Stern), Zuletzt, Details, Kommentare | OK | Alles per Oberfläche und API bestätigt. |
| Vorschau Bild, Text, Markdown, Video (WebM), Office | HAKT | Bild, Text, Video gehen; Markdown-Tabellen werden als rohe Striche gezeigt; Office hat keine Vorschau, nur ein Symbol. |
| Vorschau PDF | NICHT GETESTET | Im Test-Chromium (ohne PDF-Anzeige) bleibt die Fläche weiß; die Miniatur (WebP) wird dagegen erzeugt. |
| Vorschau MP4 | NICHT GETESTET | Test-Chromium spielte MP4 ab, ist aber ohne die Codecs eines echten Chrome; Miniaturen für Video und Office gibt es nicht. |
| Tastatur: F2, Entf, I, Shift/Strg-Klick, Pfeile im Betrachter | HAKT | Alles geht; im Betrachter braucht Escape zwei Anläufe (der erste schließt nur den Tooltip). |
| Ziehen und Ablegen (eine und mehrere Dateien auf einen Ordner) | OK | Beides geprüft, nach Neuladen stimmt es. |
| Mehrfachauswahl (Shift, Strg, alle 1.500) | OK | „1.500 ausgewählt“, Leiste mit Teilen, Laden, Verschieben, Stern, Löschen. |
| Ordner mit 1.500 Dateien | OK | Öffnet in 0,1 s, lädt in 200er Seiten nach, nach 5 s sind alle 1.501 Zeilen da. |
| Speicheranzeige | OK | „631 MB belegt“ stimmt; bei Quota Balken „3,1 MB von 5,2 MB belegt“ (Papierkorb zählt zum Limit, wird aber nicht in der Zahl gezeigt). |
| Quota auf allen Wegen (Web, WebDAV, Kopie, WebDAV-Kopie, Chunk-Upload, Teamordner) | OK | Überall 507 `quota_exceeded`, nichts wird halb gespeichert. |
| Quota-Fehlermeldung in der Oberfläche | HAKT | Rote Zeile „Server Error“ statt „Speicher voll“. |
| Datei durch kleinere ersetzen bei knappem Speicher | HAKT | Bei 4,7 von 5,2 MB wird das Ersetzen einer 3-MB-Datei durch 1 MB mit 507 abgelehnt, obwohl der Platz danach kleiner wird. |
| Freigabe an Person (nur lesen) | OK | Lesen, Kommentieren, Kopieren in eigenen Bereich; Schreiben, Löschen, Umbenennen, Verschieben, Weiterteilen: 403, über Web und WebDAV. |
| Freigabe mit Bearbeiten | OK | Schreiben, neue Datei, Umbenennen gehen; Weiterteilen und Verwalten der Freigaben nicht. |
| Freigabe an Gruppe | OK | Mitglieder sehen die Datei und finden sie in der Suche; aus der Gruppe entfernt: sofort 404. |
| Teamordner | OK | Erscheint bei Gruppenmitgliedern, Limit 1 MiB greift über Web und WebDAV, Nicht-Mitglieder 404. |
| Öffentlicher Link mit Passwort | OK | Ohne Passwort 403, falsches Passwort klare Meldung, richtiges entsperrt. |
| Öffentlicher Link mit Ablaufdatum | OK | Nach Ablauf 404; Datum in der Vergangenheit wird abgelehnt (422). |
| Öffentlicher Link „ohne Download“ | FEHLT | Es gibt nur Rolle, Ablaufdatum und Passwort; die Seite hat immer „Herunterladen“. |
| Öffentlicher Link mit Rolle „Bearbeiter“ | HAKT | Wird angelegt, aber anonym lässt sich nirgends schreiben (kein Upload, kein `/public.php/webdav`). |
| Freigabe entziehen (Zugriff, Suche) | OK | Sofort weg: Inhalt und Name in der Suche, `GET` liefert 404. |
| Freigabe entziehen (offener Tab, Benachrichtigung) | HAKT | Offener Tab bleibt veraltet bis zur nächsten Aktion; „Datei konnte nicht geladen werden“; alte Benachrichtigung bleibt, Klick endet ohne Meldung auf „Meine Dateien“ (404, Konsolenfehler). |
| Freigabedialog zeigt geerbten Zugriff | HAKT | Eine Datei in einem für Clara freigegebenen Ordner zeigt unter „Personen mit Zugriff“ nur Anna. |
| Fremde Dateien per URL und API (Dora, Bernd ohne Freigabe) | OK | Inhalt, Versionen, Kommentare, Miniatur, ZIP, Teilen, Schreiben, Verschieben: überall 404; Pfadumgehung in WebDAV 400/404; Verwaltungsseiten und -aktionen für Nicht-Admins 403. |
| Suche: Inhalt nach Web-Upload (txt, md, docx, xlsx, pptx, pdf) | OK | Gefunden nach 2,9 bis 5,2 s (txt 3 bis 4 s, Office und PDF 4,4 bis 5,2 s). |
| Suche: Änderung über WebDAV, Ersetzen | OK | Neuer Inhalt nach 2,9 bis 3,2 s (Office), 4 bis 6 s (txt); alter Inhalt ist sofort nicht mehr auffindbar. |
| Suche: Umbenennen, Löschen, Entziehen | OK | Alter Name, gelöschter Inhalt, entzogene Freigabe: sofort weg (0,01 s); neuer Name nach 1,9 s. |
| Suche: deutsche Wortformen, Umlaute | HAKT | „Mäuse“ findet „Maus“, ß und ss, Groß und klein, „Kurbis“ findet „Kürbis…“; nicht gefunden: „Kuerbis“, „Maeuse“, Wortteile in Komposita („Kürbis“ in „Kürbissuppenrezept“), „grüßen“ gegen „grüßten“. |
| Suche: mehr als 100 Treffer | HAKT | „Total 100 (ungefähr)“ bei 1.500 Treffern; mit `limit=50` fehlt der Folgecursor. |
| Suchindex-Worker | OK | Läuft im Prozess `serve` selbst (alle 2 Sekunden). Ein eigener Prozess ist nicht nötig. |
| Verwaltung: „Alles indizieren“ | OK | 3.759 Einträge in 35 s eingereiht und abgearbeitet; Zähler auf der Seite aktualisieren sich nicht von selbst. |
| Suche nach Bedeutung (Embeddings) | NICHT GETESTET | Test-Datenbank ohne pgvector; die Seite zeigt dazu eine verständliche Warnung. |
| Datei direkt ins Datenverzeichnis legen | OK | Wird nicht bemerkt, auch nicht nach „Alles indizieren“; stört nichts (Details unten). |
| WebDAV mit App-Passwort, Spiegel von 1.954 Dateien | OK | 1.951 angelegt (drei mit Namen, die Nextcloud ebenfalls ablehnt), Inhalt und Änderungszeit stimmen, zweiter Lauf kopiert nichts. |
| Spiegel: ändern, löschen, umbenennen am Quellort | OK | Zweiter Lauf: 67 kopiert, 113 gelöscht, alles gleich; dritter Lauf: nichts. |
| rclone selbst | NICHT GETESTET | Nicht installiert, nichts installiert; Ersatz war ein eigenes Python-Werkzeug mit denselben WebDAV-Aufrufen. |
| Namen mit Zeichen (Umlaute, Emoji, `#`, `%`, Punkt am Anfang, Leerzeichen am Ende) | HAKT | Alle gehen; NFD-Namen (macOS) legt der Server als NFC ab, ein naiver Client sieht bei jedem Lauf einen Unterschied. |
| Nutzer anlegen (Oberfläche, mit Limit), Gruppen, Teamordner | OK | Anlegen, Limit (Eingabe in GB, dezimal), Gruppen mit Mitgliedern. |
| Nutzer sperren | OK | Offene Sitzung, WebDAV mit Passwort und App-Passwort, Anmeldung: sofort gesperrt; Entsperren stellt WebDAV wieder her. |
| Nutzer löschen (behalten oder übertragen), wiederherstellen | OK | Plan zeigt Dateien, Bytes, Links; Wiederherstellen innerhalb der 30 Tage bringt alles zurück. |
| Passwort ändern | OK | Falsches altes, zu kurzes, richtiges; altes Passwort danach 401. |
| Zwei-Faktor (TOTP, Wiederherstellungscodes) | HAKT | Funktioniert, Code nur einmal verwendbar; nach zwei falschen Codes sperrt auch der richtige Code länger als 31 s. |
| Passkey | HAKT | Registrieren und Anmelden mit virtuellem Authenticator geht; Anmelden ohne eingetippten Namen: „Der Passkey konnte nicht verwendet werden.“ |
| App-Passwörter, Sitzungen | OK | Anlegen, Verwenden an WebDAV, Sitzung beenden und „alle anderen“ wirken sofort; mit 2FA ist das echte Passwort an WebDAV gesperrt (401). |
| Admin setzt Zwei-Faktor zurück | HAKT | Löscht stillschweigend auch alle App-Passwörter und Sitzungen der Person; ein laufender Spiegel bricht dann mit 401. |
| Berechtigungsseite (IAM) | OK | Regel „Kein externes Teilen“ wirkt sofort (auch für Admin), Ausschalten hebt sie auf. |
| Protokoll (Audit) | HAKT | Vollständig und mit Zeit, Adresse, Ergebnis; Freigaben stehen als „hat „1578“ freigegeben“ mit Nummer statt Dateiname. |
| backup:create und backup:restore | OK | 133 Tabellen, 14.645 Zeilen, 3.116 Inhaltsdateien; Wiederherstellung in leere Datenbank: Zeilenzahlen gleich, alle 3.470 Dateien per Hash gleich, Anmeldung, 2FA, Freigaben, Suchindex arbeiten. |
| Handy-Ansicht (390x844) Dateien | OK | Kein Überlauf, untere Leiste, Ordner und Liste gut lesbar. |

**Zählung:** OK 37, HAKT 15, KAPUTT 1, FEHLT 2, NICHT GETESTET 4 (59 Zeilen, einzelne Zeilen fassen mehrere Wege zusammen).

---

## KAPUTT

### 1. Dateiliste verdoppelt sich nach Upload und „Neuer Ordner“

Schritte:
1. Als anna `/files/folders/<ein Ordner mit 3 Einträgen>` öffnen.
2. „Neu“, „Datei hochladen“, eine Datei wählen. Dasselbe mit „Neuer Ordner“.
3. Warten, bis die Karte „Upload abgeschlossen“ zeigt.

Erwartet: Liste mit 4 Einträgen.
Tatsächlich: `Ziel, alpha-neu.txt, delta.md, Ziel, alpha-neu.txt, delta.md, m5.txt` (7 Zeilen). Bei „Neuer Ordner“ steht der neue Ordner mitten zwischen zwei vollständigen Kopien der alten Liste. Nach Neuladen (F5) stimmt es wieder. Gilt auch im Ordner mit 1.500 Dateien (rows 17 auf 34). Daten gehen nicht verloren, aber ein Mensch hält das für doppelte Dateien. Umbenennen, Löschen, Verschieben und Wiederherstellen sind nicht betroffen.

Bilder: [dateien-upload-einzeln](bilder/dateien-upload-einzeln.webp), [dateien-nach-mkdir](bilder/dateien-nach-mkdir.webp), [dateien-doppelte-liste-kleiner-ordner](bilder/dateien-doppelte-liste-kleiner-ordner.webp).

Ursache: Die Liste ist eine Inertia-`InfiniteScroll`-Eigenschaft (`BrowserSurface.tsx:129`), die beim Nachladen anhängt. Zwei Stellen laden `entries` neu, ohne `reset: ['entries']`: `server/resources/js/features/upload/uploads.ts:22` (`router.reload({ only: ['view', 'entries'], async: true })`) und `server/resources/js/features/files/NewFolderDialog.tsx:15-18` (`options={{ ..., only: ['view', 'entries'] }}`). Alle anderen Aktionen (`fileVisits.ts:34,155`, `RenameDialog.tsx:25`) setzen `reset: ['entries']`.

---

## FEHLT

### 2. Office-Dateien lassen sich aus der Dateiliste nicht im Editor öffnen

Schritte:
1. Dokument über „Neu“, „Dokument“ anlegen (öffnet sich im Editor, gut).
2. Zurück zu „Meine Dateien“, Doppelklick auf „Unbenanntes Dokument.docx“ oder Rechtsklick, „Öffnen“, oder Datei markieren und Enter.

Erwartet: Der Editor (`/office/<id>`) öffnet sich.
Tatsächlich: Vollbild-Betrachter „Für diesen Dateityp gibt es keine Vorschau“ mit „Herunterladen“. Dasselbe bei .xlsx und .pptx. Direkt über die Adresse `http://localhost:8092/office/58` öffnet sich die hochgeladene Datei einwandfrei im Editor. Im Kontextmenü gibt es keinen Eintrag „Bearbeiten“. Ein Mensch, der seine Datei morgen wieder öffnen will, findet keinen Weg (außer über Startseite oder Suche, nicht geprüft).

Bilder: [dateien-eigenes-dokument-dblclick](bilder/dateien-eigenes-dokument-dblclick.webp), [dateien-kontextmenue-docx](bilder/dateien-kontextmenue-docx.webp), [dateien-office-direkt-hochgeladen](bilder/dateien-office-direkt-hochgeladen.webp).

Ursache: In `server/resources/js/features/files/` verweist nur `NewMenu.tsx:26` auf `/office`; die Dateiliste kennt keine Aktion für Office-Typen.

### 3. Öffentlicher Link ohne Download

Der Freigabedialog bietet unter „Allgemeiner Zugriff, Jeder mit dem Link“ nur: Rolle (Betrachter), „Link läuft ab am“, „Mit Passwort schützen“. Die öffentliche Seite zeigt immer „Herunterladen“ und `GET /s/<token>/files/<id>/content` liefert die Bytes. Das Feld für das Ablaufdatum hat kein sichtbares Etikett (leeres Feld mit Kalendersymbol). Bild: [dateien-teilen-link-an](bilder/dateien-teilen-link-an.webp).

---

## HAKT (nach Gewicht)

### 4. Suchfeld „In Dateien suchen“ findet keinen Inhalt

Schritte: In „Meine Dateien“ in das Suchfeld `Blaumeisenkasten` tippen, Enter. Das Wort steht in `web-rev1.docx`.
Erwartet (laut Eigentümer-Wunsch: Name und Inhalt): Treffer.
Tatsächlich: Aufklapp „Nichts gefunden für „Blaumeisenkasten““, Seite `/files/search?q=...` mit „Keine Ergebnisse“. Dasselbe Wort in der globalen Suche (Lupe oben, oder `/search/results?q=...`) liefert 3 Treffer mit hervorgehobenem Ausschnitt. Bilder: [dateien-suche-instant](bilder/dateien-suche-instant.webp), [dateien-suche-ergebnisse](bilder/dateien-suche-ergebnisse.webp), [dateien-suche-ergebnisse-maeuse](bilder/dateien-suche-ergebnisse-maeuse.webp).

### 5. Suche: Schreibweisen

Getestet gegen `Die Mäuse liefen durch die Straßenbahnen und wir grüßten freundlich.` und `Kürbissuppenrezept`:
- gefunden: Maus, Mäuse, Straßenbahn, Strassenbahn, Kurbissuppenrezept, KÜRBISSUPPENREZEPT, Häuser/Haus, Frühling, Fruhling, grüßte, grüßten, freundliche, lief, liefen.
- nicht gefunden: `Kuerbissuppenrezept`, `Maeuse` (ae, ue, oe als Ersatz für Umlaute), `Kürbis` (Teil eines Kompositums), `grüßen` (Treffer nur für „grüßte/grüßten“), `laufen` gegen „liefen“.
Bei einem Wort mit 1.500 Treffern meldet die Antwort „total 100, ungefähr“; mit `limit=50` fehlt `nextCursor`, mit `limit<=20` geht Weiterblättern.

### 6. Fehlermeldung bei Überschreiten des Limits

Bernd (Limit 5 MiB, 3,1 MB belegt) lädt 20 MB hoch: Karte „1 Upload fehlgeschlagen, zwanzig.bin, Server Error“. Bild: [dateien-quota-ueberschritten](bilder/dateien-quota-ueberschritten.webp). Der Server antwortet korrekt mit 507 und Code `quota_exceeded`, die Oberfläche übersetzt ihn nicht. Bei sehr großen Texten (50 MB) schließt der Server außerdem die Verbindung, bevor der Client fertig gesendet hat; mein Python-Client bekam „Broken pipe“ statt der Antwort (im Browser nicht geprüft für 50 MB).

### 7. Ersetzen durch eine kleinere Datei bei knappem Speicher

Bernd hat 3,1 MB Dateien plus 1,5 MB im Papierkorb bei Limit 5,2 MB. `q3.bin` (3 MB) durch 1 MB ersetzen: 507. Auch über WebDAV. Der Server prüft offenbar neue Größe plus alles Belegte und zieht die alte Datei nicht ab (oder die alte Fassung bleibt als Version). Wer fast voll ist, kann so nichts mehr durch eine kleinere Fassung ersetzen. Dateien: `crates/core/src/pipeline/write.rs:183` (Grenze beim Zählen der Bytes).

### 8. Freigabe entziehen: offener Tab und Benachrichtigung

Bernd hat `Frei` geöffnet, Anna entzieht die Freigabe. Im offenen Tab bleibt die Liste stehen; Klick auf eine Datei öffnet einen schwarzen Betrachter „Diese Datei konnte nicht geladen werden.“ ([dateien-bernd-klick-nach-unshare](bilder/dateien-bernd-klick-nach-unshare.webp)`). Neuladen: Seite „Diese Seite wurde nicht gefunden“ plus zweite Zeile „Etwas ist schiefgelaufen“ ([dateien-bernd-reload-nach-unshare](bilder/dateien-bernd-reload-nach-unshare.webp)`). Die Glocke zeigt weiter „Anna Admin hat Frei mit dir geteilt“; Klick darauf führt still auf „Meine Dateien“ (404 und Konsolenfehler). Der Server verweigert in jedem Fall die Daten, das ist sicher; nur die Oberfläche ist unfertig.

### 9. Admin setzt Zwei-Faktor zurück: App-Passwörter und Sitzungen weg

`DELETE /admin/users/<id>/second-factor` (Dora): danach ist das App-Passwort 401 und die laufende Sitzung 302. Im Protokoll steht nur `admin.user.second_factor_reset`. Für den Spiegel-Betrieb heißt das: nach einem Zurücksetzen bricht die nächtliche Synchronisation, bis ein neues App-Passwort angelegt wird. Die Oberfläche warnt nicht (nur API geprüft).

### 10. Zwei-Faktor: Sperre nach falschen Codes

Zwei falsche Codes, dann „throttled“; ein richtiger Code 31 s später wird weiter mit „throttled“ abgewiesen. Der Anmeldeschutz davor: nach etwa 10 Fehlversuchen `login_throttled:83` (83 s). Passkey-Anmeldung ohne Namen: „Der Passkey konnte nicht verwendet werden.“, ohne Hinweis, den Namen einzutippen ([dateien-passkey-login-ohne-name](bilder/dateien-passkey-login-ohne-name.webp)`).

### 11. Kleinere Punkte

- Escape im Betrachter: erster Druck schließt nur den Tooltip „Vorschau schließen“, erst der zweite den Betrachter.
- Markdown-Vorschau zeigt Tabellen als `| A | B | |---|---|` ([dateien-vorschau-lies-md](bilder/dateien-vorschau-lies-md.webp)`); Überschrift, fett, Code, Link, Liste sind richtig.
- Bild im Vollbild-Betrachter läuft unten über den Rand (1600x1000 Bild bei 860 Höhe, [dateien-viewer-bild](bilder/dateien-viewer-bild.webp)`).
- Ordner-Upload legt leere Unterordner nicht an (Browser-Eigenart, aber der Ordner „leer“ fehlt).
- Freigabe von „Frei“: Empfänger, der den Ordner selbst in den Papierkorb legt, verlässt nur die Freigabe, ohne Rückfrage.
- Konto löschen mit Übertragen: Ordner heißt „Files of Emil (emil)“ (englisch in der deutschen Oberfläche). Das Konto im Zustand „behalten“ hält fremde Freigaben der Person während der 30 Tage am Leben.
- Audit: „anna hat „1578“ freigegeben“ und „Freigabe von „8“ beendet“ nennen Nummern statt Namen.
- Admin „Suche“: Zähler „Wartend/In Arbeit“ bleiben nach „Alles indizieren“ auf dem alten Stand (550 und 136), obwohl die Warteschlange leer ist; Neuladen zeigt 0.
- Fehlerseiten haben den Titel „Not Found · Laravel“ (Produktname fehlt).
- NFD-Dateinamen (macOS legt `é` zerlegt an) kommen als NFC auf dem Server an. Ein Client, der Namen nicht normalisiert, kopiert und löscht bei jedem Lauf dieselbe Datei im Wechsel (mein erstes Werkzeug tat das, nach Normalisierung blieb der Lauf stabil). rclone normalisiert standardmäßig (Annahme aus der rclone-Dokumentation, nicht geprüft).

---

## Wichtige Messwerte Suche (Debug-Build, ein Prozess)

| Vorgang | Sekunden bis zu finden |
| --- | --- |
| Web-Upload .txt, Inhalt | 1,9 bis 4,0 (5 Läufe: 2,95, 4,03, 4,01, 4,05, 3,99) |
| Web-Upload docx / xlsx / pptx / pdf, Inhalt | 4,4 / 5,0 / 5,0 / 5,2 (erste Reihe: 6,2) |
| WebDAV-PUT .txt, Inhalt | 4,0 bis 6,1 (5 Läufe: 4,03, 4,04, 6,03, 6,01, 6,10) |
| WebDAV-PUT docx / xlsx / pptx / pdf (ersetzt, neuer Inhalt) | 3,15 / 2,95 / 3,05 / 3,09 |
| Neuer Dateiname nach Upload oder Umbenennen | 1,4 bis 1,9 |
| 1.500 Textdateien per WebDAV gelegt, alle im Index | etwa 20 s (zeitgleich Protokoll: 425, 1.500, 1.667, 909 Aufträge) |
| Alter Inhalt oder alter Name nach Ersetzen, Umbenennen | sofort (0,01 s) |
| Löschen, Papierkorb, Freigabe entziehen | sofort; Freigabe erteilen: sofort sichtbar in der Suche der anderen Person (Inhalt nach Indexierung, die lief schon) |
| Wiederherstellen aus dem Papierkorb | Name nach etwa 2 s, Inhalt nach 0 bis 4 s |

Gruppenfreigabe: Inhalt für Dora erst nach Indexierung (0,3 s nach dem ersten Versuch); eine Freigabe ändert nichts am Index, die Rechte werden bei der Abfrage geprüft.

**Was muss ein Administrator starten?** Nichts außer `acloud serve`. Der Prozess hat einen Zwei-Sekunden-Takt `search-work` (`server/src/app.rs:74`, Datei `server/src/console/search_work.rs`) und im Log steht je Takt „search index updated done=N“. `acloud search:work` ist ein zusätzlicher, optionaler Dauerlauf-Befehl (zum Beispiel für weitere Maschinen). Nach einer Wiederherstellung oder bei Altbeständen einmal in der Verwaltung, Seite „Suche“, „Alles indizieren“ drücken (oder `acloud search:backfill`). Den stündlichen Aufräumlauf (`sweep-storage`) startet ebenfalls `serve` (nicht abgewartet).

**Datei direkt ins Datenverzeichnis:** `DATA_DIR/files/anna/Ordner/direkt.txt`, `DATA_DIR/stray-wurzel.txt` und `DATA_DIR/blobs/ab/cd/abcd0000stray` angelegt. Server und Oberfläche merken nichts: nicht in der Liste, nicht in WebDAV, nicht in der Suche, auch nicht nach „Alles indizieren“ (3.759 Aufträge). Die Dateien bleiben unberührt (kein Löschen durch die Aufräumläufe, weil diese nur Einträge aus der Datenbank prüfen), und `backup:create` nimmt sie nicht mit. Der Inhalt eines Datenverzeichnisses entsteht allein aus der Datenbank; wer Dateien von außen einkippt, muss sie über WebDAV oder die Oberfläche hochladen.

---

## Rechte (alle Wege, auch per URL und API)

Getestet mit Bernd (Betrachter), Clara (Bearbeiter), Dora (kein Zugriff), anonym:

- Betrachter: Lesen 200; Schreiben, neue Datei, Ordner, Umbenennen, Verschieben, Papierkorb, Weiterteilen, Link erzeugen, fremde Freigaben ändern oder löschen: 403 oder 404. WebDAV: PUT, DELETE, MKCOL, MOVE 403; COPY in den eigenen Bereich 201. Versionen lesen 200, Version wiederherstellen 403. Kommentar schreiben 200 (Nextcloud erlaubt das auch).
- Ohne Freigabe (Datei, Ordner, Wurzel der Anna): `GET /files/<id>`, `/content`, `/versions`, `/comments`, `/shares`, `/thumbnail`, `/files/archive?ids=`, `/office/<id>/model`, Ordnerseite, Schreiben, Kommentieren, Teilen, Verschieben, Kopieren, Papierkorb: überall 404. WebDAV `../anna/...` 400/404. Fremde Version `GET /versions/<id>/content` und `POST /versions/<id>/restore`: 404.
- Anonym mit Link: nur Dateien innerhalb der Freigabe (200), alles andere 404; kein Schreibweg (PUT 401/404); `/public.php/webdav` 404.
- Nicht-Admin: `/admin`, `/admin/users`, `/admin/audit`, Benutzer anlegen, Rolle ändern, Backfill, IAM-Regel: alles 403; Dora wurde dabei nicht Admin.
- Dateiname `<img src=x onerror=alert(1)>.txt` wird akzeptiert (Name ist Text, die Seitenrichtlinie CSP erlaubt keine Inline-Skripte). In der Oberfläche nicht angesehen.
- Frei wählbare Person-Suche beim Teilen (`/share-targets?q=a`) liefert jeder angemeldeten Person alle Benutzer mit Namen, wie bei Nextcloud.

---

## Von Nextcloud spiegeln

Geprüft gegen diesen Server: ein eigenes Python-Werkzeug (`(lokal) t1/mirror.py`) mit denselben WebDAV-Aufrufen wie rclone (PROPFIND Tiefe 1, PUT mit `X-OC-Mtime`, DELETE, MKCOL), mit App-Passwort. Die rclone-Befehle unten wurden **nicht ausgeführt**, weil rclone nicht installiert ist (nichts ohne Rückfrage installiert); sie sind die übliche Form und müssen einmal gegen den Server laufen, bevor man ihnen traut.

Vorbereitung (einmal):
1. In a.cloud unter Konto, „Verbundene Apps“, „Neues App-Passwort“ ein Passwort für die Spiegelung erzeugen (Anzeige nur einmal). Mit eingeschaltetem Zwei-Faktor geht WebDAV mit dem echten Passwort nicht (401), das App-Passwort schon.
2. Ziel in rclone anlegen (nicht ausgeführt):

```
rclone config create acloud webdav url=https://DEINE-ADRESSE/remote.php/dav/files/DEIN-NAME/ vendor=nextcloud user=DEIN-NAME pass=$(rclone obscure 'APP-PASSWORT')
rclone config create nextcloud webdav url=https://ALTE-NC/remote.php/dav/files/DEIN-NAME/ vendor=nextcloud user=DEIN-NAME pass=$(rclone obscure 'NC-APP-PASSWORT')
```

3. Probelauf und echter Lauf (nicht ausgeführt, Einweg-Spiegel, löscht am Ziel, was an der Quelle fehlt):

```
rclone sync nextcloud: acloud: --dry-run -v
rclone sync nextcloud: acloud: --transfers 8 --checkers 16 --modify-window 1s --log-file spiegel.log -v
```

Nächtlich: dieselbe Zeile in `cron` oder `launchd`; Fehler 400 bei Namen mit `\`, Steuerzeichen, mehr als 250 Byte, `.part` und `.htaccess` sind gewollt (siehe unten), der Lauf endet dann mit Fehlern, kopiert aber alles andere.

Was ich am Server geprüft habe (mit dem Python-Werkzeug, gleiche Protokollschritte):
- 1.954 erzeugte Dateien (Umlaute, Emoji, `#`, `%`, Anführungszeichen, `+&=;`, Punkt am Anfang, Leerzeichen am Anfang und im Namen, 207 und 240 Zeichen, NFC und NFD, 5-MB-Datei, leere Datei, leere Ordner): 1.951 kopiert in 8,5 s, 167 Ordner. Abweichungen: `tab\tname.txt` (Steuerzeichen), `back\slash.txt` (Rückstrich) und ein 254-Byte-Name wurden mit 400 abgelehnt (`Path segment contains forbidden characters`, `invalid name: use 1 to 250 bytes`). Beide Regeln entsprechen Nextcloud.
- Prüfung per SHA-256 der 1.951 Dateien: gleich. Änderungszeit: gleich (Ausnahme nur die drei abgelehnten).
- Zweiter Lauf: 0 kopiert, 1.951 übersprungen (nach Normalisieren der Namen; ohne das wechselte die NFD-Datei bei jedem Lauf, siehe oben).
- Änderungen an der Quelle (10 Inhalte, 10 nur Zeit, 15 gelöscht, ein Ordner gelöscht, ein Ordner umbenannt, 2 neue): ein Lauf = 67 kopiert, 113 gelöscht, 4 Ordner angelegt; danach Hash und Zeit gleich, ein weiterer Lauf kopiert nichts.
- Große Dateien in Teilen (wie rclone/Nextcloud-Client ab 10 MB): `MKCOL /remote.php/dav/uploads/<user>/<id>`, Teile `PUT`, `MOVE .../.file` mit `OC-Total-Length` und `X-OC-Mtime`: 7-MB-Datei Hash gleich, Zeit übernommen, Hilfsordner danach weg.
- `PROPFIND` mit `Depth: infinity` wird mit 403 abgelehnt (rclone nutzt Tiefe 1). `oc:checksums` liefert 404 (nicht unterstützt), rclone vergleicht dann Größe und Zeit; mit `--checksum` hilft es nicht.
- `/status.php` und `/ocs/v1.php/cloud/capabilities` antworten (Version 35.0.4).

---

## Wiederherstellung (backup:create und backup:restore)

- `backup:create <Verzeichnis>` bei laufendem Server: 21 s, 357 MB, Ausgabe „133 Tabellen, 14645 Zeilen, 3116 Dateien“, Hinweis auf Geheimhaltung und `app.key`.
- `backup:restore` in leere Datenbank `pr9_t1_restore` mit frischem `DATA_DIR`: 23 s, „Restored 133 tables, 14645 rows and 3116 files of content“.
- Vergleich: Zeilenzahlen aller 135 Tabellen gleich bis auf `login_attempts` (4 gegen 0, flüchtig), `search_chunk` (1.931 gegen 1.930) und `search_outbox` (0 gegen 1); die letzten zwei sind Bewegung des laufenden Servers zwischen Sicherung und Zählung.
- Wiederhergestellter Server (kurz auf Port 8092 mit der Wiederherstellung): alle 3.470 Dateien von anna, bernd, clara, dora per SHA-256 gleich; Anmeldung mit gleichem Passwort; Frieda ist mit TOTP anmeldbar (App-Schlüssel ist mitgekommen); Freigaben, Gruppen, Teamordner da; Suche findet Inhalte ohne neues „Alles indizieren“. Danach den echten Server wieder auf `pr9_t1` gestartet.

---

## Nicht getestet

- rclone selbst (nicht installiert).
- Suche nach Bedeutung (pgvector fehlt in der Test-Datenbank), Embeddings, Fragen-Antworten.
- PDF-Anzeige im Betrachter und MP4-Wiedergabe in einem echten Browser; Safari und Firefox.
- Offener Tab, der live auf Entzug reagiert, ist nicht vorgesehen (kein Push); nur das Verhalten beobachtet.
- Stündlicher Aufräumlauf (`sweep`, Blobs, Uploads) nicht abgewartet; keine Prüfung, dass nach „endgültig löschen“ Blobs von der Platte verschwinden.
- Einmal-Anmeldung (SSO), Mail-Adressen der Verwaltung, Wiki-Anhänge, Chat-Uploads, Agenten-Tokens.
- Dateitypen Office-Vorschau/Bearbeiten in der Dateiliste (siehe KAPUTT/FEHLT) und Office-Funktionen selbst gehören anderen Testern.
- Eine Beobachtung nicht reproduziert: beim ersten Gesamtvergleich brach ein paralleler Download der 300-MB-Datei mit `IncompleteRead` (247 von 315 MB) ab, als 8 Verbindungen gleichzeitig lasen; fünf spätere Versuche einzeln und parallel waren fehlerfrei. Ob der Server unter Last Antworten abbricht, ist offen.
