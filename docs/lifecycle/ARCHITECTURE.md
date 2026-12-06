# Architektur-Baseline – 05.12.2026
Bezugscommit App: b056243a309820a6a46fcd67376e04d59caed1f0. Ist-Beschreibung aus Repository; keine vollständige Backend-Diff-Prüfung. Das Admin-Web liegt in Wiede193/Family-Sparkle (eigene Release-Baseline).
## Systemkontext und Vertrauensgrenzen
```mermaid
flowchart TD
 U[Erwachsene / Familien] --> N[Expo / React Native]
 O[Betreiber / Moderation] --> W[Admin-Web / MFA]
 N --> A[Supabase Auth]
 W --> A
 N --> P[Data API / RPC / RLS]
 W --> P
 N --> S[Private Storage Buckets]
 P --> D[(PostgreSQL: public / private)]
 N --> E[Edge Functions]
 E --> D
 E --> M[KI-Moderation / Quota]
 N --> X[Videoanbieter / Karte / Quellen]
 D --> J[Cron und Push / technische Messung]
 J --> Y[Externe Benachrichtigungen]
```
Nur der Client-Publishable-Key ist zur öffentlichen Einbettung vorgesehen. Auth-Sitzung, JWT und Datenbankrolle bestimmen Identität; RLS/RPC/Storage und Edge prüfen Rechte serverseitig. Admin-UI ist keine Sicherheitsgrenze: Rollen, MFA und serverseitige Berechtigungen müssen unabhängig vom Client greifen. Service-Role und API-Secrets ausschließlich in geschützter Serverkonfiguration; keine Produktionsschlüssel in Staging. Keine realen Familieninhalte in öffentlich zugänglichen Testnachweisen.
## Bausteine und Verantwortungen
| Baustein | Referenz | Verantwortlichkeit / Schnittstelle |
|---|---|---|
| Einstieg und UI | index.js, App.jsx, TopRightMenu.jsx, HomeNavigation.js, FamilyTheme.js | Authzustand, Routing, Formulare; zentrale App-Datei ist technischer Wartungsrisikopunkt |
| Auth | supabase.js | URL/Publishable-Key, AsyncStorage-Sitzung, AppState-Refresh; keine Adminrechte im Client |
| Familien und Kontakte | SocialPages.js, BlockPages.js, BlockedAccountsPanel.jsx, RPC ff_contact_create/ff_contact_respond | Seiten, Blockregeln, Kontaktstatus |
| Chat | ChatSendIntent.js, send-message, moderate-content, ff_chat_page | stabiler Request-ID, Moderation und Berechtigung vor Speicherung |
| Basar | App.jsx, MarketArticleFacts.js, MarketBoxStorage.js, ff_market_publish_listing | strukturierte Suche, Entwurf, Upload, Veröffentlichung/Meldung; Direktveröffentlichung mit eingeschränktem Wortfilter, nicht umfassend moderiert |
| Medien | SignedPhotoUrls.js, PhotoResize.js, Storage | private Profil-/Basar-Buckets, Eigentümerpfade, Freigabe; signierte Basar-Links sind zeitlich begrenzt, vorhandene Kopien nicht widerrufbar |
| Inhalte | FamilyMap*, FamilyKnowledge*, OfficialFamilyEvents, OfficialDecisionsScreen | kuratierte Quellen, Suche, Edge-Quoten, Aktualisierung; Drittanbieterbedingungen prüfen |
| Gerätefeatures | FamilyCalendar, FamilyTVPreferences, PushDevice | lokale Präferenzen/Entwürfe vs. private serverseitige Termine/Push; Daten minimieren |
| Admin und Datenschutz | PrivacyRequests.jsx, ff_admin_* RPC, separates Admin-Web | MFA, Rollen, Anträge und Vorprüfung; tatsächlicher Export/Löschvollzug fehlen |
| Betrieb | private.ff_ops_latest_status, Sicherungsskript, StagingLoadCore.mjs | aggregierte Statusdaten, getrennte Umgebung, Restore als Abnahmeanforderung |
## Datenfluss: Chat
A authentifiziert -> Kontakt-ID und Anfrage-ID/Text an send-message -> Berechtigung (Teilnehmer, aktive/verifizierte Konten, Blockstatus) -> vorhandene identische Anfrage prüfen -> Moderation für neue Nachricht -> DB-Insert mit eindeutiger ID und Trigger -> Bestätigung/Benachrichtigung. Fehler ohne eindeutige Bestätigung nicht blind wiederholen. Fremde Teilnehmer erhalten keine Chatzeilen; alte Chats nach Blockierung bleiben für Teilnehmer lesbar. Die Kontolöschung ist eine gesonderte Entscheidung.
## Datenfluss: Fotos
Nutzer wählt freiwillig Bild, Client kodiert/ladet es in eigenen privaten Pfad, Metadatensatz verknüpft Objekt. RLS prüft Rolle, Freigabe, Kontakt und Blockierung. Profilabruf per authentifiziertem Request; Basarabruf mit zeitbegrenztem Link. Dateikopie, Cache und bereits ausgestellter Link sind nicht sofort vollständig widerrufbar. Nachprüfen mit tatsächlicher HTTP-Datei, nicht nur Storage-Metadaten.
## Konfiguration und Lieferumgebung
Produktion und Staging getrennte Projekt-Refs; keine automatische Kopie produktiver Nutzer oder Secrets. Native CI prüft Quellcode und exportiert iOS/Android-JS. EAS Preview baut eine installierbare Test-App; die tatsächliche Umgebung des Artefakts und Installation sind gesondert nachzuweisen. Das Admin-Web besitzt eigene Builds. Versionen der App, Backend-Migrationen, Edge-Funktionsstände, Quellenstand und Konfiguration gehören zusammen in den Release-Record; nicht ausschließlich App-Commit.
## Architekturentscheidungen (Bestand / Vorschlag)
- ADR-01 Bestand: Expo/React Native und Supabase beibehalten, da vorhandene App; keine Neuentwicklung nur für Prozessnorm.
- ADR-02 Bestand: serverseitige Rechte statt Client-UI als Schutzgrenze; getrenntes Staging.
- ADR-03 Bestand: blockierte Kontakte dürfen Altchat lesen, keine neuen Kontakte/Nachrichten; Kontolöschung separat.
- ADR-04 Bestand: kein automatisches Wiederholen unsicherer Schreiboperation; Chat-Idempotenz.
- ADR-05 Vorschlag: monolithisches App.jsx bei konkretem Fehler/Änderungsbedarf schrittweise in getestete Module zerlegen; keine Großmigration vor Beta.
- ADR-06 Vorschlag: vor Release reproduzierbaren Build ohne stilles Reparieren von Paketversionen festlegen; Native CI nutzt inzwischen den versionierten Lockfile-Stand ohne automatische Reparatur; Dependency Assurance ergänzt. Native EAS-/Geräteprüfung weiterhin offen. Abhängigkeiten/Lizenzen/Schwachstellen überprüfen.
- ADR-07 Vorschlag: aktuelle Direktveröffentlichung nur mit überprüftem Kinderschutz, Missbrauchsgrenzen und Moderationskapazität freigeben. Keine Freigabe allein wegen gesparten KI-Kosten.

## Aktualisierung 06.12.2026
Offizielle Veranstaltungen: feste serverseitige Filter und 25+1 Lookahead, Nachladen und 500 Einträge als sichtbare Anzeigegrenze; Offset-Seiten sind kein konsistenter Snapshot. Datenschutz: Staging-Teilpaketpilot mit Antwortschema, Session-/Ablaufprüfung und Auth-Ereignissen; Admin-Fristwarnungen sind interne Hinweise, keine gesetzliche Fristberechnung. Betrieb: synthetischer PostgreSQL-/age-Restore erfolgreich, echter Supabase-Restore offen. Siehe THREAT-MODEL.md. Kein aktueller Backend-Driftabgleich.

## Katalogabgleich 06.12.2026
Siehe [Lizenz- und Schnittstelleninventur](LICENSE-AND-INTERFACE-ASSURANCE.md) für überprüfte Tabellen-/RLS-/Funktions-/Bucket-Zahlen und Unterschiede. Dies ersetzt nicht den vollständigen API-/Backend-Releaseabgleich.
