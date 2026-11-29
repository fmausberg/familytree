# Familytree

Next.js mit PostgreSQL und Prisma 7.

## Lokal starten

Die Umgebungsvariable `DATABASE_URL` in `.env` auf eine PostgreSQL-Datenbank setzen, dann:

```sh
npm install
npm run db:generate
npm run db:migrate
npm run dev
```

`npm run dev` generiert über `predev` automatisch den Prisma-Client aus dem aktuellen Schema. Dabei werden keine Migrationen ausgeführt und keine Datenbankdaten geändert. Nach Schemaänderungen einen bereits laufenden Entwicklungsserver neu starten.

## Registrierung und Anmeldung

- `/register`: E-Mail-Adresse, Passwort ohne Längen- oder Zeichenvorgaben, Passwortbestätigung. Anschließend direkt angemeldet, ohne E-Mail-Verifizierung.
- `/login`: Anmeldung per E-Mail-Adresse und Passwort.
- Nach dem Login führt die App direkt zu `/persons`. `/dashboard` leitet dorthin weiter.
- E-Mail-Adressen werden getrimmt und kleingeschrieben. Passwörter werden unverändert mit scrypt und individuellem Salt gehasht.
- Zufällige Sitzungstokens werden nur als SHA-256-Hash in der Datenbank gespeichert. HttpOnly-/SameSite-Cookies, in Produktion zusätzlich Secure und __Host-Präfix; Produktion erfordert HTTPS.
- Sitzungen enden nach sieben Tagen und werden beim Logout serverseitig gelöscht.
- Registrierung und Login teilen ein Datenbanklimit von zehn Versuchen pro E-Mail-Adresse und 15-Minuten-Zeitfenster.
- Bestehende Benutzer ohne Passwort können sich nicht per Passwort anmelden. Passwortzurücksetzung ist noch nicht implementiert.

## Private Arbeitsbereiche

FamilyTree bleibt der technische Container. ownerId ist erforderlich und eindeutig; User.ownedFamilyTree ist optional und einzeln. Jeder Nutzer besitzt maximal einen Bereich. Rollen, Mitgliedschaften und Ownership-Transfer entfallen. Wiederholte Einrichtung liefert denselben Bereich.

getFamilyTreeContext, requireFamilyTree und withFamilyTree autorisieren nur den angemeldeten Owner. Fremde IDs und Kontoverknuepfungen verleihen keinen Zugriff. Personen und Beziehungsmutationen laufen durch diese Pruefung und filtern nach familyTreeId. Authentifizierung bleibt bestehen.

- /persons: eigene Personen anlegen, bearbeiten und nach Bestaetigung loeschen; eigene Identitaet mit "Das bin ich" zuordnen.
- /persons/relationships: Eltern-Kind-Verbindungen und Partnerschaften anlegen und entfernen, einschliesslich beendeter Partnerschaften.
- Person, Event, EventParticipant, ParentChild und Union behalten erforderliche Bereichsschluessel. Zusammengesetzte Fremdschluessel verhindern bereichsuebergreifende Beziehungen und Ereignisteilnahmen. Beziehungserstellung prueft beide Personen zusaetzlich im eigenen Bereich. Ereignisse haben noch keine Oberflaeche.
- /account-links: offene Kontoverknuepfungen als Empfaenger bestaetigen oder ablehnen, auch ohne eigenen Arbeitsbereich. Gelesen werden nur Zuordnungs-ID, Zeitpunkt und Absender-E-Mail, keine Personendaten. Die Aktion prueft Empfaenger und offenen Status in einer Transaktion. Eine Verknuepfung ist eine Identitaetsaussage ohne Datenzugriffsrecht. Der Versand solcher Vorschlaege ist noch nicht implementiert.

## Grundlage fuer spaetere Freigaben

SharePackage, SharePackageItem, RecordOrigin, PersonAccountLink, PersonIdentityMatch und ChangeProposal bleiben erhalten. Pakete enthalten explizit ausgewaehlte Momentaufnahmen. Eine Annahme kopiert nur enthaltene Personen, Ereignisse und Beziehungen in den eigenen Bereich. Sie oeffnet niemals den Quellbereich. Beziehungen sind auf lokale Personen-IDs abzubilden; fehlende Endpunkte duerfen nicht stillschweigend mitkopiert werden.

RecordOrigin dokumentiert unmittelbare Quelle und Ziel. previousOriginId verweist auf die Herkunft der Quellkopie: Vater -> Felix -> Freundin ergibt zwei verknuepfte Herkunftseintraege. Der Fremdschluessel bewahrt den vorherigen Schritt. Die spaetere Importlogik muss pruefen, dass dessen Ziel exakt Quelle und Typ des naechsten Schritts entspricht, und Zyklen verhindern. Polymorphe Datensatz-IDs brauchen ebenfalls Typ- und Bereichspruefungen. Herkunft gewaehrt keinen Lesezugriff auf vorherige Bereiche.

Identitaetsabgleich verbindet getrennte Datensaetze ohne Zusammenfuehrung oder Zugriff. Aenderungsvorschlaege betreffen nur die adressierte lokale Kopie. Weiterteilen erfordert ein neues, separat ausgewaehltes Paket. Es gibt keine automatische Weitergabe oder Synchronisierung. Vollstaendige Freigabe-, Import- und Vorschlagsablaeufe bleiben ausstehend. Deren Aktionen muessen Absender und Empfaenger gegen die jeweiligen Owner pruefen.

## Ausstehende Migration

Keine Migration wurde erstellt oder angewendet. Historische Migrationen bleiben unveraendert. Client-Generierung und Schemavalidierung aendern keine Datenbank. Vor Nutzung braucht der neue Code eine separat vorbereitete Migration und einen aktuellen Prisma-Client.

1. Daten sichern und tatsaechlich migrierten Stand pruefen. Mehrere Bereiche eines Owners und gemeinsam bearbeitete Daten inventarisieren, bevor ownerId eindeutig wird.
2. Fuer bisherige Mitglieder explizit entscheiden, welche Daten als private Kopien uebernommen werden. Mehrere eigene Bereiche datenerhaltend aufloesen; keine stillschweigende Zusammenfuehrung oder Loeschung.
3. Personen, Ereignisse, Teilnahmen und Beziehungen konsistent lokalen Bereichen zuweisen, gegebenenfalls IDs umschreiben und alle zusammengesetzten Fremdschluessel pruefen.
4. Herkunft sichern und previousOriginId nach Moeglichkeit auffuellen. Kontoverknuepfungen bleiben Identitaetsaussagen ohne Zugriffsrechte.
5. Erst danach eindeutigen Owner-Schluessel setzen, Mitgliedschaftstabelle und Rollen-Enum entfernen. Herkunftsrelation und korrigierte ChangeProposal-Indizes auf recordType uebernehmen. Migration mit Bestandsdaten an einer Datenbankkopie und mit getrennten Testkonten pruefen.
