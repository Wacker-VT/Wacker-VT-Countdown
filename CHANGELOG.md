Änderungsprotokoll – WVT Countdown

Versionierung: Hauptzahl.Nebenzahl.Korrektur
  Hauptversion (X.0.0)  – große, grundlegende Änderungen
  Nebenversion (1.X.0)  – neue Funktionen
  Korrektur   (1.1.X)   – kleine Fehlerbehebungen und Feinheiten

## Vorgemerkt (noch nicht umgesetzt)

- Steueransicht: Kacheln sollen automatisch in die rechte Spalte rutschen, wenn links sonst eine Scrollbar erscheinen würde. Nur umsetzen, wenn es sauber passt (sonst weglassen).

## 1.13.0

Neu
- Veröffentlichung als Open Source vorbereitet: MIT-Lizenz (`LICENSE`), Haftungs- und Markenhinweis (`legal/HINWEISE.md`), Datenschutzhinweis (`legal/DATENSCHUTZ.md`) und Drittanbieter-Lizenzen (`legal/DRITTANBIETER.md`, wird bei jedem Bau automatisch aus den installierten Paketen erzeugt).
- Einstellungen › Allgemein › „Lizenz & Datenschutz“: Lizenz & Haftung, Datenschutz und Drittanbieter-Lizenzen direkt im Programm (auch in der Web-Steuerung).
- Automatischer Bau per GitHub Actions: Versions-Tag hochladen, exe und Prüfsumme landen im Release.
- Projektdateien für GitHub: `SECURITY.md` (Sicherheitslücken per E-Mail melden), Vorlagen für Fehlermeldungen und Wünsche, Download- und Support-Hinweise im Readme.

Geändert
- Antwort auf `VERSION` lautet jetzt `VERSION WVT-COUNTDOWN <version> PROTOCOL 3`.
- UDP-Broadcast beginnt jetzt mit `WVCT:` (Aufbau sonst unverändert, 20 Zeichen).
- Beschreibungen ohne Bezug auf andere Produkte.
- Neues Programm-Icon: Uhr größer oben links, Puls mit Pfeil unten rechts, weniger Rand (einheitliches Layout aller WVT-Tools).

## 1.12.0

Neu
- Kleine Überraschung in der Steuerung: Die Versionsnummer unten fünfmal schnell anklicken – dann startet die „Zeitjagd“, ein kleines Retro-Jump-'n'-Run: Ein Roadie rennt über die Bühne, die Zeit läuft auf der LED-Wand ab, Stoppuhren bringen Sekunden zurück, Rückkopplungs-Boxen kann man wegspringen. Tastatur (← → Leertaste) oder Touch-Tasten auf dem Handy. Nur in der Steuer-Oberfläche, nie im Ausgabebild.

Geändert
- Statusformat 3: `SHOWN` meldet jetzt auch bei analoger Uhr die Uhrzeit des Tool-Rechners (im eingestellten Uhrformat), wie bei der digitalen Uhr. So zeigen die Companion-Tasten die Uhrzeit des Tools, auch wenn Companion auf einem anderen Rechner läuft. Schwarz und Testbild bleiben leer.
- Fußzeile zeigt nur noch „Made by Stefan Wacker · Versionsnummer“, ohne Link. Das Änderungsprotokoll liegt jetzt unter Einstellungen > Allgemein > Version.

## 1.11.2

Neu
- Das Ausgabefenster erscheint nicht mehr in der Taskleiste und wird vom Windows-Peek ausgenommen: Beim Hovern über die Miniatur des Steuerfensters bleibt die Ausgabe sichtbar (Windows blendet sonst alle anderen Fenster aus). Dafür kommt die kleine Bibliothek `koffi` dazu (wird mit `npm install` geladen). Ohne sie oder bei einem Fehler bleibt alles wie bisher, nur ohne den Peek-Ausschluss.

## 1.11.1

Neu
- Ladefenster beim Programmstart (wie im Jingle Player): Die portable EXE zeigt sofort ein Startbild mit „Version x.y.z wird gestartet“, danach ein Ladefenster mit den echten Startschritten, das sich schließt, sobald die Steuerung da ist. Auch bei einem Startfehler schließt es sich und die Fehlermeldung erscheint als Dialog.
- Statusformat 3 meldet als neues letztes Feld `SHOWN` den Haupttext, den die Ausgabe gerade zeigt: Timer-Text im eingestellten Zeitformat, bei digitaler Uhr die Uhrzeit im eingestellten Uhrformat, bei analoger Uhr, Schwarz und Testbild leer. Prozent-Kodierung wie `MSGTEXT`. Das Companion-Modul kann damit auf den Tasten genau das zeigen, was auf dem Bildschirm steht. Die Formate 1 und 2 bleiben unverändert.

## 1.11.0

Neu
- Logo als Vektorgrafik mit transparentem Hintergrund (`assets/logo.svg`), dazu eine helle Variante für dunkle Flächen (`assets/logo-dark.svg`). Die Steuer-Oberfläche wählt sie passend zu Hell/Dunkel; die weiße Fläche hinter dem Logo im Dunkelmodus entfällt. Im Ausgabebild wählt das Programm die Logo-Variante nach der Hintergrundhelligkeit (auf einer weißen Platte immer die normale).
- Neues Programm-Icon (Uhr mit orangem Puls und Pfeil) im Stil der anderen Wacker-VT-Tools.
- Akzentfarbe ist jetzt exakt das Logo-Orange `#e78f0a` (Hover `#c77b09`), auch für den Status „pausiert“.
- Auffällige Nachricht: Textfarbe und die beiden Hintergrundfarben (der Hintergrund blinkt zwischen ihnen) sind unter Farben einstellbar. Standard bleibt weiß auf rot.
- Eingeblendete Uhrzeit: Die Position lässt sich wie beim Logo frei in Prozent von Breite und Höhe angeben (Mittelpunkt), zusätzlich zu den Presets.
- Kachel „Steuerung“: Neue Reihenfolge der Zeit-Bereiche: Zeit anpassen, Presets, Zeit einstellen, ganz unten Zielzeit.
- Vollbild-Ausgabe flackert nicht mehr (versuchsweise), wenn das minimierte Steuerfenster über die Taskleiste wieder geöffnet wird: Die Ausgabe bleibt jetzt im Vordergrund-Modus und wird notfalls ohne Fokuswechsel sofort wieder angezeigt.
- Beim Start öffnet sich die Ausgabe automatisch im Vollbild, wenn mindestens 2 Monitore angeschlossen sind (auch wenn sie beim letzten Beenden ausgeblendet oder als Fenster war). Abschaltbar unter Ausgabe & Fernsteuerung: „Beim Start automatisch im Vollbild öffnen“. Bei nur einem Monitor bleibt die Ausgabe wie bisher ausgeblendet.

Intern
- Neue Datei `app/wvt-theme.css` als zentrale Quelle für Firmenfarben, Schrift (Segoe UI) und Radien; die Steuer-Oberfläche bezieht ihre Farben daraus. Die Schrift der Oberfläche ist jetzt Segoe UI statt Montserrat (laut Firmen-CI).

## 1.10.0

Neu
- Statusformat 3 meldet zusätzlich den aktuell angezeigten Nachrichtentext als letztes Feld `MSGTEXT` (Prozent-Kodierung UTF-8, leer ohne Nachricht, ungekürzt, auch für Nachrichten aus Oberfläche, Web und OSC). Die Formate 1 und 2 bleiben unverändert.

Geändert
- Anzeige-Seite (/display): Wird das Wachhalte-Video angehalten (z. B. durch einen Benachrichtigungston auf Android), startet es sofort neu und wird zusätzlich alle 5 Sekunden geprüft.
- Die IP-Adressen in den Einstellungen (Ausgabe & Fernsteuerung, Weboberfläche) werden alle 5 Sekunden neu gelesen und aktualisieren sich von selbst, z. B. nach einem WLAN-Wechsel. Ein Neustart ist nicht mehr nötig.

## 1.9.0

Neu
- Schnittstelle für das Companion-Modul: Statusformat `UPDATEMODE 3` (zusätzlich dringende Nachricht, Uhrstil, Betriebsart, Zeit abgelaufen, Timewarp, Uhr-Einblendung, geladene Dauer und Zielzeit).
- TCP-Befehl `OVERLAY ON|OFF|TOGGLE` schaltet die Uhr-Einblendung.
- TCP-Befehl `PRESET <n>` lädt Preset n wie ein Klick darauf (mit Preset-Autostart, falls eingeschaltet).
- Die Formate 1 und 2 und die Antworten OK/ERROR/INVALID sind unverändert.

## 1.8.5

Geändert
- Einstellungen neu sortiert: Die Schrift gehört jetzt zu „Anzeige“ (sie gilt nur für das Ausgabebild), die Schrittweiten der ±-Tasten und der Preset-Autostart stehen unter „Presets & Tasten“.
- „Anzeige“ ist gegliedert in Zeit & Uhr, Nachricht, Schrift, Logo und Testbild.
- „Darstellung“ heißt jetzt „Allgemein“ (Sprache, Farbschema, Anordnen, Konfiguration, Gesamt-Reset); „Ausgabe & Netzwerk“ heißt „Ausgabe & Fernsteuerung“.

## 1.8.4

Geändert
- Der ausgeklappte Einstellungsbereich ist breiter (ca. 45 % der Fensterbreite, höchstens 900 px), dadurch passen mehr Felder in eine Zeile und es gibt weniger Zeilenumbrüche. Auf kleinen Fenstern, Tablets und Handys bleibt alles wie bisher.

## 1.8.3

Geändert
- Schriftwahl gilt nur noch für das Ausgabebild (Zeit, Uhr, Nachrichten, auch auf Browser-Displays). Die Steuerung bleibt unverändert.
- Neue Schriftenliste: scrollbar, mit Suche (einfach im Feld tippen) und Vorschau, jeder Eintrag ist in seiner eigenen Schrift gesetzt. Ein Klick übernimmt die Schrift.

## 1.8.2

Neu
- Farbregeln und Aktionen bei Restzeit lassen sich alternativ in % der eingestellten Dauer angeben (Auswahl "Min:Sek" / "% der Dauer" pro Zeile). So wird ein 60-Minuten-Timer früher orange als ein 5-Minuten-Timer. Die ±-Tasten verschieben die Bezugsgröße mit, Prozentregeln gelten nur im Countdown.
- Schrift wählbar (Einstellungen > Darstellung): Standard ist Segoe UI, wählbar sind alle installierten Schriften (Liste laden oder Namen eintippen), "Standard"-Knopf setzt zurück. Gilt für Steuerung und Ausgabebild.
- Gesamt-Reset (Einstellungen > Darstellung): setzt alle Einstellungen, Logo, Sounds und Web-Freigabe auf Standard, nach Sicherheitsabfrage und mit Angebot einer Sicherung. Das Ausgabe-Display bleibt erhalten.
- Display im Browser (Handy/Tablet): der Bildschirm bleibt an wie bei einem Video, auch über http. Dafür läuft unsichtbar ein winziges Endlos-Video (startet nach der ersten Berührung); wo möglich zusätzlich die Wake-Lock-Funktion des Browsers.

Geändert
- Timewarp-Schieberegler über die volle Breite des Blocks

## 1.8.1

Behoben
- Testbild: die eingeblendete Uhrzeit lag hinter dem Testbild und war nicht zu sehen, jetzt liegt sie darüber (mit Schatten, damit sie auf den Farbbalken lesbar bleibt)
- Fernsteuerung (TCP/Companion): Der Befehl JOG wirkt jetzt auch bei gestopptem Timer (ändert die geladene Dauer), nicht nur bei laufendem oder pausiertem Timer

## 1.8.0

Neu
- Konfiguration speichern und laden (Einstellungen > Darstellung, nur im Programm): alle Einstellungen samt eigenem Logo und eigenen Sounds in einer Datei mit der Endung .wvtcd. Die Datei ist ein ZIP und lässt sich z. B. mit 7-Zip öffnen, um an Sounds und Logo zu kommen. Das Ausgabe-Display wird nicht mitgespeichert, die Web-PIN nur auf Wunsch.
- OSC-Steuerung (Einstellungen > Ausgabe & Netzwerk): Befehle per UDP von QLab, grandMA, Companion u. a. (/start, /pause, /reset, /set, /jog, /preset, /display, /message, /clearmessage, /timewarp, /target, /mode, /overlay). Port einstellbar, alle Befehle stehen in der Hilfe direkt in den Einstellungen.
- Blöcke der Steuerung lassen sich umsortieren und in die andere Spalte schieben (Einstellungen > Darstellung > Anordnen). Im Browser wird die Anordnung pro Gerät gespeichert.

Geändert
- Die Zielzeit steckt jetzt im Block "Steuerung" bei der Zeiteinstellung, es gibt keinen eigenen Block mehr
- Der Einstellungen-Knopf ist im Ruhezustand dunkelblau und nur bei geöffneten Einstellungen orange, mit besser lesbarer Schrift
- Testbild: die Uhrzeit-Einblendung funktioniert jetzt auch im Testbild
- Testbild: zeigt die echte Auflösung des Displays (bei Windows-Skalierung inkl. Hinweis, z. B. "1920 × 1080 (Skalierung 150 %)")

## 1.7.0

Neu
- Kopfleiste der Steuerung (Browser): zeigt die aktuelle Zeit (und auf größeren Bildschirmen den Status) klein an und bleibt beim Scrollen oben stehen
- Kopfleiste auf dem Handy schmaler: Link zur Anzeige als kleines Symbol, "Einstellungen" auf schmalen Bildschirmen nur als Zahnrad
- Sprachwahl in die Einstellungen verschoben (Tab "Darstellung", im Browser auch ohne Einstellungs-Recht erreichbar)
- Tab-Titel im Browser: Steuerung "Wacker-VT Timer", Anzeige "Redezeit" bzw. "Speaker Time" (je nach Sprache)

Geändert
- Zeit anpassen: nur noch −10 min, −1 min, +1 min, +10 min (4 Tasten, am Handy besser zu treffen). Die Schrittweiten bleiben in den Einstellungen änderbar.
- Zeit-Tasten und Presets sind jetzt gleich groß (4 pro Zeile)

Behoben
- Die Anzeige-Seite im Browser passt auf dem Handy jetzt komplett auf den Bildschirm (Hoch- und Querformat), ohne herauszoomen zu müssen

## 1.6.0

Neu
- QR-Code-Button neben "Kopieren" bei den Web-Links (Tab "Weboberfläche"): zeigt den Link als QR-Code zum Scannen mit dem Handy. Der Code wird im Programm erzeugt, es ist kein Internet nötig. Eine PIN steckt nicht im Code.
- Auffällige Nachrichten werden jetzt auch in den Uhr-Modi (analog und digital) angezeigt, mit der Uhrzeit darunter

Geändert
- Der Hell/Dunkel-Umschalter ist aus der Kopfzeile in die Einstellungen gewandert (Tab "Darstellung"). Im Browser ist dieser Tab auch ohne Einstellungs-Freigabe nutzbar.
- Electron auf Version 44 und electron-builder auf Version 26 aktualisiert (Sicherheitsupdates)

## 1.5.0

Neu
- Anzeige der verbundenen Browser, getrennt nach Steuerung (/control) und Anzeige (/display): in der Kopfzeile und im Tab "Weboberfläche"
- Überzeit in der Steuerung: Ist "Nach Ablauf hochzählen" aus, bleibt die Ausgabe bei 00:00, die Steuerung zeigt die Überzeit (z. B. -00:12) weiter an

Geändert
- Dezenter Text: Die Uhrzeit bleibt an ihrer Stelle, der Text erscheint darunter oder darüber (bei Platzmangel automatisch kleiner)
- Dringende Nachricht skaliert jetzt wie der Rest der Anzeige, bei allen Fenstergrößen und Auflösungen gleich

## 1.4.0

Neu
- Dunkelmodus für die Steuerung (Auswahl im Kopfbereich: Automatisch, Hell, Dunkel). "Automatisch" folgt der Windows- bzw. Geräte-Einstellung. Im Browser (/control) gilt die Wahl pro Gerät. Das Ausgabebild bleibt unverändert.

## 1.3.1

Geändert
- Nachricht an den Redner: Die Buttons "Auffällig anzeigen" und "!" sind nicht mehr dauerhaft dunkel. Dunkel wird nur der Button, der gerade aktiv ist (laufende Nachricht, dezent oder auffällig).

## 1.3.0

Neu
- Logo-Größe pro Anzeigemodus einzeln einstellbar (Countdown, Uhr, Schwarz, Testbild); bisheriger globaler Wert wird übernommen

## 1.2.1

Geändert
- Aktionen bei Restzeit (TCP/UDP): Platzhalter "IP-Adresse", "Port" und "Befehl"; der Befehl steht in einer eigenen Zeile (mit CRLF-Option)
- Test-Button in der Aktionszeile kompakter (▶), damit mehr in eine Zeile passt

## 1.2.0

Neu
- Logo-Position je Anzeigemodus einzeln einstellbar (Countdown, Uhr, Schwarz, Testbild)
- Positionen zusätzlich frei in Prozent von Breite/Höhe einstellbar (neben den Presets), für Logo und Testbild-Text
- Testbild: frei positionierbares Textfeld (Größe, Farbe)
- Testbild: Umrandung am Bildrand zur Overscan-Kontrolle, optional Sicherheitsrahmen bei 5 % und 10 %
- Timewarp: Buttons −1 % und +1 %
- Browser-Steuerung (/control): Link zur Anzeige (/display), wenn diese aktiviert ist

Geändert
- Button "Stopp" heißt jetzt "Reset" (er setzt die Zeit zurück)
- Aktionen bei Restzeit: Sound-Auswahl bleibt in derselben Zeile, solange Platz ist
- Alte Logo-Einstellungen aus 1.1.x werden automatisch übernommen

## 1.1.0

Neu
- Weboberfläche (Standard: aus, Port 61080, einstellbar, optional mit PIN):
  /display  – große Zeitanzeige im Browser (nur Ansicht), mit Vollbild-Button
  /control  – Steuerung im Browser, für Handy und Tablet optimiert
- Pro Funktion einstellbar, was im Browser steuerbar ist (Start/Pause/Stopp,
  Zeit, Timewarp/Zielzeit, Nachrichten, Anzeigemodus, Countdown/Stoppuhr)
- Optional: alle Einstellungen im Browser änderbar (nur mit PIN, getrennt schaltbar).
  Monitor, Webserver-Port, PIN sowie eigene Sound- und Logodateien bleiben nur am Rechner einstellbar.
- Optionales Logo im Ausgabefenster – getrennt für Monitor und Browser (/display):
  Position, Größe, Deckkraft, helle Unterlage, Anzeigemodi, Ausblenden bei dringender
  Nachricht, eigene Logodatei
- Warnhinweis beim Einblenden des Ausgabefensters mit nur einem Monitor
  (erklärt den Weg zurück; Wahl: Testfenster oder Vollbild)
- Änderungsprotokoll und Versionsnummer in der Fußzeile der Steuerung

Geändert
- Esc blendet das Ausgabefenster nur aus, wenn es im Vordergrund ist und genau ein Monitor angeschlossen ist
- Ist beim Programmstart nur ein Monitor vorhanden, startet das Ausgabefenster nicht im Vollbild, sondern bleibt verborgen (mit Hinweis)
- Hinweis, wenn ein zweiter Monitor getrennt wird

## 1.0.0

- Countdown und Stoppuhr, Zeit anpassen (auch im Lauf), Presets, Zielzeit, Timewarp
- Ausgabefenster auf zweitem Monitor oder im Vollbild, sauber und ohne Logo
- Farbregeln nach Restzeit, Blinken, Überzeit
- Nachrichten an den Redner (dezent/auffällig), Schnellnachrichten
- Uhr digital/analog, Uhrzeit-Einblendung neben laufendem Timer
- Aktionen bei Restzeit: Sound, TCP, UDP; Sounds stoppbar; eigene Sounddateien
- Fernsteuerung per TCP 61002 und UDP 61003
- Oberfläche Deutsch/Englisch, Einstellungen im ausklappbaren Bereich
