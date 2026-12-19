# WVT Countdown – Redezeit-Anzeige

**Download:** https://github.com/Wacker-VT/Wacker-VT-Countdown/releases (Windows 10/11, portable exe, keine Installation). Kostenlos und quelloffen (MIT-Lizenz), ohne Gewähr.

> Windows zeigt beim ersten Start ggf. „Der Computer wurde durch Windows geschützt“ (die exe ist nicht signiert). Über „Weitere Informationen“ → „Trotzdem ausführen“ starten. Die SHA-256-Prüfsumme jeder exe steht beim Release in `SHA256SUMS.txt`.

Countdown-Tool für Veranstaltungen: Steuerfenster (mit Logo) auf dem Bedienrechner, **logofreies Ausgabefenster** auf dem zweiten Monitor (bei nur einem Monitor: Vollbild auf dem aktiven).

## Exe bauen (Windows 10/11)
1. Node.js (LTS) installieren: https://nodejs.org
2. Diesen Ordner entpacken, `build.bat` doppelklicken.
3. Ergebnis: `dist\WVT-Countdown-1.0.0-portable.exe` (eine Datei, keine Installation).

Zum Ausprobieren ohne Build: `start.bat`.

**Automatisch per GitHub:** Wird ein Versions-Tag hochgeladen (z. B. `v1.13.0`), baut GitHub Actions die exe auf Windows und hängt sie samt SHA-256-Prüfsumme an ein Release (`.github/workflows/release.yml`).

## Lizenz, Haftung, Datenschutz
- Kostenlos und quelloffen unter der **MIT-Lizenz** (`LICENSE`). Name „Wacker Veranstaltungstechnik“/„WVT“, Logo und Icon sind davon ausgenommen.
- Ohne Gewähr, Haftung nur für Vorsatz und grobe Fahrlässigkeit: `legal/HINWEISE.md`.
- Datenschutz: Das Programm sammelt keine Daten und sendet nichts ins Internet: `legal/DATENSCHUTZ.md`.
- Fremde Bestandteile: `legal/DRITTANBIETER.md` (wird beim Bau mit `make-licenses.js` aus den installierten Paketen erzeugt).
- Alles auch im Programm unter Einstellungen › Allgemein › Lizenz & Datenschutz.

## Fehler melden, Wünsche, Mitmachen
- Fehler und Wünsche gern als [Issue](https://github.com/Wacker-VT/Wacker-VT-Countdown/issues) oder per E-Mail an stefan@wacker-vt.de. Es handelt sich um ein Freizeitprojekt: **kein Anspruch auf Support, Antwortzeiten oder Updates.**
- Sicherheitslücken bitte nicht öffentlich melden, sondern per E-Mail (siehe `SECURITY.md`).
- Änderungsvorschläge (Pull Requests) sind willkommen. Mit einem Pull Request stimmst du zu, dass dein Beitrag unter der MIT-Lizenz veröffentlicht wird.

Beim ersten Start fragt die Windows-Firewall nach Netzwerkzugriff – für die Fernsteuerung "Zulassen" (privates Netz).

## Bedienung
- **Einstellungen** öffnen über den Button oben rechts (Panel von rechts, schließt mit ✕).
- **Sounds stoppen:** Button "■ Sound stoppen" (erscheint, solange ein Sound läuft) oder **Esc**.
- **Aktionen bei Restzeit** (Einstellungen → Aktionen & Sounds): Sound, TCP-Befehl oder UDP-Paket an ein beliebiges Gerät, ausgelöst bei einer Restzeit (0 = Ende, negativ = Überzeit). Steuerzeichen im Inhalt: `\r \n \t \xNN`; TCP hängt optional CRLF an.
- **Uhrzeit einblenden:** Button unter der Vorschau; Position in Einstellungen → Anzeige.
- **Leertaste**: Start/Pause. **Strg+Alt+O**: Ausgabefenster ein/aus (Notfall bei einem Monitor).
- Einstellungen (Farben, Presets, Sounds, Monitor …) werden sofort gespeichert (`%APPDATA%\wvt-countdown\settings.json`).
- Bei einem Monitor liegt das Steuerfenster im Vordergrund, sobald du es anklickst; das Ausgabefenster bleibt dahinter im Vollbild.

## Netzwerk
**TCP Port 61002**, ASCII, Zeilenende \r, \n oder \r\n. Antworten `OK` / `ERROR` (nicht lesbar) / `INVALID` (falscher Zustand).

| Befehl | Wirkung |
|---|---|
| `GO` / `PAUSE` / `TOGGLEPAUSE` | Start bzw. Weiter / Pause / Umschalten |
| `RESET` / `RESET <zeit>` | Stopp und letzte bzw. neue Dauer laden (`25` = Minuten, `hh:mm:ss`) |
| `REMAINING` / `STATE` / `VERSION` | Sekunden / PLAYING·PAUSED·STOPPED / `VERSION WVT-COUNTDOWN <version> PROTOCOL 3` |
| `JOG <min>` | Zeit ± Minuten (läuft oder pausiert) |
| `DISPLAY TIMER\|CLOCK\|BLACK\|TEST` | Anzeigemodus |
| `MESSAGE "text"` / `MESSAGE CLEAR` | Nachricht (max. 90 Zeichen) |
| `UPDATES ON\|OFF`, `UPDATEMODE 1\|2` | Statusmeldungen bei Änderung (Format 1 und 2, siehe unten) |

**UDP-Broadcast** Port 61003 alle 0,1 s, 20 Zeichen `WVCT:±ssssssIFB00000` (± und 6-stellige Restsekunden, I = Timer-ID hex, F/B = Farbe/Blinken, fest `G`/`0`, danach 5 × `0`). Zieladresse einstellbar (Standard 255.255.255.255).

**Weitere Befehle:** `STOPWATCH`, `TIMEWARP <prozent>`, `TARGET hh:mm[:ss]`, `ALERT "text"` (auffällige Nachricht), `DISPLAY ANALOG|DIGITAL`, `OVERLAY ON|OFF|TOGGLE` (Uhr-Einblendung), `PRESET <n>` (Preset n laden wie ein Klick, beachtet den Preset-Autostart; ungültige Nummer → `INVALID`) und `UPDATEMODE 3`.

**Statusformat 3** (`UPDATEMODE 3`): Format 2 plus weitere Schlüssel, alles in einer Zeile: `TIME=±hh:mm:ss&STATE=…&DISPLAY=…&MESSAGE=TRUE|FALSE&ALERT=TRUE|FALSE&CLOCK=DIGITAL|ANALOG&MODE=COUNTDOWN|STOPWATCH&OVER=TRUE|FALSE&SPEED=<prozent>&OVERLAY=TRUE|FALSE&DURATION=hh:mm:ss&TARGET=<hh:mm[:ss]|leer>&MSGTEXT=<text>&SHOWN=<text>` (`MSGTEXT` = aktuell angezeigter Nachrichtentext, Prozent-Kodierung UTF-8 wie `encodeURIComponent`, leer ohne Nachricht, ungekürzt; `SHOWN` = Haupttext der Ausgabe, ebenso kodiert: Timer-Text im eingestellten Zeitformat, bei Uhr (digital oder analog) die Uhrzeit des Tool-Rechners im eingestellten Uhrformat, bei Schwarz und Testbild leer). Die Formate 1 und 2 bleiben unverändert. Gedacht für das Companion-Modul (Variablen und Feedbacks).

## Weboberfläche (ab 1.1.0)

In den Einstellungen unter "Weboberfläche" einschalten (Standard: aus, Port 61080).
- `http://<IP-des-Rechners>:61080/display` – große Zeitanzeige als Spiegel (nur Ansicht, Vollbild-Button)
- `http://<IP-des-Rechners>:61080/control` – Steuerung für Handy/Tablet
- Pro Funktion einstellbar, was per Browser steuerbar ist; Einstellungen per Browser nur mit PIN.
- Die Windows-Firewall muss den Port zulassen (beim ersten Start erscheint meist eine Abfrage). Nur in vertrauenswürdigen Netzen verwenden, im Zweifel PIN setzen.

## Ausgabefenster mit einem Monitor

Beim Einblenden mit nur einem Monitor erscheint eine Warnung. Zurück zur Steuerung: Esc (Fenster im Vordergrund), Strg+Alt+O oder Alt+Tab.
Esc wirkt nur, wenn genau ein Monitor angeschlossen ist.

## Versionierung

Hauptzahl.Nebenzahl.Korrektur (siehe CHANGELOG.md). Bei jeder Änderung wird nachgefragt, ob es ein Major- oder Minor-Update ist; kleine Korrekturen erhöhen nur die dritte Ziffer.

## Tests
`node test/protocol.test.js` prüft TCP/UDP-Protokoll und Engine, `node test/actions.test.js` die TCP/UDP-Aktionen.


## OSC-Steuerung (ab 1.8.0)

In den Einstellungen unter "Ausgabe & Netzwerk" einschalten (Standard: aus, UDP-Port 8000). Befehle (optional mit Präfix `/wvt`, z. B. `/wvt/start`):

| Adresse | Argument |
|---|---|
| `/start`, `/pause`, `/reset` | – |
| `/set` | Sekunden oder "Min:Sek" |
| `/jog` | Sekunden (auch negativ) |
| `/preset` | Nummer des Presets (1 = erstes) |
| `/display` | `timer`, `clock`, `analog`, `black`, `test` |
| `/message` | Text, optional zweites Argument 1 = dringend |
| `/message/urgent`, `/clearmessage` | Text / – |
| `/timewarp` | Prozent |
| `/target` | Stunde Minute [Sekunde] oder "HH:MM:SS" |
| `/mode` | `countdown` oder `stopwatch` |
| `/overlay` | – (Uhrzeit-Einblendung umschalten) |

Die Windows-Firewall muss den UDP-Port zulassen.

## Konfiguration speichern und laden (ab 1.8.0)

Einstellungen > Darstellung > "Konfiguration speichern/laden". Die Datei (`.wvtcd`) ist ein ZIP mit `config.json`, dem eigenen Logo und den eigenen Sounds. Das Ausgabe-Display wird nicht mitgespeichert, die Web-PIN nur auf Wunsch.
