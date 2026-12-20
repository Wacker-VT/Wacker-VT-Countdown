# WVT Countdown

Redezeit-Anzeige für Veranstaltungen. Die Steuerung läuft auf dem Bedienrechner, die Zeit erscheint ohne Logo auf einem zweiten Monitor oder Projektor. Fernsteuerbar per TCP, UDP, OSC und Browser, zum Beispiel mit Bitfocus Companion.

## Download

Aktuelle Version unter [Releases](https://github.com/Wacker-VT/Wacker-VT-Countdown/releases): portable Programmdatei für Windows 10 und 11, keine Installation erforderlich. Die SHA-256-Prüfsummen stehen jeweils in `SHA256SUMS.txt`.

Die Programmdatei ist nicht signiert. Windows SmartScreen zeigt deshalb beim ersten Start einen Hinweis; über „Weitere Informationen“ und „Trotzdem ausführen“ lässt sich das Programm starten. Für die Fernsteuerung muss der Netzwerkzugriff in der Windows-Firewall zugelassen werden.

## Funktionen

- Countdown und Stoppuhr, Zielzeit, Zeitraffer, Presets
- Ausgabe im Vollbild auf dem zweiten Monitor, Farbwechsel nach Restzeit, Überzeit
- Nachrichten an den Redner, dezent oder auffällig
- Uhr digital und analog, Uhrzeit-Einblendung, Testbild
- Aktionen bei Restzeit: Sound, TCP-Befehl oder UDP-Paket
- Weboberfläche für Smartphone und Tablet (Anzeige und Steuerung)
- Konfiguration exportieren und importieren (`.wvtcd`)
- Oberfläche auf Deutsch und Englisch, heller und dunkler Modus
- Manuelle Suche nach Updates (Einstellungen › Allgemein); eine Anfrage an GitHub erfolgt nur auf Klick

## Tastenkürzel

| Taste | Funktion |
|---|---|
| Leertaste | Start / Pause |
| Esc | Sound stoppen; bei nur einem Monitor: Ausgabe ausblenden |
| Strg+Alt+O | Ausgabefenster ein/aus |

## Fernsteuerung

### TCP (Port 61002)

ASCII, Zeilenende `\r`, `\n` oder `\r\n`. Antworten: `OK`, `ERROR` (Befehl nicht lesbar), `INVALID` (im aktuellen Zustand nicht möglich).

| Befehl | Funktion |
|---|---|
| `GO`, `PAUSE`, `TOGGLEPAUSE` | Start bzw. Weiter, Pause, Umschalten |
| `RESET`, `RESET <zeit>` | Stopp und Dauer laden (`25` = Minuten oder `hh:mm:ss`) |
| `JOG <min>` | Zeit um Minuten ändern |
| `DISPLAY TIMER\|CLOCK\|BLACK\|TEST` | Anzeigemodus |
| `DISPLAY ANALOG\|DIGITAL` | Uhr analog oder digital |
| `MESSAGE "text"`, `MESSAGE CLEAR` | Nachricht (max. 90 Zeichen) |
| `ALERT "text"` | auffällige Nachricht |
| `STOPWATCH` | Stoppuhr |
| `TIMEWARP <prozent>` | Zeitraffer |
| `TARGET hh:mm[:ss]` | Zielzeit |
| `OVERLAY ON\|OFF\|TOGGLE` | Uhrzeit-Einblendung |
| `PRESET <n>` | Preset laden |
| `REMAINING`, `STATE`, `VERSION` | Restzeit in Sekunden, Zustand, Version |
| `UPDATES ON\|OFF`, `UPDATEMODE 1\|2\|3` | Statusmeldungen bei jeder Änderung |

Statusformate:

1. `hh:mm:ss STATE DISPLAY`
2. `TIME=±hh:mm:ss&STATE=…&DISPLAY=…&MESSAGE=TRUE|FALSE`
3. Format 2, ergänzt um `&ALERT=…&CLOCK=DIGITAL|ANALOG&MODE=COUNTDOWN|STOPWATCH&OVER=…&SPEED=<prozent>&OVERLAY=…&DURATION=hh:mm:ss&TARGET=<zeit>&MSGTEXT=<text>&SHOWN=<text>`

`MSGTEXT` enthält den angezeigten Nachrichtentext, `SHOWN` den Haupttext der Ausgabe (Zeit bzw. Uhrzeit, bei Schwarzbild und Testbild leer). Beide Werte sind prozentkodiert (UTF-8).

### UDP (Port 61003)

Broadcast alle 100 ms, 20 Zeichen: `WVTCD:±ssssssIFB0000` (Vorzeichen und Restsekunden, Timer-ID, Farbe, Blinken). Zieladresse einstellbar, Standard `255.255.255.255`.

### OSC (Standard-Port 8000, UDP)

Standardmäßig ausgeschaltet. Adressen wahlweise mit Präfix `/wvt`.

| Adresse | Argument |
|---|---|
| `/start`, `/pause`, `/reset` | – |
| `/set` | Sekunden oder `"mm:ss"` |
| `/jog` | Sekunden, auch negativ |
| `/preset` | Nummer (1 = erstes Preset) |
| `/display` | `timer`, `clock`, `analog`, `black`, `test` |
| `/message` | Text, optional `1` für auffällig |
| `/message/urgent`, `/clearmessage` | Text / – |
| `/timewarp` | Prozent |
| `/target` | Stunde, Minute [, Sekunde] oder `"hh:mm:ss"` |
| `/mode` | `countdown` oder `stopwatch` |
| `/overlay` | – |

### Weboberfläche (Standard-Port 61080)

Standardmäßig ausgeschaltet.

- `http://<IP>:61080/display` – Zeitanzeige im Browser
- `http://<IP>:61080/control` – Steuerung für Smartphone und Tablet

Welche Funktionen im Browser bedienbar sind, ist einstellbar; Einstellungen lassen sich nur mit PIN ändern. Die Verbindung ist unverschlüsselt und nur für vertrauenswürdige lokale Netze vorgesehen.

## Lizenz

Der Quellcode steht unter der [MIT-Lizenz](LICENSE). Name, Logo und Programm-Icon von Wacker Veranstaltungstechnik sind davon ausgenommen. Haftung und Gewährleistung: [legal/HINWEISE.md](legal/HINWEISE.md). Datenschutz: [legal/DATENSCHUTZ.md](legal/DATENSCHUTZ.md). Verwendete Fremdsoftware: [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt).

## Kontakt

Fehlermeldungen und Vorschläge als [Issue](https://github.com/Wacker-VT/Wacker-VT-Countdown/issues) oder per E-Mail an stefan@wacker-vt.de. Ein Anspruch auf Support oder Updates besteht nicht. Sicherheitslücken bitte nicht öffentlich melden, siehe [SECURITY.md](SECURITY.md).

Wacker Veranstaltungstechnik, Dorsten
