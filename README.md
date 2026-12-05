# Familienfunke – Native iOS- und Android-App

**Prozessbasis ab 05.12.2026:** [Softwarelebenszyklus, Anforderungen, Risiken und Freigaberegeln](docs/lifecycle/README.md). Dieser aktuelle Status ergänzt bzw. ersetzt ältere Funktionsstandsangaben. Kein Nachweis vollständiger ISO-Konformität.

**Neu:** Für den Weg von der Codebasis zur installierbaren Test-App siehe [BUILD-UND-INSTALLATION.md](./BUILD-UND-INSTALLATION.md). Dort stehen die Android-APK, iPhone-Signierung und GitHub-Actions-Builds beschrieben.

**Version:** siehe app.json und package.json; technische Prozess- und Freigabebasis siehe oben.
**Technik:** Expo SDK 58 / React Native 0.88 / Supabase. Native App; der Adminbereich liegt in einem separaten Repository.

## Aktueller Funktionsumfang und Freigabestand

Einladungsbasierter Zugang, Familienprofile und Kontakte, privater Chat und Blockierungen, Familienbasar mit Suchfiltern und Merkliste, Veranstaltungen, Karte, amtliche Familieninformationen und Inklusionswissen, Kalender, Ausflugsplaner, Spiele, Familien-TV, Benachrichtigungen, Hilfe und Datenschutzanträge sind Bestandteil der Beta-Codebasis. Die aktuelle Anforderungs- und Testzuordnung steht in [REQUIREMENTS.json](docs/lifecycle/REQUIREMENTS.json). Keine öffentliche Selbstregistrierung und keine öffentliche Freigabe ohne Abnahme. Kostenpflichtige automatische Basar-KI bleibt ausgeschaltet; Direktveröffentlichung mit eingeschränkten Regeln und Meldefunktion ist kein vollständiger Moderationsnachweis.

**Freigabe:** NO_GO für die öffentliche Veröffentlichung. Automatisierte Builds und isolierte Datenbanktests sind vorhanden, aber echte Geräte-/HTTP-Abnahme, vollständige Datenlöschung und Export, Sicherung und Restore, rechtliche und betriebliche Freigaben stehen noch aus. Siehe [EVIDENCE.md](docs/lifecycle/EVIDENCE.md) und [RELEASE.json](docs/lifecycle/RELEASE.json). Kein Anspruch auf ISO-Konformität oder Zertifizierung.

## Verzeichnis

```
index.js             Einstiegspunkt
App.jsx              Vollständige native App
supabase.js          Supabase Auth und Verbindung
icon.png, splash.png App-Symbol und Splashscreen
app.json             iOS-/Android-Appdaten
package.json         Abhängigkeiten
babel.config.js      Expo Babel
.env.example         Öffentliche Projektkonfiguration
eas.json             Cloud-Build-Profile
```

## Verbindung mit bestehendem Supabase-Projekt

1. Eine Datei `.env` aus `.env.example` anlegen. Nur diese beiden **öffentlichen** Werte aus Supabase einsetzen:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://DEIN-PROJEKT.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

2. Die Datenbank muss dem bereits verwendeten SQL-Schema **Familienfunke 0.2** entsprechen: `profiles`, `verifications`, `memberships`, `contact_requests`, `messages`, `blocks`, `events`, `event_requests`, `profile_photos`, `reports` sowie privatem Storage-Bucket `familienfunke-photos` und den bestehenden RLS-Richtlinien.
3. **Kein neues SQL-Installationsskript** auf dem bestehenden Supabase-Projekt ausführen. Die App greift auf vorhandene Daten zu.
4. Keine Secrets oder Passwörter im Repository speichern. Der Publishable Key ist zur Client-Verwendung vorgesehen, aber **nur** zusammen mit aktivem, korrekt geprüftem RLS sicher.

## Entwicklungsstart mit Computer oder Cloud-Entwicklungsumgebung

Node.js 22.13+ verwenden (Expo SDK 58), dann:

```bash
npm install
npx expo install --fix
npx expo start
```

Die App in der aktuell passenden Expo-Go-Version öffnen oder einen Development Build erstellen. Expo-Go unterstützt nicht alle Funktionen einer endgültig installierten App.

## Apple-Cloud-Build ohne eigenen Mac

Expo EAS Build baut die App in der Cloud. Für ein privat signiertes iOS-Binary, das du unabhängig von Expo Go verteilen kannst, benötigst du in der Regel eine kostenpflichtige Apple Developer Program-Mitgliedschaft. Die Anmeldung bei Expo alleine ersetzt die Apple-Signierung nicht.

```bash
npx eas-cli login
npx eas-cli init
npx eas-cli build -p ios --profile preview
```

Für diesen Schritt muss das Projekt mit deinem eigenen Expo-Konto und dem vorgesehenen Apple-Team verbunden werden. Gib Codes und Schlüssel ausschließlich in offiziellen Oberflächen ein. Bei Cloud-Builds müssen die beiden Supabase-Umgebungsvariablen für das EAS-Projekt verfügbar sein (z. B. über die Expo-Umgebungsverwaltung), sonst startet die App im Einrichtungsmodus. Ein Bundle-Identifier (`de.familienfunke.app`) ist vor der Veröffentlichung auf Verfügbarkeit und rechtmäßige Nutzung zu prüfen.

## Wenn du nur iPhone oder iPad hast

Das Repository `familienfunke-mobile` ist bereits auf GitHub vorhanden und mit einem Expo-EAS-Projekt verknüpft. Du musst weder ein neues Repository erstellen noch Dateien erneut hochladen. Ein Mac ist für Expo-Cloud-Builds nicht zwingend notwendig.

Die **aktuellen** Schritte zum Testen, Signieren und Installieren stehen in [BUILD-UND-INSTALLATION.md](./BUILD-UND-INSTALLATION.md).

## Daten- und Datenschutzgrenzen

- Keine Kinderprofile, keine Live-GPS-Abfragen oder präzisen Entfernungsangaben.
- Fotoauswahl wird in der App neu als JPEG gerendert. Die App speichert keine EXIF-Daten explizit; dennoch müssen Uploads vor einem öffentlichen Betrieb darauf geprüft werden, dass keine sensiblen Metadaten verbleiben.
- Fotos liegen im **privaten** Supabase Storage und werden nur als zeitlich begrenzte signierte URLs geladen. Zugriff wird durch Storage-Policies und Freigabestatus beschränkt.
- Freigaben der Erwachsenen, Fotos und Events erfolgen **weiterhin manuell** über das Backend; eine echte KI-Moderation ist noch nicht eingerichtet.
- Die App hat einen Meldedialog und Blockierfunktion. Ein externer Incident-Prozess / Moderator ist für öffentliches Wachstum erforderlich.
- Nachrichten werden im Backend gespeichert und sind nicht Ende-zu-Ende-verschlüsselt.
- `AsyncStorage` ist kein Hardware-Keychain-Speicher. Vor Veröffentlichung kann für Token ein sicherer Persistenzadapter (SecureStore) ergänzt werden.

## Konkrete Abnahme vor der Weitergabe

- Expo SDK-58-Paketinstallation und native Bundle-Erstellung erfolgreich.
- Login / Logout beider bereits vorhandenen Konten.
- RLS-Grenzen: keine fremden Nachrichten, kein fremder Upload, kein Manipulieren von Verifikation/Moderation.
- Profilsichtbarkeit und Blockiersperre (serverseitig).
- Kontaktanfrage, Annahme, Chat, Events, Fotos und Meldungen auf iOS.
- Fehlerfälle wie fehlendes WLAN, abgelaufene Session, abgelehnte Berechtigungen.
- Sicherheit, Datenschutz, Löschung und Moderation vor externer Beta.

## Externe Dokumentation

- Expo: https://docs.expo.dev/
- Expo Cloud Build: https://docs.expo.dev/build/introduction/
- Supabase Auth React Native: https://supabase.com/docs/guides/auth/quickstarts/react-native
