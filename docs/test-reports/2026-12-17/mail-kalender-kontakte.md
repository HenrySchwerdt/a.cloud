# Mail, Kalender, Kontakte: Funktionsliste

Getestet gegen PR 9 (Commit 37c15a3), Debug-Build, Port 8094, Datenbank `pr9_t3`, Mail-Dienst nativ gestartet (`acloud mail:serve`, Ports 25125 SMTP, 25587 Submission, 25465 SMTPS, 25143 IMAP, 25993 IMAPS, selbstsigniertes Zertifikat, `MAIL_HOSTNAME=mail.example.org`). Drei Konten (anna = Admin, bob, carol), Domain `example.org`. Browser: Playwright/Chromium, de-DE, 1440x860, je ein Blick bei 390x844. Protokolle: python `imaplib`/`smtplib`; `requests` ist auf dieser Maschine nicht installiert (und kein Zugriff nach außen), die CalDAV/CardDAV-Läufe liefen deshalb mit `urllib`. Die "Nextcloud-Exporte" (.ics, .vcf) habe ich selbst im Nextcloud-Stil erzeugt (keine echten Dateien): Serie mit Ausnahme und EXDATE, zwei Erinnerungen (Anzeige und E-Mail), deutsche Texte mit Umlauten und „“, Europe/Berlin mit VTIMEZONE, UTC-Termin, mehrtägig ganztägig, Sommerzeitwechsel, VTODO; vCard 3.0 mit PHOTO, mehreren TEL/EMAIL, ADR, BDAY, CATEGORIES, gefalteten Zeilen. Dateien: `(lokal) t3/data/`.

Außerhalb habe ich nichts kontaktiert. Ein Mail an `foreign.invalid` wurde nur in die Warteschlange gelegt. Der DNS-Check der Admin-Seite hat von sich aus echte DNS-Abfragen nach `example.org` gemacht (siehe Befund 3).

## Übersicht

| Nr | Funktion | Urteil | Was passiert |
| --- | --- | --- | --- |
| 1 | Kalender: Aufgaben (VTODO) per .ics importieren | KAPUTT | Beim Import fehlen sie stillschweigend ("4 neue, 0 übersprungen"), die Aufgabe ist weg |
| 2 | Kalender: .ics exportieren, wenn der Kalender Aufgaben enthält | KAPUTT | Der Export enthält nur VEVENT; per CalDAV abgelegte Aufgaben fehlen in der Datei |
| 3 | Admin: DNS-Prüfung (MX/SPF/DKIM/DMARC) | KAPUTT | Zeigt "Gefunden" für jeden vorhandenen Eintrag, auch für fremde Werte (`v=spf1 -all`, `p=reject` der echten example.org) |
| 4 | Admin: DNS-Seite, MX-Wert | KAPUTT | Zeigt `localhost.`, weil der Web-Dienst `MAIL_HOSTNAME` nicht kennt (Compose gibt es nur dem Dienst `mail`) |
| 5 | Mail: formatierter Text (fett, kursiv, Liste, Zitat) | KAPUTT | Der Editor ist ein Textfeld; "Fett" schreibt `**…**`, die Sternchen gehen so beim Empfänger an |
| 6 | Kalender: Einladung an Adresse (`mailto:`) eines Kontos, aus CalDAV-Client | KAPUTT | Kommt nicht an; Termine werden nur über das Profil-Feld "E-Mail" zugeordnet, nicht über die Mail-Adressen |
| 7 | Kalender: Einladung an Außenadresse | FEHLT | In der Oberfläche lässt sich kein Gast ohne Konto eintragen (Enter speichert den Termin ohne Gast); per CalDAV wird keine Mail erzeugt |
| 8 | Mail: Einladung im Posteingang mit Tag, Konflikt, Antwortknöpfen | FEHLT | Eine iMIP-Mail erscheint nur als Download "attachment-1.calendar" |
| 9 | Kalender: VTODO/Aufgaben in der Web-Oberfläche | FEHLT | Es gibt keine Aufgabenansicht; CalDAV nimmt VTODO an und gibt sie zurück |
| 10 | Mail: Senden rückgängig | FEHLT | Nur "Nachricht gesendet" ohne "Rückgängig" (im Kalender gibt es "Rückgängig") |
| 11 | Mail: mehrere Nachrichten auswählen | FEHLT | Keine Kästchen; Cmd/Ctrl/Shift-Klick öffnet nur die Nachricht |
| 12 | Mail: Kontaktkarte neben der Nachricht | FEHLT | Nur Name und Avatar des Absenders |
| 13 | Mail: Mail an ein ganzes Label | FEHLT | Labelname im Feld "An" schlägt nichts vor |
| 14 | Kalender/Mail: Termin mit Videolink | FEHLT | Kein Raum-Knopf im Termin; die URL im Ort ist kein Link |
| 15 | Mail: Autoconfig/Autodiscover, Server-Angaben für Mailprogramme | FEHLT | `/.well-known/autoconfig/…` und `/autodiscover/…` 404; nirgends in der Oberfläche stehen Host, Ports, Benutzername |
| 16 | Kalender: Zeitzone je Termin | FEHLT | "Europe/Berlin" ist nur eine Beschriftung; nur eine "Zweite Zeitzone" in den Einstellungen |
| 17 | Kalender: Termine anderer Mitglieder bearbeiten, ohne Recht | HAKT | Gast öffnet den Bearbeiten-Dialog, Speichern scheitert (403), dazu erscheint gleichzeitig "Termin gespeichert" |
| 18 | Mail: Anhänge: Name mit Umkehrzeichen (U+202E) | HAKT | `rtl‮txt.exe` wird als `rtlexe.txt` gezeigt und so in Dateien gespeichert |
| 19 | Mail: Anhang "In Dateien speichern" bei unzulässigem Namen | HAKT | Fehlermeldung "Die Nachricht konnte nicht verarbeitet werden" (für `../../../etc/passwd`) |
| 20 | Mail: Absendernachricht ohne Status ("deferred") | HAKT | Mail an Fremdadresse bleibt in der Warteschlange (`deferred`), Oberfläche und Admin zeigen nichts davon |
| 21 | Mail: Nachrichten-IDs `@localhost` | HAKT | Gleiche Ursache wie Nr 4; schlecht für den Ruf bei fremden Servern |
| 22 | Mail: Empfängervorschläge | HAKT | Kontakte werden vorgeschlagen, Personen des Servers nicht (der Kalender schlägt sie vor) |
| 23 | Mail: Ordner anlegen mit "/" | HAKT | "Projekte/Alpha" wird zu "Projekte Alpha" (flach), obwohl der Vertrag Verschachtelung nennt |
| 24 | Mail: in Ordner verschieben | HAKT | Nur per Ziehen auf den Ordner; kein Menü "Verschieben nach", kein Rückgängig |
| 25 | Mail: Signatur | HAKT | Nach dem Speichern ist sie im neuen Entwurf leer bis zum Neuladen; "-- " wird doppelt gesetzt, wenn man selbst "-- " schreibt |
| 26 | Mail: Entwurf bleibt nach dem Senden | HAKT | Einmal beobachtet, danach nicht mehr reproduzierbar (leerer Entwurf "Erster Test" blieb stehen) |
| 27 | Mail: eingefügte Bilder | HAKT | Im Editor als Text `![rot.png](inline:1)`; gesendet wird `multipart/mixed` mit `cid:` (kein `multipart/related`) |
| 28 | Mail: Kopfzeile "An" | HAKT | Cc-Empfänger stehen zusätzlich in der An-Zeile ("An bob, carol", dann "Cc: carol") |
| 29 | Mail: "Aus Dateien anhängen" | HAKT | Nur Suchfeld, kein Durchblättern der Ordner |
| 30 | Mail: Admin ohne Adresse | HAKT | "Bitte einen Administrator, dir eine zuzuweisen" steht auch vor dem Administrator selbst |
| 31 | Admin: erste Adresse | HAKT | "Art" steht auf "Alias" voreingestellt; die erste Adresse muss "Hauptadresse" sein; Profil sagt "Keine E-Mail-Adresse" trotz Hauptadresse |
| 32 | Mail: Anzeige von HTML | HAKT | Nichts lief, nichts lud; aber der Text wird nicht bereinigt (nur CSP und Sandbox schützen), anders als `docs/mail.md` sagt |
| 33 | Kalender: Wiederholung | HAKT | Nur Voreinstellungen (täglich … jährlich), keine eigene Regel; Anzeige nur "Wiederholt" |
| 34 | Kalender: Erinnerungen | HAKT | Funktionieren nur bei geöffnetem Kalender (Hinweis und Browser-Mitteilung), nicht serverseitig |
| 35 | Kalender: Farben beim Import und Anlegen | HAKT | Neue und importierte Kalender sind alle blau; `X-APPLE-CALENDAR-COLOR` wird nicht übernommen |
| 36 | Kalender: Gast im Kalender des Gastes | HAKT | Einladung landet direkt im Kalender, kein Hinweis in der Glocke, nur "Nimmst du teil?" im Termin |
| 37 | Kalender: "Personen suchen" | HAKT | Der Knopf öffnet "Zeit finden" (Name passt nicht) |
| 38 | CalDAV: ORGANIZER aus der Oberfläche | HAKT | `ORGANIZER:principal:principals/users/anna` statt `mailto:`; Fremdprogramme können das nicht zuordnen |
| 39 | Mail: "Markieren" | HAKT | Heißt "Markieren", ist der Stern; "Als ungelesen markieren" steckt unter "Mehr" |
| 40 | Admin: Domain, DKIM-Schlüssel, Adressen anlegen | OK | Geht in sechs Klicks ohne Hilfe; DKIM-Schlüssel und Einträge kommen sofort |
| 41 | Mail: zwischen zwei Konten senden und lesen | OK | Kommt sofort an, Umlaute und € richtig, Gesendet-Kopie vorhanden |
| 42 | Mail: Antworten, Allen antworten, Weiterleiten | OK | Richtiger Empfängerkreis, "Aw:"/"Wg:", `In-Reply-To`/`References`, `\Answered`; Weiterleiten nimmt Anhänge mit |
| 43 | Mail: Anhänge senden, laden, in Dateien speichern | OK | Beides geht; Download mit `nosniff`, `sandbox`, HTML/SVG als `octet-stream` |
| 44 | Mail: Entwürfe | OK | Speichern, Wiederöffnen über den Stift, Senden löscht den Entwurf |
| 45 | Mail: Suche | OK | Betreff und Text, Umlaute, 1,5 s; keine Operatoren (`von:`) |
| 46 | Mail: Archiv, Spam, Papierkorb | OK | Verschiebt richtig (auch in IMAP sichtbar); "endgültig löschen" nicht geprüft |
| 47 | Mail: Konversationsansicht | OK | Antworten gruppieren sich mit dem Original |
| 48 | Mail: gelesen/ungelesen, Stern, in beide Richtungen mit IMAP | OK | Web setzt `\Flagged`/`\Seen`/`\Answered`, IMAP-Änderungen erscheinen im Web |
| 49 | IMAP: Anmelden, Listen, Lesen, Anhängen, Suchen, MOVE, Ordner, IDLE | OK | `STARTTLS`/`993`, besondere Ordner (`\Sent` …), IDLE meldet neue Mail in 1,5 s |
| 50 | IMAP/SMTP: falsches Passwort, echtes Konto-Passwort | OK | Beide abgelehnt; nur App-Passwort gilt (gewollt); AUTH vor TLS nicht angeboten |
| 51 | SMTP: Absender fälschen (From, Sender, MAIL FROM) | OK | `553 not owned by you`; eigene Alias-Adresse darf (465 und 587) |
| 52 | SMTP: offenes Relay von Port 25 an Fremddomäne | OK | `554 Relay access denied`, auch bei `%`- und Source-Route-Tricks |
| 53 | SMTP: Absender aus fremdem Netz mit Adresse der eigenen Domain | OK | `550 Rejected by the DMARC policy` (hängt hier am echten DNS von example.org) |
| 54 | Mail: seltsames MIME (60fach verschachtelt, kaputtes Base64, Latin-1, unbekannter Zeichensatz, ohne Body, 2 kB Betreff) | OK | Nichts stürzt ab, Texte werden gezeigt; UTF-16-Kennzeichnung mit ASCII-Inhalt ergibt Zeichensalat (erwartbar) |
| 55 | Mail: HTML mit Skript, Fernbildern, iframe, Formular, `<meta refresh>` | OK | Kein Skript lief (kein Aufruf auf meinem Hörer), Fernbilder erst nach "Bilder anzeigen" |
| 56 | Mail: Datei 30 MB über SMTP | OK | Angenommen (Grenze 50 MB) |
| 57 | Mail: Telefon (390x844) | OK | Kein Überlauf, Leiste unten |
| 58 | Kalender: anlegen durch Klick und Ziehen | OK | 1,5 h aufgezogen, Titel, Speichern, "Termin erstellt" mit Rückgängig |
| 59 | Kalender: verschieben, Größe ändern, Rückgängig/Wiederholen | OK | Alles gespeichert (Neuladen bestätigt); Strg+Z und Knöpfe; nach Neuladen ist der Verlauf leer |
| 60 | Kalender: Serie ändern (dieser / dieser und folgende / alle) | OK | Dialog erscheint, CalDAV zeigt `RECURRENCE-ID`, `UNTIL` und neue Serie |
| 61 | Kalender: alle Ansichten (Tag, 4 Tage, Woche, Arbeitswoche, Monat, Jahr, Terminplan) | OK | Alle rendern; Terminplan mit Zu-/Absagen |
| 62 | Kalender: Einladung an anderes Konto, Antwort, Sicht des Organisators | OK | "1 zugesagt", Antworten wirken; Änderung des Termins setzt Antworten zurück |
| 63 | Kalender: Frei/Belegt und "Zeit finden" | OK | Findet Zeiten aus allen drei Kalendern, meidet belegte |
| 64 | Kalender: Freigabe mit vier Rollen | OK | Frei/Belegt zeigt nur "Beschäftigt"; Ansehen schreibgeschützt (403); Bearbeiten schreibt; Verwalten ändert Freigaben |
| 65 | Kalender: Import Termine (Serie, Ausnahme, EXDATE, Alarme, deutsche Texte, UTC, ganztägig) | OK | Alles korrekt, erneutes Import ohne Doppelte |
| 66 | Kalender: Export Termine | OK | Rückgabe mit Serie, Ausnahme, Alarmen und Umlauten verlustfrei |
| 67 | Kalender: Sommerzeitwechsel, UTC-Termin | OK | 8:00 bleibt 8:00 über den 28.3.2027; 15:00Z = 16:00 |
| 68 | Kalender: CalDAV-Hin-und-zurück | OK | PUT, GET, REPORT liefern die Datei unverändert zurück |
| 69 | Kalender: Geburtstagskalender | OK | Kommt aus den Kontakten ("Dr. Mária Müller-Lüdenscheidt (42)") |
| 70 | Kalender: abonnierter Feed | OK | Lokale Adresse wird verständlich abgelehnt; Erfolgsweg mit öffentlichem https-Link: siehe NICHT GETESTET |
| 71 | Kontakte: anlegen, ändern, Label, Favorit | OK | Formular, Labels aus Kategorien, Stern; CardDAV zeigt Änderungen |
| 72 | Kontakte: Foto | OK | Zuschneiden-Dialog, wird als JPEG in die vCard geschrieben |
| 73 | Kontakte: Suche | OK | Name, E-Mail, Telefon, Å/Ø/ä in rund 1,4 s bei 3.000; Labelnamen werden nicht gesucht |
| 74 | Kontakte: Duplikate zusammenführen | OK | Findet beide Dubletten, Vorschau, Zusammenführen behält Labels und Foto |
| 75 | Kontakte: vCard-Import (Nextcloud-Stil), zweimal | OK | Beim zweiten Lauf "7 übersprungen"; Gruppen werden Labels, Foto, mehrere Nummern, Adresse, Geburtstag, Notiz richtig |
| 76 | Kontakte: geteiltes Adressbuch | OK | Bob sieht es unter "Gemeinsam (Anna Admin)", Schreiben gibt 403 |
| 77 | Kontakte: CardDAV-Hin-und-zurück | OK | PUT, GET, REPORT mit Suche |
| 78 | Kontakte: 3.000 Kontakte | OK | Import 2,2 s, Seiten zu 100, Labels mit Zahlen |
| 79 | Kalender und Kontakte: Telefon (390x844) | OK | Kein Überlauf |
| 80 | Kalender: Ganztägig anlegen in der Oberfläche | NICHT GETESTET | Schalter ist da; nur importierte Ganztagstermine geprüft |
| 81 | Kalender: Absagen und Löschen durch den Organisator beim Gast | NICHT GETESTET | Zeit |
| 82 | Kalender: Suche nach Terminen | NICHT GETESTET | Zeit |
| 83 | Kalender: abonnierter Feed mit https | NICHT GETESTET | Ohne Kontakt nach außen nicht prüfbar |
| 84 | Mail: endgültig aus dem Papierkorb löschen, Ordner umbenennen und löschen | NICHT GETESTET | Zeit |
| 85 | Kontakte: Export als vCard aus der Oberfläche | NICHT GETESTET | Menüpunkt "Adressbuch exportieren" ist da; Datei nicht geöffnet |
| 86 | Mail: Zustellung an und von echten fremden Servern, TLS-Gültigkeit | NICHT GETESTET | Verboten; selbstsigniertes Zertifikat |

## Zähler

OK 40, HAKT 23, KAPUTT 6, FEHLT 10, NICHT GETESTET 7 (86 Zeilen; Zeilen 1 bis 39 sind HAKT/KAPUTT/FEHLT in der Reihenfolge nach Gewicht).

## Befunde im Einzelnen (KAPUTT zuerst, dann HAKT)

### 1 und 2. Aufgaben (VTODO) gehen bei Import und Export verloren (KAPUTT)

Schritte: `(lokal) t3/data/nextcloud-export.ics` enthält vier VEVENT-UIDs und einen VTODO. In der Kalender-Seitenleiste bei "Arbeit" `Optionen für Arbeit` > `.ics-Datei importieren`.
Erwartet: Aufgabe wird übernommen oder die Meldung nennt sie als nicht unterstützt.
Tatsächlich: "4 neue und 0 geänderte Termine importiert, 0 übersprungen." Per CalDAV (`REPORT` mit `VTODO`-Filter) hat "Arbeit" keine Aufgabe. Eine per CalDAV in "Personal" angelegte Aufgabe (`aufgabe.ics`) ist über CalDAV da, fehlt aber im Web-Export (`Als .ics exportieren`: 0 × VTODO, 6 × VEVENT). Jemand, der aus Nextcloud umzieht, verliert damit seine Aufgaben, ohne es zu merken. Bild: [mkk-kal-import-serie](bilder/mkk-kal-import-serie.webp) (der Import selbst, Serie in Ordnung). Ursache nicht gesucht.

### 3. DNS-Prüfung zeigt "Gefunden" ohne den Inhalt zu prüfen (KAPUTT)

Schritte: Admin > E-Mail > Domain `example.org` > DKIM-Schlüssel erzeugen > DNS prüfen.
Erwartet: SPF und DMARC nur dann "Gefunden", wenn sie den gezeigten Wert haben.
Tatsächlich: SPF "Gefunden" und DMARC "Gefunden", obwohl die echte example.org `v=spf1 -all` und `v=DMARC1;p=reject;…` hat, nicht `v=spf1 mx -all` und `p=none`. Ein Administrator hält damit eine fremde, mail-sperrende Zone für richtig eingerichtet. Bild: [mkk-dns-check-gefunden](bilder/mkk-dns-check-gefunden.webp).
Ursache: `crates/mail/src/setup.rs:101` bis `140` (`txt_lookup::<SpfRecord>` usw. fragt nur, ob ein Eintrag dieses Typs existiert; nur MX vergleicht den Host).

### 4. DNS-Seite zeigt `localhost.` als MX-Ziel (KAPUTT)

Schritte: Admin > E-Mail > Domain anklicken.
Tatsächlich: MX-Wert `localhost.`. In der Zielumgebung gilt dasselbe: `deploy/compose.yml` setzt `MAIL_HOSTNAME` nur beim Dienst `mail` (Zeile 67), nicht beim Dienst `acloud`, der die Seite rendert (`server/src/http/handlers/admin_mail.rs:152` nutzt `settings.hostname`, Standard `localhost`, `server/src/config/mail.rs:7`). Wer die Einträge kopiert, leitet seine Post auf sich selbst. Bild: [mkk-dns-mx-localhost](bilder/mkk-dns-mx-localhost.webp). Folge (Nr 21): `Message-ID: <…@localhost>` bei jeder gesendeten Mail, ebenfalls aus dem Web-Dienst.

### 5. Formatierter Text wird als Sternchen gesendet (KAPUTT)

Schritte: Mail > Verfassen, Text tippen, alles markieren, `Fett`.
Erwartet: fetter Text beim Empfänger (Gmail-ähnliche Oberfläche).
Tatsächlich: Das Feld ist ein `<textarea>`; es steht `**Hallo Bob … Zeile**` darin. Beim Empfänger (Web und IMAP) kommen die Sternchen an, im `text/html`-Teil ebenfalls `**`. Kursiv, Link, Liste und Zitat sind dieselbe Art (Markdown-Zeichen). Bilder: [mkk-mail-fett-sternchen](bilder/mkk-mail-fett-sternchen.webp), [mkk-mail-empfaenger-sternchen](bilder/mkk-mail-empfaenger-sternchen.webp). Weiterleiten reicht die Sternchen weiter.

### 6. Einladung per Mail-Adresse erreicht lokale Konten nicht (KAPUTT)

Schritte: Per CalDAV als anna einen Termin mit `ORGANIZER:mailto:anna@example.org` und `ATTENDEE:mailto:bob@example.org` ablegen; ebenso als bob mit `ATTENDEE:mailto:anna@example.org`.
Erwartet: Bob (Adresse `bob@example.org`) bekommt die Einladung.
Tatsächlich: Weder in Bobs Kalender noch im `inbox`. `crates/core/src/calendar/schedule/address.rs:49` ordnet nur `users.email` zu (das Profil-Feld), nicht die Tabelle der Mail-Adressen. Anna (im `/setup` angelegt) hat "Keine E-Mail-Adresse" und wird als Organisator nicht erkannt; die Einladungen aus der Oberfläche funktionieren, weil sie `principal:`-Adressen verwenden. Gleichzeitig zeigt Annas Konto "Keine E-Mail-Adresse" und "Hauptadresse anna@example.org". Bild: [mkk-konto-keine-email](bilder/mkk-konto-keine-email.webp). Für Thunderbird, Outlook oder iPhone gilt dasselbe: jede Einladung dort scheitert.

### 7. Einladung an Außenadressen (FEHLT)

Oberfläche: Im Feld "Gäste hinzufügen" erscheint für `gast@extern.invalid` kein Vorschlag; Enter speichert den ganzen Termin ohne Gast, Tab, Komma, Semikolon, Leerzeichen und Verlassen tun nichts. CalDAV: Ein Termin mit externem `ATTENDEE` erzeugt keine Mail (`mail_queue` blieb bei einem Eintrag). Das ist in `docs/mail.md` als "invitations by mail (iMIP)" offen verzeichnet. Bild: [mkk-kal-gast-extern](bilder/mkk-kal-gast-extern.webp).

### 8. iMIP-Mail ohne Antwortknöpfe (FEHLT)

Eine Mail mit `text/calendar; method=REQUEST` (an anna über Port 25) erscheint als Text plus "attachment-1.calendar". Kein Tag, kein Konflikt, keine Knöpfe "Ja/Vielleicht/Nein", kein Eintrag im Kalender. Bild: [mkk-mail-einladung-ohne-knoepfe](bilder/mkk-mail-einladung-ohne-knoepfe.webp).

### 10, 11, 12, 13, 14. Fehlende Mail- und Verbindungsfunktionen

- Senden rückgängig: nach `Senden` Hinweis "Nachricht gesendet" ohne Knopf. Bild: [mkk-mail-senden-ohne-rueckgaengig](bilder/mkk-mail-senden-ohne-rueckgaengig.webp).
- Mehrfachauswahl: keine Kästchen; Cmd-Klick öffnet die Nachricht. Bild: [mkk-mail-mehrfachauswahl](bilder/mkk-mail-mehrfachauswahl.webp).
- Kontaktkarte, Label-Empfänger, Videolink: nichts davon in Oberfläche oder Vorschlägen; die Erwartung steht in `docs/mail.md`.

### 15. Anschluss von Mailprogrammen (FEHLT)

`/.well-known/autoconfig/mail/config-v1.1.xml`, `/mail/config-v1.1.xml`, `/autodiscover/autodiscover.xml` und `/.well-known/mta-sts.txt` geben 404. In "Verbundene Apps" gibt es keine Angabe zu Server, Ports, Benutzername; die Mail-Einstellungen enthalten nur die Signatur. Wer Thunderbird einrichten will, muss die Ports aus der Verwaltungsdokumentation kennen. Bild: [mkk-mail-einstellungen](bilder/mkk-mail-einstellungen.webp). IMAP/SMTP selbst arbeiten korrekt (Nr 49 bis 52).

### 17. Termin eines anderen bearbeiten (HAKT)

Schritte: Bob öffnet Annas Termin "Teammeeting" und klickt das Stift-Symbol. Ort ändern, Speichern, "Alle Termine".
Erwartet: Bearbeiten nicht angeboten.
Tatsächlich: Dialog öffnet sich (die Gästeliste zeigt nur Bob, nicht Anna); nach dem Speichern `403 PUT …/events/…`, Hinweis "Speichern nicht möglich. Die Änderung wurde zurückgenommen." und zugleich das Toast "Termin gespeichert / Rückgängig". Das Recht wird zwar durchgesetzt, die Oberfläche widerspricht sich. Bild: [mkk-kal-gast-bearbeiten-abgelehnt](bilder/mkk-kal-gast-bearbeiten-abgelehnt.webp).

### 18, 19. Anhangnamen (HAKT)

Schritte: Mail mit `filename="rtl<U+202E>txt.exe"` und `filename="../../../etc/passwd"` über Port 25 an bob; Mail öffnen, jeweils "In Dateien speichern".
Tatsächlich: Anzeige `rtlexe.txt` (so gelangt der Name auch in "Mail attachments" in Dateien, mit unsichtbarem Umkehrzeichen); der Pfadname wird abgelehnt (gut), die Meldung dazu ist allgemein: "Die Nachricht konnte nicht verarbeitet werden, versuche es erneut". Download-Header sind in Ordnung (`filename="rtl_txt.exe"`). Bilder: [mkk-mail-rtl-anhang](bilder/mkk-mail-rtl-anhang.webp), [mkk-mail-speichern-fehler](bilder/mkk-mail-speichern-fehler.webp).

### 20, 21. Ausgehende Warteschlange (HAKT)

`jemand@foreign.invalid`: Web meldet "Nachricht gesendet"; Tabelle `mail_queue_recipients` zeigt `deferred`, `no usable address for the mail exchangers`. Weder der Absender noch der Administrator sieht die Warteschlange oder einen Fehler (eine Rückläufermail wäre erst nach den Wiederholungen zu erwarten; sie ist nicht abgewartet worden). Eine Seite "Warteschlange" fehlt.

### 22 bis 31. Kleinere Mail-Befunde (HAKT)

- 22: Tippe "Bo" im Mail-Feld An: keine Vorschläge (`GET /mail/suggestions?q=bo` gibt `[]`), im Kalender kommt "Bob Bauer". Kontakte (Erika, Mária) werden vorgeschlagen.
- 23: `Neuer Ordner` mit "Projekte/Alpha" ergibt "Projekte Alpha" (auch in IMAP). Bild: [mkk-mail-ordner-verschieben](bilder/mkk-mail-ordner-verschieben.webp).
- 24: Verschieben geht nur durch Ziehen; Toast "Nach Projekte Alpha verschoben" ohne Rückgängig.
- 25: Mail-Einstellungen > Signatur speichern; sofort "Verfassen": leer; nach Neuladen vorhanden. Mit eigenem "-- " erscheint "-- \n-- ".
- 26: Nach dem ersten Senden blieb ein Entwurf ohne Text, nur mit Betreff, in "Entwürfe" (UID 1). Mit anderen Läufen (schnell, langsam, mit Anhang) nicht wiederholbar. Bild: [mkk-mail-entwurf-uebrig](bilder/mkk-mail-entwurf-uebrig.webp).
- 27: Eingefügtes Bild wird im Text als `![rot.png](inline:1)` gezeigt. Der Empfänger sieht das Bild, die Bilddatei hängt als `image/png` mit `Content-ID: <inline1>` direkt in `multipart/mixed`.
- 28: Nachrichtenkopf: "An bob@example.org, carol@example.org" und "Cc: carol@example.org".
- 29: "Aus Dateien anhängen" ist ein Suchfeld ohne Ordneransicht; mit Suche nach "bericht" hat es funktioniert.
- 30/31: siehe Tabelle. Beim Hinzufügen einer Adresse ist die Dropdown-Liste "Person" schmäler als das Feld.
- 32: Die Antwort des Servers (`/mail/messages/…/body`) liefert den Original-HTML einschließlich `<script>`, `<meta refresh>`, `<base>`, `<link>`, `<iframe>`, `<form>`; geschützt wird nur durch `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; …; sandbox allow-same-origin allow-popups …` und das Iframe-Attribut. Mein lokaler Hörer auf 25999 bekam keine einzige Anfrage (kein Skript, kein CSS, kein `base`-Bild, kein iframe), Fernbilder erst nach `Bilder anzeigen` (`?images=1`). Bild: [mkk-mail-html-skript](bilder/mkk-mail-html-skript.webp).

### 33 bis 39. Kalender, Kleinigkeiten (HAKT)

- 33: Wiederholung bietet "Einmalig, Täglich, Jeden Werktag, Wöchentlich, Alle 2 Wochen, Monatlich, Jährlich".
- 34: Erinnerung hat nur dann gefeuert, wenn die Kalenderseite offen war ("Erinnerungstest zwei beginnt um 11:20." als Hinweis und Browser-Mitteilung), `server/resources/js/features/calendar/views/useReminders.ts`. Eine Erinnerung, die schon beim Anlegen in der Vergangenheit lag, kam nicht.
- 35: Zwei neue Kalender sind beide blau, obwohl die Farbfelder im Dialog da sind.
- 36: Bobs Glocke zeigt nur Mails; der Termin steht schon im Kalender.
- 37: Bild: [mkk-kal-zeit-finden](bilder/mkk-kal-zeit-finden.webp). 38 und 39 siehe Tabelle.
- 16: Bild: [mkk-kal-zeitzone-fest](bilder/mkk-kal-zeitzone-fest.webp).

## Wie weit kommt ein Administrator allein?

Domain anlegen, DKIM erzeugen, Adresse einer Person zuweisen: jeweils ein Dialog, alles verständlich (Nr 40). Unklar bleibt: 1. Das Feld "E-Mail-Adresse" beim Anlegen eines Benutzers legt keine Mail-Adresse an (das Profil-Feld und die Mail-Adresse sind zwei Dinge, Nr 6 und 31). 2. Nach dem Anlegen der Domain fehlt eine Reihenfolge ("zuerst DKIM, dann Einträge setzen, dann prüfen"); die Seite öffnet erst auf Klick auf die Zeile. 3. MX `localhost.` und die Prüfung (Nr 3 und 4). 4. Wo ein Mensch Server und Ports für sein Mailprogramm findet (Nr 15). 5. Kein Hinweis, dass für Mailprogramme ein App-Passwort nötig ist; `/account/apps` erklärt nur "Sync-Clients". 6. Das gewöhnliche Passwort wird von IMAP und SMTP abgelehnt ("authentication failed"), ohne Hinweis auf App-Passwörter. 7. "App-Passwort erstellen" verlangte bei Anna (Sitzung vom Einrichten, rund 30 Minuten alt) eine erneute Bestätigung mit dem Passwort; der Dialog ist verständlich, der erste Versuch gab aber nur einen Fehlerstatus 422 in der Konsole.

## Zusätzliche Beobachtungen

- Konsole: `Applying inline style violates … style-src` auf jeder Admin- und Dialogseite (CSP-Warnung der Oberfläche, `style-src` kennt kein `unsafe-inline` für Attribute; die `style-src-attr` greift offenbar nicht für alle).
- `display-name`-Trick (`"anna@example.org" <bob@example.org>`) wird von Bob über Submission akzeptiert; der echte Absender ist Bob. Üblich, aber erwähnenswert.
- Eine Admin-Aktion "Adresse löschen" (Papierkorb-Symbol) wurde nicht ausgelöst; ob eine Rückfrage kommt, ist offen.
- Bilder liegen in `bilder/mkk-*.png`.
