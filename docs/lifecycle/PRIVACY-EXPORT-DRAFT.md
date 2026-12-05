# Geschützter Exportentwurf – FF-PRIV-002 / R05 / M15
Stand 05.12.2026. **Staging-Pilot, keine vollständige Auskunft, kein Datenexport an Betroffene und keine Produktionsfreigabe.**
## Datenbank
Migration database/ff_privacy_export_draft_20261205.sql, ausschließlich in Familienfunke Staging angewendet.
RPC ff_admin_privacy_export_page: offener Auskunfts- oder Exportantrag ist alleinige Quelle des Zielkontos; keine freie Ziel-UUID, kein Aufruf für Lösch-/Supportanträge oder abgeschlossene Vorgänge. Aktiver Owner, verpflichtendes MFA und verifizierter TOTP-Faktor, AAL2-Claim und tatsächlich bestehende, nicht abgelaufene AAL2-Sitzung des Owners erforderlich. Keine Berechtigung für anonyme Nutzer, gewöhnliche Nutzer, Moderatoren oder service_role. SECURITY DEFINER mit leerem search_path und vollständig qualifizierten Tabellen, explizite EXECUTE-Rechte. Nur eine ausgewählte Datengruppe je Seite, 1 bis 50 Datensätze, UUID-Keyset-Pagination. Seiten sind keine atomare Momentaufnahme; Daten können sich während mehrerer Abrufe ändern. Kein vollständiger Export, selbst wenn eine Datengruppe vollständig abgefragt wurde.
## Datengruppen
- Konto, Profil, Verifizierung, Mitgliedschaft und ausgewählte persönliche Benachrichtigungs-, Preisalarm- und Themen-Einstellungen.
- Eigene Kalendereinträge, ohne IDs fremder Veranstaltungen.
- Eigene Basaranzeigen, ohne Speicherpfade und Organisationsverweise.
- Eigene gespeicherte Suchaufträge.
- Eigene Supportanfragen, ohne Betreiberantworten.
- Eigene Profilfoto-Metadaten, ohne Speicherpfade oder Bilddateien.
Alle Felder explizit ausgewählt. Keine Auth-Hashes, Tokens, MFA-Secrets, rohen Auth-Metadaten, präzisen Standortdaten oder fremden Chatnachrichten. Auch eigene Freitexte können personenbezogene Daten anderer enthalten; Betreiber muss jeden Entwurf vor einer tatsächlichen Zustellung prüfen. Nicht enthalten: insbesondere Chats, Kontakte, Blockierungen, Meldungen, Fotos/Binärdateien, Veranstaltungsteilnahmen, Partnerdaten, Geocoding, technische Protokolle, externe Dienste, lokale Daten, Backups. Keine dieser Auslassungen als rechtlich zulässige endgültige Ablehnung interpretieren.
## Betreiberoberfläche
Separates Admin-Repository Family-Sparkle, Commit 69242757389bcd1ecd477d06d9e72c097b2bb6da.
Staging-Build ausschließlich mit eigener Staging-URL und Publishable Key sowie VITE_FF_PRIVACY_EXPORT_DRAFT=1. Kein Produktionsschlüssel, keine Aktivierung in Produktion. Owner-Ansicht → Datenschutzanfragen → Exportentwurf prüfen (Staging) → Datengruppe → Erste Seite / Nächste Seite. Ergebnis bleibt im flüchtigen React-Zustand, beim Wechsel/Schließen gelöscht; keine automatische Ablage, kein Download, keine Übermittlung. Browser-Netzwerk/Devtools und manuelle Kopien sind nicht technisch vollständig kontrollierbar. Nur synthetische Testkonten verwenden.
## Protokollierung
private.ff_privacy_export_access: Antrag-ID, Betreiber-ID, Datengruppe, Zeilenzahl und Zeit; keine Inhalte/Secrets. RLS an, keine Client-Policies oder Tabellenrechte. Neuer Audit-Datensatz enthält indirekt personenbezogene IDs. Kein FK, daher keine zusätzlichen Auth-Löschblocker; Aufbewahrung, Zweck, Zugriff und Pseudonymisierung vor Produktion entscheiden. Keine unbegrenzte Audit-Aufbewahrung zusagen. Fehlgeschlagene RPCs erzeugen hier keinen erfolgreichen Abruf-Eintrag.
## Verifikation und nächste Schritte
31/31 Rollback-SQL-Prüfungen mit synthetischen Konten, Sessions und Faktoren; kein echtes Auth-/MFA-Login, kein HTTP- oder Browser-E2E. Alle Testzeilen und Auditzeilen zurückgerollt. Drei vorhandene Testkonten unverändert. Security Advisor meldet bewusst private RLS-Tabelle ohne Policy sowie bestehende Sicherheitswarnungen; kein Sicherheitszertifikat. Produktionsdatenbank nicht verändert.
Vor Produktion: vollständiges Dateninventar und sachgerechte Prüfung der Rechte anderer, zulässige Aufbewahrung, echte Betreiber-MFA- und HTTP-Abnahme, Test der Cursor unter Änderungen, geschützte Erstellung eines vollständigen freigegebenen Pakets und Zustellung an identifizierten Betroffenen, Ablauf/Widerruf/Zugriffsprotokoll, tatsächlicher Restore. Abnahme M15 offen, R05 bleibt kritisch. Keine automatische Löschung, keine Änderung der bisherigen Chat-Blockierungsregeln.

## Ergänzung: geschützte Bereitstellung
Der [Teilpaket-Pilot](PRIVACY-DELIVERY-PILOT.md) ermöglicht nach expliziter Prüfung einen kontogebundenen Abruf ausschließlich strukturierter Daten. Keine automatische Zustellung der breiteren Entwurfsdaten, kein vollständiger Export, keine Datei.

## Erweiterter Betreiberentwurf
Der [neue Entwurf](PRIVACY-SCOPE-AND-ERASURE-LAB.md) ergänzt eigene gesendete Nachrichten und eigene Benachrichtigungsmetadaten. Fremde Nachrichtentexte und Verknüpfungen bleiben ausgeschlossen; keine automatische Zustellung. Die Angaben zum ursprünglichen Umfang oben sind historische Ausgangsbasis.
