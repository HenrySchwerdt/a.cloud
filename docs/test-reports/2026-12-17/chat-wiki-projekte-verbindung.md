# Chat, Anrufe, Wiki, Projekte, Startseite, Benachrichtigungen und das Zusammenspiel der Apps

Getestet am 17.12.2026 gegen PR 9 (Commit 37c15a3), Debug-Build, Port 8095, leere Datenbank `pr9_t4`. Playwright/Chromium, de-DE, 1440x860, dazu 1024 und 390 px sowie dunkles Design. Fünf Konten: admin (Administrator), anna, ben, cara, dora; meist zwei bis vier Browser-Kontexte gleichzeitig. Jede Wirkung wurde ein zweites Mal geprüft (Neuladen, andere Person, Datenbank, Protokoll-Anfrage, geöffnete Datei). Bilder in `bilder/` mit Vorsatz `cwp-`. Skripte: `(lokal) t4/`.

Fehler, die mein Skript verursacht hat (und die ich nicht zähle): erster `Hinzufügen`-Knopf in den Projekt-Einstellungen war das Personen-Menü; `Meta+End` im Wiki-Editor landet vor einem Infofeld; Klick in die Mitte des Editors trifft eine eingebettete Ticket-Karte und springt zum Ticket.

## Ergebnis in Zahlen

| Urteil | Anzahl |
| --- | --- |
| OK | 36 |
| HAKT | 28 |
| KAPUTT | 8 Zeilen, 5 verschiedene Fehler (K1 bis K5; K3 steht in vier Zeilen, Querweg b in einer) |
| FEHLT | 7 |
| NICHT GETESTET | 4 Zeilen, dazu die Liste am Ende |

(Zeilen der Funktionsliste; HAKT-Einzelheiten stehen in H1 bis H12.)

Sicherheit und Rechte: keine Lücke gefunden. Wer nicht im Raum, im Bereich oder im Projekt ist, bekommt über Web, Matrix, Suche, Medien und Protokoll nichts (404/403/leer). Datenverlust im engeren Sinn: keiner in den Daten selbst; aber der PDF-Export des Wikis lässt Inhalt weg (K4) und die Projekt-Oberfläche zeigt eigene Änderungen nicht an (K3).

## Funktionsliste

Sortiert nach Schmerz: zuerst KAPUTT, dann Rechte/Sicherheit, dann der Rest.

| Funktion | Urteil | Was passiert |
| --- | --- | --- |
| Datei aus Dateien in den Chat teilen: Link in der Nachricht öffnen (Empfänger) | KAPUTT | Der Link `/files/5` zeigt rohes JSON statt der Datei (K1) |
| Benachrichtigung "Datei kommentiert" führt zum Kommentar | KAPUTT | Der Klick landet auf der Startseite mit "Etwas ist schiefgelaufen" (K2) |
| Projekte: Liste/Board nach Anlegen, Verschieben, Ziehen | KAPUTT | Aktion gelingt in der Datenbank, die Seite zeigt sie erst nach Neuladen (K3) |
| Wiki: PDF-Export einer Seite und eines Bereichs | KAPUTT | Codeblock fehlt im PDF, Nummern der Liste werden zu "-", Leerzeichen werden eingedampft (K4) |
| Chat: nach Verbindungsabbruch nachladen | KAPUTT | Verpasste Nachrichten erscheinen erst bei der nächsten neuen Nachricht oder nach Neuladen (K5) |
| Chat: Raum anlegen (Gruppe), einladen, Einladung live bei Ben und Cara | OK | Erscheint sofort ohne Neuladen |
| Chat: Direktnachricht anlegen und annehmen | HAKT | Kopf mit Avatar "?" ohne Namen, Verlauf zeigt "hat den Raumnamen in  geändert"; Gegenüber muss erst "Beitreten" klicken (H1) |
| Chat: Nachricht kommt live an | OK | 0,3 bis 0,5 s, ohne Neuladen, auch auf dem zweiten Gerät derselben Person |
| Chat: Bearbeiten live | OK | Text und "(bearbeitet)" in 0,3 s beim anderen |
| Chat: Löschen live | HAKT | Wirkt sofort bei allen, aber ohne Rückfrage und ohne Rückgängig |
| Chat: Reaktionen live | OK | Emoji erscheint bei der Gegenseite sofort |
| Chat: Antworten mit Zitat | OK | Zitierter Text über der Antwort |
| Chat: Threads | OK | "1 Antwort" erscheint live, Thread-Leiste öffnet |
| Chat: Erwähnung (@-Liste, Hervorhebung, Zähler) | OK | Liste beim Tippen, Name hervorgehoben, Zähler in der Raumliste dunkler als bei normalen Nachrichten |
| Chat: Ungelesen-Zähler (Raumliste, Startseite, Glocke) | HAKT | Raumliste und Startseite stimmen; Glocke zählt anders und führt gelesene Nachrichten weiter als ungelesen (H4) |
| Chat: Dateien und Bilder senden, Vorschau, Herunterladen | OK | Datei und Bildvorschau bei allen Mitgliedern, Nicht-Mitglieder 404 |
| Chat: Suche im Raum | OK | Treffer mit Hervorhebung |
| Chat: Rollen setzen (Mitglied, Moderator, Admin) | OK | Wirkt live in der Einstellungsleiste der anderen |
| Chat: Moderator entfernt fremde Nachricht | FEHLT | Kein Knopf in der Oberfläche, obwohl "Moderator entfernt Nachrichten" dasteht; der Server erlaubt es (H2) |
| Chat: Mitglied entfernen | OK | Server-seitig sofort wirksam; Zeile "Cara Conrad wurde entfernt" |
| Chat: Entfernte Person im offenen Fenster | HAKT | Fenster zeigt den Raum weiter, jede Aktion endet in "Etwas ist schiefgelaufen" (H3) |
| Chat: Entfernte Person über Web, API, Suche, Medien | OK | Web 404, Senden 403, Sync leer, Suche leer, Medien 404 |
| Chat: Entfernte Person über Matrix liest alten Verlauf | HAKT | `/messages` und `/state` liefern bis zum Entfernen Nachrichten, im Web 404 (H3) |
| Chat: Raum verlassen | OK | Raum weg, 404, Gegenseite sieht "hat den Raum verlassen" |
| Chat: Verlauf für später Beigetretene | HAKT | Neuer Teilnehmer sieht nichts von davor (Web und Matrix), obwohl der Raum `history_visibility: shared` meldet (H5) |
| Chat: zwei Geräte einer Person | OK | Zweite Sitzung bekommt alles sofort |
| Chat: Server neu gestartet | OK | Seiten bleiben angemeldet, Nachrichten gehen in 0,3 bis 0,5 s |
| Chat: offline schreiben | HAKT | Entwurf bleibt stehen, Meldung "Keine Verbindung" (gut); doppelte Meldung (zwei gleiche Hinweise) |
| Chat: zwei Nachrichten innerhalb von 0,1 s | HAKT | Text, der in den ersten ca. 100 ms nach Enter getippt wird, geht verloren |
| Chat: "Space" (Raum aus Gruppe oder Teamordner) | FEHLT | Nur "Direktnachricht" und "Raum"; kein Raum zu einer Gruppe oder einem Teamordner (obwohl `docs/chat.md` das beschreibt) |
| Chat: Anruf-Knopf ohne LiveKit | HAKT | Kein toter Knopf, aber auch kein Hinweis, dass Anrufe aus sind; `/meet` ist 404 mit Knopf "Zu meinen Dateien" (H6) |
| Matrix: /versions, Login, Sync, Senden | OK | `/versions` v1.6, Passwort-Login, Long-Poll in 0,01 s, Senden 200, falsches Token 401 |
| Matrix: Außenstehende | OK | messages/state/send/join 403, Sync leer, Medien und Thumbnail 404 |
| Wiki: Bereich anlegen (mit Vorlage), Seitenbaum | OK | Teambereich legt Startseite plus drei Seiten an |
| Wiki: Blöcke (Überschrift, Listen, Aufgaben, Tabelle, Code, Infofeld, Bild) überstehen Veröffentlichen und Neuladen | OK | Ansicht und Editor nach Neuladen gleich |
| Wiki: Markdown-Kürzel | FEHLT | Nur "- " und "1. " wirken; `#`, `>`, ` ``` `, `[ ]`, `---` bleiben Text; im Schrägstrich-Menü passt "/Überschrift 1" wegen des Leerzeichens nicht (H8) |
| Wiki: Leerzeilen und Leerzeichen exakt | OK | 4 Leerzeichen vorn, 3 Leerzeilen, 7 Leerzeichen mitten bleiben in Editor und Ansicht |
| Wiki: Verlauf und Vergleich | OK | Versionen 1 bis 5, Vergleich markiert neue Zeilen |
| Wiki: Version wiederherstellen | NICHT GETESTET | Knopf da, nicht ausgeführt |
| Wiki: zwei Personen gleichzeitig | HAKT | Keine Live-Anzeige des anderen; zweite Person bekommt beim Veröffentlichen den guten Dialog "Jemand hat ... Trotzdem veröffentlichen" (412), frühere Version bleibt im Verlauf |
| Wiki: Rechte eines Bereichs | OK | Fremde 404, Ben nach Freigabe sieht und bearbeitet, Gruppe "Web-Team" sieht (Darf ansehen) |
| Wiki: Suche | OK | Titel, Text, global und im Wiki; Beschreibung des Bereichs wird nicht gefunden |
| Wiki: Kommentare | HAKT | `@benutzername` nur als Text (keine Liste), Benachrichtigung ist "hat Editor-Test kommentiert" und führt auf die Seite, nicht zum Kommentar (H9) |
| Wiki: Link zwischen Seiten (`[[`) | OK | Auswahlliste, Link wird gesetzt |
| Wiki: Ticket einbetten | OK | Karte WEB-1, Klick öffnet das Ticket |
| Wiki: Datei einbetten | HAKT | Karte da, Klick geht auf eine Dateisuche statt auf die Datei |
| Wiki: Papierkorb, Verschieben, Kopieren, Einschränkungen pro Seite, Archiv | NICHT GETESTET | Zeit |
| Wiki: Word-Export | NICHT GETESTET | Datei kommt (2,9 KB), Inhalt nicht geöffnet |
| Projekte: Projekt anlegen | OK | Scrum oder Kanban, Schlüssel WEB |
| Projekte: Ticket anlegen | HAKT | Wird angelegt (Toast "WEB-6 erstellt"), erscheint aber nicht (K3) |
| Projekte: Backlog, Sprint anlegen, Ticket in Sprint ziehen | KAPUTT | Siehe K3 |
| Projekte: Sprint starten, Sprint-Board, Karte in Spalte ziehen | KAPUTT | Sprint startet; Karte springt nach dem Ziehen zurück, Datenbank hat sie schon verschoben (K3) |
| Projekte: Roadmap | OK | Zeitleiste mit Epic und "Terminieren" (nur angesehen) |
| Projekte: Berichte, Releases | NICHT GETESTET | Nur geöffnet: Burndown/Velocity/Fluss-Diagramm sichtbar, Releases leer |
| Projekte: Bearbeiter, Priorität, Story Points, Fälligkeit | OK | Wirken, nach Neuladen da; Ben bekommt "Dir zugewiesen" |
| Projekte: Labels | HAKT | Freies Textfeld, Kommas als Trenner, keine Auswahl, keine Chips |
| Projekte: Kommentare | HAKT | Klick auf "Zum Schreiben klicken" öffnet den Editor ohne Fokus, erste Tasten gehen verloren; versprochene @-Liste erscheint nicht (H7) |
| Projekte: Filter und Abfrage | OK | `project = WEB AND ...` findet, 7 Ergebnisse |
| Projekte: Sammelbearbeitung | OK | 2 ausgewählt, Status Done, Liste sofort aktualisiert |
| Projekte: CSV Export | HAKT | Komma statt Semikolon, Priorität als Zahl, englische Spalten, Fällig leer |
| Projekte: CSV Import | OK | 2 Vorgänge importiert (Toast "Vorgänge", sonst "Tickets") |
| Projekte: Automatisierung | OK | Regel "Ticket erstellt -> Label neu" setzte das Label auf das neue Ticket |
| Projekte: Dashboard | OK | Gadget "Offen (10)" mit Aufteilung nach Status (Titel heißt "Offen", zählt aber alle) |
| Projekte: Rechte | HAKT | Server: Betrachter 403, Nicht-Mitglied 404. Oberfläche: Betrachter sieht "Ticket erstellen" und Status-Menü, bei Klick englische Meldung "Your role in this project is read-only." (H10) |
| Startseite: Inhalt (Termine, Einladungen, Mail, Chat, Wiki, Weitermachen) | HAKT | Reiche Seite, aber Einladung nicht anklickbar, Inhalt nur 1200 px breit, Suchfeld zeigt "Dateien, Personen und Te" abgeschnitten |
| Startseite/App-Wechsler: Docs, Sheets, Slides | FEHLT | Weder Kachel noch Eintrag im Wechsler; "Neu" kennt Dokument und Tabelle, keine Präsentation (X3) |
| Glocke: Zählung, Inhalt, "Alle als gelesen" | HAKT | Siehe H4 |
| Glocke: Kalender-Einladung, Zusage an den Organisator | FEHLT | Einladung nur auf der Startseite ("Wartet auf dich"), Anna erfährt von der Zusage nichts |
| Benachrichtigungen einstellen | HAKT | Nur Dateien, Wiki, Mail; Chat, Kalender, Projekte nicht abschaltbar |
| Globales "Neu" neben dem App-Knopf | HAKT | Zwei Hauptknöpfe in Chat, Wiki, Projekte, Kontakte, Mail; "Neu > Vorgang" öffnet "Ticket erstellen" und wechselt die App (X2) |
| Globale Suche | OK | Findet Datei, Chat, Termin, Person, Ticket, Wiki; Nicht-Mitglieder und Entfernte finden Chat nicht |
| Querweg (a) Einladung, Video, Notizen | FEHLT | Kein Videoraum, kein Chat-Link, keine Wiki-Notiz am Termin (X1) |
| Querweg (b) Datei besprechen | KAPUTT | Link und Benachrichtigung führen ins Leere (K1, K2) |
| Querweg (c) Nachricht wird Ticket oder Termin | FEHLT | Kein Eintrag im Nachrichtenmenü (X4) |
| Querweg (d) Ticket mit Datei, Wiki, Person | HAKT | Datei anhängen und Wiki-Einbettung gehen; Rückwege fehlen (X5) |
| Querweg (e) Neue Kollegin am ersten Tag | HAKT | Landet in Dateien, nur der Teamordner kündigt sich an (X6) |
| Oberfläche: gleiche Sache, verschiedene Wörter | HAKT | Siehe Abschnitt Wörter |
| Oberfläche: englische Wörter | HAKT | Epic/Story/Task/Bug/Subtask, To Do/In Progress/In Review/Done, "relates", Contacts, Issuer, Story Points |
| Oberfläche: 1440, 1024 | OK | Kein Überlauf |
| Oberfläche: 390 px | HAKT | Kein Überlauf, aber untere Leiste ohne Wiki und Projekte; Projekt-Titel "We..." und Tabs abgeschnitten; schwebendes "Neu" nur dort |
| Oberfläche: dunkel | OK | Chat, Wiki, Board, Ticket, Kalender, Dateien lesbar und stimmig |
| Oberfläche: Überlappung, Leerzustände | HAKT | Dialogknöpfe kleben am Feld (Projekt/Ticket erstellen); Leerzustände sonst mit Anleitung; zwei `main` ineinander (H11) |
| Konsole: CSP-Fehler "inline style" | HAKT | Bei jedem Dialog und jeder Seite mit Popup eine Meldung in der Konsole (H12) |

## KAPUTT

### K1 Link zur geteilten Datei im Chat zeigt rohes JSON (Querweg b)
Schritte: Anna im Chat mit Ben: Anhängen, Aus Dateien..., "Quartal" tippen, Datei anklicken, Bearbeiter, Teilen (6 Klicks). Ben sieht die Karte "Quartal.txt Bearbeiter" live nach 23 ms und klickt sie.
Erwartet: Die Datei öffnet sich in Dateien (oder im Editor).
Tatsächlich: `http://localhost:8095/files/5` zeigt `{"id":5,"name":"Quartal.txt",...}` als Text. Die Datei ist nur über "Mit mir geteilt" erreichbar.
Ursache: `server/resources/js/features/chat/model/files.ts:15` (`fileHref` gibt `/files/${id}`), das ist der JSON-Endpunkt `GET /files/{id}` (`crates/api/routes.toml:315`), keine Seite.
Bild: [cwp-chat-sharefile-ben-open](bilder/cwp-chat-sharefile-ben-open.webp), [cwp-chat-sharefile-ben](bilder/cwp-chat-sharefile-ben.webp).

### K2 Benachrichtigung zum Datei-Kommentar führt ins Leere (Querweg b)
Schritte: Ben schreibt in Mit mir geteilt, Details, Kommentare "Bitte Zeile 2 pruefen @anna". Anna öffnet die Glocke und klickt den Eintrag "Quartal.txt 11:08".
Erwartet: Datei mit geöffneter Kommentarleiste.
Tatsächlich: Weiterleitung auf `/files/folders/5?select=5&panel=comments`, die Seite fällt auf die Startseite zurück, Toast "Etwas ist schiefgelaufen". Gleiches für den Eintrag zur Freigabe (`/files/folders/5?open=5`). Außerdem steht im Eintrag nur der Dateiname, nicht wer was getan hat.
Ursache: `crates/core/src/files/comments.rs:112` baut den Link mit der Datei-ID als Ordner-ID.
Bild: [cwp-notice-file-landing](bilder/cwp-notice-file-landing.webp), [cwp-bell-anna-file](bilder/cwp-bell-anna-file.webp).

### K3 Projekte: die Seite zeigt Änderungen nicht an
Schritte (jeweils auf frischer Seite, 2 bis 12 s gewartet):
1. Backlog, "Ticket erstellen", Text, Erstellen: Toast "WEB-7 erstellt", Zähler bleibt "5 Tickets" (Datenbank hat 7).
2. "Sprint erstellen": Sprint erscheint nicht.
3. Ticket in "Tickets hierher ziehen" ziehen: Karte bleibt im Backlog, Datenbank: `sprint_id = 1`.
4. Board, Karte nach "In Progress" ziehen: Karte bleibt in "To Do", nach Neuladen steht sie in "In Progress".
Erwartet: sofort sichtbar, oder die Karte springt nicht zurück.
Tatsächlich: erst nach Neuladen. Eine Person hält jede dieser Aktionen für misslungen und wiederholt sie.
Ursache: `server/resources/js/features/projects/model/nav.ts:22-24` lädt nur `issue`, `projects`, `filters` nach, `model/act.ts:3-8` reicht keine weiteren Namen durch; `ui/Backlog.tsx:27` und `:97` und `ui/CreateIssueDialog.tsx:37-55` rufen `act` ohne `backlog` oder `board`. (Listenansicht und Sammelbearbeitung aktualisieren sich, weil sie anders laden.)
Bilder: [cwp-proj-backlog](bilder/cwp-proj-backlog.webp) (nach Anlegen "0 Tickets"), [cwp-proj-sprint-created](bilder/cwp-proj-sprint-created.webp), [cwp-proj-board-drag](bilder/cwp-proj-board-drag.webp), [cwp-proj-sprint-reload](bilder/cwp-proj-sprint-reload.webp).

### K4 Wiki-PDF lässt Inhalt weg
Schritte: Seite "Editor-Test" (Überschrift, Text, Listen, Aufgaben, Codeblock `let x = 1; print(x)`, Leerzeichen, Tabelle) veröffentlichen, Menü "Als PDF exportieren" (und "Bereich als PDF exportieren").
Erwartet: alles auf der Seite, Nummerierung 1., 2., Aufgaben mit Kästchen, Leerzeichen wie im Text.
Tatsächlich (pdftotext): der Codeblock fehlt vollständig; "Erstens/Zweitens" erscheinen als "- Erstens"; "A       B" mit 7 Leerzeichen wird "A B"; die vier Leerzeichen vor "vier Leerzeichen vorne" sind weg. Die Ansicht und der Editor sind richtig.
Ursache: nicht gefunden (`server/src/http/handlers/wiki_exports.rs:73`, Umwandlung liegt vermutlich im Office-Konverter).
Datei: [cwp-wiki-export-seite.pdf](bilder/cwp-wiki-export-seite.pdf).

### K5 Chat holt nach Verbindungsabbruch nichts nach
Schritte: Anna im Chat, Netz aus, Ben schreibt "Verpasst A", Netz an, 8 s warten.
Erwartet: "Verpasst A" erscheint nach Wiederverbindung.
Tatsächlich: erscheint nicht; erst als Ben danach "Danach B" schreibt (314 ms), oder nach Neuladen.
Ursache: `server/resources/js/http/chat.ts:26-29` reagiert nur auf `update`-Ereignisse, es gibt kein Neuladen beim erneuten Öffnen des Streams.
Bild: [cwp-chat-online-again](bilder/cwp-chat-online-again.webp).

## HAKT

### H1 Direktnachricht: Kopf und Verlauf
Anna legt DM mit Ben an. Erwartet: Kopf "Ben Becker", sauberer Verlauf. Tatsächlich: Avatar "?", kein Name, Platzhalter "Nachricht an" ohne Namen, Verlauf "Anna Adler hat den Raumnamen in  geändert / hat das Thema in  geändert" (leerer Name). Ben sieht keine Nachricht, sondern "Du bist in diesen Raum eingeladen" (Beitreten/Ablehnen), und die Einladung steht nicht in der Glocke. Bilder [cwp-chat-dm-empty](bilder/cwp-chat-dm-empty.webp), [cwp-chat-ben-invite2](bilder/cwp-chat-ben-invite2.webp), [cwp-chat-dm-2](bilder/cwp-chat-dm-2.webp).

### H2 Moderator kann in der Oberfläche keine fremde Nachricht entfernen
Ben (Moderator) fährt über Caras Nachricht: nur Reaktion, Antworten, Thread. Die Hilfe "Moderator: entfernt zusätzlich Nachrichten" verspricht mehr. Per API (`DELETE /chat/rooms/{room}/messages/{event}`) geht es, Cara sieht "Diese Nachricht wurde gelöscht." Ursache: `features/chat/MessageActions.tsx:12` (`if (!message.own ...) return save`). Bild `cwp-chat-mod-menu.png`.

### H3 Entfernte Person
Anna entfernt Cara über "..." (ohne Rückfrage). Cara hat den Raum offen: er bleibt vollständig sichtbar, ihre nächste Aktion zeigt "Etwas ist schiefgelaufen"; nach Neuladen: 404-Seite mit Knopf "Zu meinen Dateien". Sicher (kein Leck: weder neue Nachricht noch Suche), aber verwirrend. Über Matrix liest sie weiter alles bis zum Entfernen (spezifikationskonform, widerspricht aber dem 404 im Web). Bild [cwp-chat-kicked-cara](bilder/cwp-chat-kicked-cara.webp).

### H4 Glocke und Zähler
Nach dem Test: Raumliste "1", Startseite "1 ungelesen", Glocke "10 ungelesen", später "2 ungelesen" bei zwölf sichtbaren Einträgen. Jede Chatnachricht steht einzeln in der Glocke und bleibt ungelesen, auch wenn der Raum offen war und die Nachricht live gelesen wurde. Jede Feldänderung an einem Ticket ist ein eigener Eintrag ("Anna Adler hat WEB-1 geändert" fünfmal). Einträge der Dateien haben keinen Text außer dem Dateinamen. Bilder [cwp-bell-ben](bilder/cwp-bell-ben.webp), [cwp-bell-ben-proj](bilder/cwp-bell-ben-proj.webp), [cwp-notif-prefs](bilder/cwp-notif-prefs.webp).

### H5 Verlauf für später Beigetretene
Admin wird eingeladen und tritt bei: sieht nur "admin ist dem Raum beigetreten", alle früheren Nachrichten fehlen; per Matrix `/messages` ebenfalls nur Beitritt. Der Raum meldet aber `history_visibility: shared`. Eine neue Kollegin im Teamraum sieht nie, was vorher besprochen wurde. Bild [cwp-chat-history-admin](bilder/cwp-chat-history-admin.webp).

### H6 Anrufe ohne LiveKit
`/meet` antwortet 404 mit Toast und "Zu meinen Dateien" (Bild [cwp-tour-meet](bilder/cwp-tour-meet.webp)`). Im Chat gibt es keinen Anruf-Knopf, in der Verwaltung keine Anzeige "Anrufe aus", im Neu-Menü fehlt "Meeting" (der Text `shell.new.meeting` existiert), im Termin gibt es keine Videoraum-Zeile. Keine toten Knöpfe, aber nirgends der Satz "Anrufe sind nicht eingerichtet". Wer Anrufe sucht, glaubt an einen Fehler.

### H7 Ticket-Kommentare
Klick auf "Zum Schreiben klicken. / für Befehle, @ für Personen, # für Tickets." öffnet den Editor, der Fokus liegt auf `BODY`, getippter Text geht verloren; zweiter Klick nötig. `@be` zeigt keine Personenliste. Speichern nur über den Knopf, Strg+Enter tut nichts. Bild [cwp-proj-comment-mention](bilder/cwp-proj-comment-mention.webp).

### H8 Wiki-Editor
Nur "- " und "1. " werden zu Listen; `#`, `##`, `>`, ` ``` `, `[ ]`, `---` bleiben Text (Bild [cwp-wiki-blocks1](bilder/cwp-wiki-blocks1.webp)`). Schrägstrich-Menü kennt Überschriften, Listen, Aufgaben, Tabelle, Code, Hinweisfelder, Aufklappbereich, Inhaltsverzeichnis, Bild, Datei, Ticket, Status, Link, Person, aber kein Zitat und keine Trennlinie. "/Überschrift 1" (mit Leerzeichen) filtert nicht, "/Überschrift" schon.

### H9 Wiki-Kommentar-Benachrichtigung
Ben kommentiert "@anna bitte pruefen: Zeile 3". Anna: Glocke "Ben Becker hat Editor-Test kommentiert 10:55", Klick öffnet die Seite ohne Kommentarleiste und ohne den Text. Ohne gültigen Namen (`@An`) keine Benachrichtigung (richtig).

### H10 Projektrechte in der Oberfläche
Cara (Betrachterin) sieht auf "Deine Arbeit" "Ticket erstellen", ein Dialog ohne Projektauswahl, Erstellen tut nichts. Auf dem Ticket öffnet das Status-Menü; Auswahl endet im Toast "Your role in this project is read-only." (englisch, `403 POST /projects/issue/3/move`). Server-seitig sauber. Bild [cwp-proj-viewer-edit](bilder/cwp-proj-viewer-edit.webp).

### H11 Zwei `main`-Elemente
`server/resources/js/features/chat/ChatApp.tsx:41` setzt `<main>` in das `<main id="main">` von `features/shell/Shell.tsx:74`. Folge für Bildschirmleser und Tests (`locator('main')` trifft zwei).

### H12 Konsolenfehler bei jedem Dialog
`Applying inline style violates the following Content Security Policy directive 'style-src 'self' 'nonce-...''` beim Öffnen von Chat-Dialogen, Termin, Wiki, Ticket-Dialog, Admin. Nicht sichtbar, aber ein Stil wird blockiert; sammelt Konsolenrauschen.

## Querwege über mehrere Apps (Herzstück)

### X1 (a) Einladung zum Termin mit Videoraum, Beitritt, Chat, Notizen
Schritte (Anna): Neu, Termin (2 Klicks), Titel, "Weitere Optionen" (1), Gäste "ben" tippen und auswählen (2), Speichern (1): 6 Klicks. Ben: Startseite, "Wartet auf dich: Einladung: Sprintplanung" mit "Zusagen" (1 Klick), später "Als Nächstes ... Jetzt".
Bricht: kein Videoraum (keine Zeile "Video" im Termin, Anrufe aus), keine Beitrittstaste auf der Startseite bei "Jetzt", die Einladung selbst ist nicht anklickbar (Klick bleibt auf `/home`), Glocke zeigt die Einladung nicht, Anna wird über die Zusage nicht benachrichtigt (Anna sieht in ihrem Termin "Ben Becker: Zugesagt" nur beim Öffnen), und im Termin gibt es keinen Chat-Link und keine Wiki-Notiz.
Erwartet: Zeile "Videokonferenz hinzufügen", "Besprechungsnotizen" als Wiki-Seite mit Rückverweis am Termin, Chat-Raum zum Termin.
Behelf für Notizen: Wiki, Seite anlegen (5 Klicks), URL kopieren, Termin bearbeiten, in Beschreibung einfügen (4 Klicks): 9 Klicks, nur ein loser Text.
Bilder [cwp-event-edit](bilder/cwp-event-edit.webp), [cwp-event-popover](bilder/cwp-event-popover.webp), [cwp-home-ben-invite](bilder/cwp-home-ben-invite.webp).

### X2 Globales "Neu" und App-Knopf
"Neu" bietet überall Dokument, Tabelle, Termin, Kontakt, Vorgang (im Kalender und Kontakte steht der eigene Eintrag vorn). Es fehlen Präsentation, Wiki-Seite, Chat, Projekt, Mail. In Chat ("Neuer Chat"), Wiki ("Bereich anlegen"), Projekte ("Ticket erstellen"), Kontakte ("Kontakt erstellen"), Mail ("Verfassen"), Verwaltung ("Benutzer hinzufügen") steht der eigene Hauptknopf neben "Neu". "Neu > Vorgang" wechselt auf `/projects` und öffnet "Ticket erstellen" (Projekt vorgewählt), egal aus welcher App. In Wiki erzeugt "Neu > Dokument" ein Office-Dokument (`/office/9`), keine Wiki-Seite. Bilder [cwp-neu-chat](bilder/cwp-neu-chat.webp), [cwp-neu-projects](bilder/cwp-neu-projects.webp).

### X3 App-Wechsler und Startseite
Wechsler: Heute, Dateien, Kalender, Chat, Kontakte, Wiki, Mail, Projekte, Konto. Kachelreihe der Startseite genauso. Docs, Sheets, Slides erreicht man nur über Dateien, "Neu". Auf 390 px zeigt die untere Leiste nur Heute, Dateien, Kalender, Mail, Chat. Bild [cwp-appswitcher](bilder/cwp-appswitcher.webp).

### X4 (c) Chatnachricht wird Ticket oder Termin
Fremde Nachricht: Reaktion, Antworten, Im Thread antworten. Eigene: dazu Bearbeiten, Löschen. Kein "Als Ticket", kein "Als Termin", kein Kopieren-Eintrag. Behelf Ticket: Text markieren und kopieren (2), Apps, Projekte (2), Ticket erstellen (1), einfügen und Erstellen (2): 7 bis 8 Klicks, danach kein Verweis zwischen Nachricht und Ticket. Behelf Termin: Neu, Termin (2), Titel tippen, Speichern: 4 Klicks, ebenfalls ohne Verweis. In der Beschreibung eines Tickets bietet "/" nur "Person erwähnen" und "Ticket verlinken", nichts für Chat.

### X5 (d) Ticket mit Datei, Wiki-Seite und Person, von jeder Seite findbar
- Datei am Ticket: Datei anhängen (Plus), "Quartal" suchen, anklicken: 3 Klicks, wirkt. "Öffnen" springt auf `/files/search?q=Quartal.txt&open=5` (Umweg über Suche). Von der Datei aus: im Detail-Bereich steht nichts vom Ticket (FEHLT).
- Wiki-Seite: im Wiki "Einfügen, Vorgang, WEB-1 tippen, Treffer anklicken": 4 Klicks, Karte klickbar zum Ticket. Vom Ticket aus kein Hinweis auf die Seite (FEHLT). Globale Suche "WEB-1" findet Tickets und die Wiki-Seite (OK).
- Person: Bearbeiter wählen (2 Klicks); Ben sieht es unter "Dir zugewiesen" auf Startseite, in "Deine Arbeit" und in der Glocke. Erwähnung (`@`) im Ticket-Kommentar fehlt (H7).
Bilder [cwp-issue-attached](bilder/cwp-issue-attached.webp), [cwp-wiki-embed-view](bilder/cwp-wiki-embed-view.webp).

### X6 (e) Neue Kollegin Dora
Verwaltung: Benutzer hinzufügen (Name, Benutzername, E-Mail, Passwort: 6 Eingaben, 2 Klicks). Gruppe "Web-Team": erstellen (3 Klicks), "0 Mitglieder" öffnen, drei Personen suchen und anklicken (6 Klicks). Teamordner: erstellen (3), Bearbeiten, Gruppe wählen, Hinzufügen, Speichern (5). Wiki-Bereich: Bereichseinstellungen, Gruppe suchen, anklicken (4). Projekt: Einstellungen, Person wählen, Hinzufügen (4). Chat-Raum, Kalender: keine Verknüpfung zur Gruppe. Zusammen etwa 35 Klicks in vier Apps, kein "Neue Person einrichten" an einem Ort.
Doras erster Tag: Anmeldung landet in Dateien (nicht auf der Startseite). Dateien: "Web Team Ordner" liegt zwischen den eigenen Dateien. Startseite: "Web Team Ordner wurde mit dir geteilt, von Web Team Ordner" (Absender ist der Ordner, nicht die Verwaltung), kein Hinweis auf Wiki-Bereich (sichtbar, "Darf ansehen") und Projekt (Mitglied). Chat: leer, kein Teamraum. Kalender: leer, kein gemeinsamer Kalender. Mail: klarer Satz "Du hast noch keine Mail-Adresse. Bitte einen Administrator, dir eine zuzuweisen." (gut). Kontakte leer. Projekte: "Noch nichts zugewiesen". Fehlt: Willkommen, Teamraum, gemeinsamer Kalender, Hinweis auf Wiki und Projekt. Die Gruppenseite sagt "Mit Gruppen teilst du Dateien und vergibst Teamordner-Zugriff"; Wiki-Bereiche nehmen Gruppen an, Projekte nur einzelne Personen.
Bilder [cwp-dora-home](bilder/cwp-dora-home.webp), [cwp-dora-mail](bilder/cwp-dora-mail.webp), [cwp-admin-group-filled](bilder/cwp-admin-group-filled.webp).

## Matrix: ist eine Verbindung da, funktioniert sie, was fehlt

Zeilen und Spalten: Dateien (D), Docs (Dx), Kalender (K), Mail (M), Kontakte (Ko), Chat (C), Wiki (W), Projekte (P). Docs sind Dateien mit eigenem Editor (`/office/{id}`), deshalb nehmen sie an allem teil, was Dateien können.

| Paar | Verbindung da? | Funktioniert? | Fehlt, was man erwartet |
| --- | --- | --- | --- |
| D - Dx | ja | OK | Docs liegen in Dateien, Neu > Dokument erzeugt eine Datei |
| D - K | nein | - | Datei an Termin anhängen (FEHLT) |
| D - M | nicht getestet | - | keine Mail-Domain eingerichtet |
| D - Ko | nein | - | Dateien an Kontakt, Foto ausgenommen (FEHLT) |
| D - C | ja (Anhängen, Aus Dateien, mit Rechtewahl) | Teilen OK, Link KAPUTT (K1), Kommentar-Hinweis KAPUTT (K2) | Direktlink in die Datei, Dateikommentar im Chat |
| D - W | ja (Datei einbetten, Anhang) | Karte da, Klick geht auf Suche (HAKT) | direkter Link |
| D - P | ja (Datei anhängen) | OK, "Öffnen" über Suche | Rückweg von der Datei zum Ticket (FEHLT) |
| Dx - K | nein | - | Dokument am Termin (FEHLT) |
| Dx - M | nicht getestet | - | |
| Dx - Ko | nein | - | |
| Dx - C | wie D - C | wie D - C | |
| Dx - W | wie D - W | wie D - W | |
| Dx - P | wie D - P | wie D - P | |
| K - M | nicht getestet | - | Einladung per Mail, keine Mail-Domain |
| K - Ko | nicht getestet | - | Gäste kommen aus der Personenliste; Kontakte ohne Konto nicht geprüft |
| K - C | nein | Einladung nur auf Startseite | Chat-Raum zum Termin, Hinweis im Chat, Antwort an Organisator (FEHLT) |
| K - W | nein | - | Notizen-Seite am Termin (FEHLT) |
| K - P | nein | - | Fälligkeit im Kalender, Termin aus Ticket (nicht gefunden) |
| M - Ko, M - C, M - W, M - P | nicht getestet | - | keine Mail-Domain; Mail erklärt gut, warum sie leer ist |
| Ko - C | nein | - | Karte hat nur "Als vCard exportieren" und "Löschen"; kein Chat, keine Mail, kein Termin (FEHLT) |
| Ko - W, Ko - P | nein | - | |
| C - W | nein | - | Seite im Chat teilen mit Vorschau (FEHLT) |
| C - P | nein | - | Nachricht zu Ticket, Ticket-Änderungen in den Raum (FEHLT, X4) |
| W - P | ja (Ticket einbetten) | OK, Karte öffnet Ticket | Rückverweis vom Ticket zur Seite (FEHLT); Suche findet beide |

Gemeinsame Teile, die funktionieren: Globale Suche über alle Arten, Glocke mit Gruppen je App, "Neu" mit Dokument/Tabelle/Termin/Kontakt/Vorgang, Gruppen in Wiki-Rechten und Teamordnern.

## Wörter: gleiche Sache, verschiedene Namen

Aus Oberfläche und `server/resources/js/i18n/de/*.ts`:

| Sache | Verschiedene Wörter (Ort) |
| --- | --- |
| Arbeitseinheit im Projekt | "Ticket" (Projekte, 33 Stellen), "Vorgang" (Neu-Menü `shell.ts:10`, Suche "Vorgänge", Wiki-Block, CSV-Import, Dashboard, Regeln, Releases, Rechte "Vorgänge bearbeiten"), "Issue" (Admin-Suche) |
| Dialog dazu | "Neu > Vorgang" öffnet "Ticket erstellen" |
| Videoanruf | "Meeting" (Meet, Neu-Menü), "Anruf", "Videoanruf" (Chat), "Besprechungsräume" (Kalender) |
| Ort des Wissens | "Wiki" (App), "Wissensdatenbank" (Leerzustand), "Bereich" (Space), "Seiten" |
| Gruppenort im Chat | "Raum" (Dialog, Liste) gegen "Space" (Entwurf), "Gruppe" in der Verwaltung |
| Zugriffsstufen | Dateien "Betrachter/Bearbeiter/Verwalter", Chat "Mitglied/Moderator/Admin", Projekte "Betrachter/Mitglied/Administrator", Wiki "Darf ansehen/Darf kommentieren/Darf bearbeiten/Admin", Chat-Datei "Betrachter/Bearbeiter" |
| Speichergrenze | "Speicherlimit in GB" (Benutzer), "Kontingent in GB" (Teamordner), "Quota" im Quelltext |
| Speicher | Seitenleiste Dateien "Speicher 0 B belegt" und Verwaltung "Speicher" (= Teamordner) |
| Marker | "Label(s)" (Projekte, Kontakte, Wiki), "Markiert" (Dateien), "Stern/Favoriten" (Wiki), "Projekt markieren" |
| Neu anlegen | "erstellen" (Projekt, Ticket, Kontakt, Gruppe, Teamordner), "anlegen" (Seite, Bereich), "hinzufügen" (Benutzer), "Verfassen" (Mail), "Neuer Chat" |
| Mail | "Mail" (App), "E-Mail" (Startseite, Verwaltung) |
| Kontakte | Adressbuch hat den Namen "Contacts" |
| Abbrechen/Schließen | Dialoge teils "Abbrechen", Wiki-Editor "Schließen" und "Veröffentlichen", Ticket "Speichern" |
| Anrede | überall "du", aber "In Ihren Dateien suchen" (`richtext.ts:76`) |
| Zahl | "1 Gruppen", "1 Ergebnisse" |
| Zusagen | Kalender "Ja/Vielleicht/Nein", Startseite "Zusagen/Ablehnen" |

## NICHT GETESTET

- Mail in allen Verbindungen (keine Mail-Domain, keine Adresse vergeben; Mail erklärt es gut).
- Wiki: Version wiederherstellen, Papierkorb, Verschieben, Kopieren, Einschränkungen pro Seite, Archiv, Vorlagen speichern, Word-Export-Inhalt, Aufklappbereich, Inhaltsverzeichnis, Status-Etikett, Datumsetikett.
- Projekte: Berichte (nur geöffnet), Releases anlegen, Roadmap mit Terminen, gespeicherte Filter und Teilen, Unteraufgaben, Ticket-Verknüpfung (nur Dialog gesehen), Workflow-Übergänge sperren, WIP-Limits.
- Chat: Ende-zu-Ende (alle Räume waren unverschlüsselt), Push, Raumbild, Raum sperren/Bann, "Zu Datum springen", Benachrichtigungsstufe pro Raum, Matrix-Sliding-Sync, Schlüssel-Upload.
- Anrufe: nicht eingerichtet, LiveKit wie verlangt nicht installiert.
- Barrierefreiheit mit Bildschirmleser, Tastaturbedienung, Lasttest.
- Echte Zwei-Spalten-Ansicht auf Tablets (nur 1024 px).
