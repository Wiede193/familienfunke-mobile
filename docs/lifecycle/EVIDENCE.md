# Verifikation/Validierung – Bestandsnachweise 05.12.2026
## Gesicherte Repository-Nachweise
- Ausgangsstand mobile main b056243a309820a6a46fcd67376e04d59caed1f0; Native CI [47189152276](https://github.com/Wiede193/familienfunke-mobile/actions/runs/47189152276) erfolgreich auf diesem Commit. Quellcodeprüfungen und iOS-/Android-JS-Bundles; kein Beweis einer Installation oder echten API-Nutzung.
- Spätere Native CI [47193553175](https://github.com/Wiede193/familienfunke-mobile/actions/runs/47193553175) erfolgreich auf cfecbcc2af52902b72540d2b52a7c193b8cadc63; nicht automatisch der aktuelle main-Stand. Installierbare Preview-Workflows [47352100810](https://github.com/Wiede193/familienfunke-mobile/actions/runs/47352100810) und [47199026067](https://github.com/Wiede193/familienfunke-mobile/actions/runs/47199026067) erfolgreich auf anderen SHAs. Zielkonfiguration, Gerät, Plattform und installierte Version separat nachweisen; kein E2E-Ergebnis.
- Admin-Build [46735142986](https://github.com/Wiede193/Family-Sparkle/actions/runs/46735142986) erfolgreich auf 63f47443fedc1b07ee4ba4e954b5839947ac4578. Keine tatsächliche MFA-Anmeldung nachgewiesen.
- Historische Android-/Karten-/TV-Befunde: [Beta-Freigabe](../BETA-FREIGABE-2026-11-27.md) und [UX-Baseline](../UX-DESIGN-BASELINE-2026-11-26.md). Online-Karte einmal im Emulator bestanden, Videowiedergabe nicht zuverlässig bestätigt. Kein Schluss auf heutigen Build oder echte Geräte.
- 61 vorhandene Testdateien, 59 davon im Native-CI-Befehlspfad identifiziert, zwei bewusst als historische Basar-Tests gekennzeichnet (REQUIREMENTS.json). Neue Lifecycle-Prüfung ergänzt; ihr CI-Ergebnis muss auf neuem Commit separat erfasst werden.
## Neue Staging-SQL-Verifikation 05.12.2026
Projekt Familienfunke Staging (getrennt von Produktion). Drei temporäre künstliche Identitäten innerhalb eines DO-Blocks, Rollenwechsel zu authenticated und serverseitige Schreibpfade. Absichtliches RAISE EXCEPTION QA_ROLLBACK am Schluss; alle Werte true. Keine realen Konten oder Daten geändert. Prüfung vor/nach: 3 bestehende Testkonten, 0 Kontakte, 0 Blocks, 1 bestehende Storage-Datei; 0 verbliebene qa-iso-Konten. Produktionsdatenbank nur lesend geprüft: 33/33 public App-Tabellen mit RLS.
| Test | Bezug | Ergebnis |
|---|---|---|
| auth_trigger | FF-AUTH-001 | PASS |
| contact_create, contact_accept | FF-SOC-002 | PASS (2) |
| own_listing_photo | FF-MARKET-002 / FF-SEC-003 | PASS |
| pending_listing_hidden, approved_listing_visible | FF-MARKET-002 | PASS (2) |
| pending_photo_hidden, approved_photo_visible, outsider_photo_hidden | FF-SEC-003 | PASS (3) |
| foreign_publish_denied, own_publish, foreign_mark_sold_denied | FF-MARKET-002 | PASS (3) |
| participant_chat, outsider_chat_hidden | FF-CHAT-001 / FF-SEC-001 | PASS (2) |
| old_chat_A_after_block, old_chat_B_after_block | FF-SEC-001 | PASS (2) |
| blocked_photo_hidden, blocked_listing_hidden | FF-SEC-001 / FF-SEC-003 | PASS (2) |
| blocked_message_denied, blocked_contact_accept_denied | FF-SEC-001 | PASS (2) |
Summe 20/20. Direkter privilegierter INSERT einer synthetischen Testnachricht prüft Datenbankpfad; NICHT tatsächliche Edge-Moderation, Login, HTTP-Dateitransfer, JWT, native Darstellung oder Gerätespeicher. Storage-Test nutzt Metadaten, keine künstliche Binärdatei. Prüfer: automatisierte, isolierte SQL-Prüfung; keine unabhängige Person.
## Offene Nachweise
Drei reale synthetische Staging-Konten existieren, alle verifiziert und freigegeben, zwei sichtbar. Live-Abnahmeskript verlangt drei sichtbare frische QA-Konten, Staging-Konfiguration und getrennten Testschlüssel. Keine Zugangsdaten in Git/Chat; keine echten HTTP-Sitzungen in dieser Runde. Historische [Zwei-Konten-QA](../QA-ZWEI-KONTEN-2026-11-27.md) ist durch diese Statusangaben ergänzt. Kein Backup-/Restore-Nachweis, keine echte Endnutzer-Validierung, keine formal bestätigte Datenschutz-/Store-Freigabe, kein Normaudit.
