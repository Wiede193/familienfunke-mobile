# Admin-MFA: Staging-Abnahme

Nur Staging verwenden (Projekt trzficaeaczqpizgydbz). Vor Anmeldung Projekt-URL prüfen; keine produktiven Konten oder Daten verwenden. Separates Test-Admin-Konto und normales Testkonto bereitstellen. Supabase-Betreiberzugang unabhängig absichern.

| Test | Erwartung |
|---|---|
| Normales Konto | Kein Admin-Panel; Status- und Aktivierungs-RPC verweigert |
| Admin ohne Faktor | Einrichtung sichtbar; noch keine Pflicht |
| Falscher Code | Keine Aktivierung; erneuter Versuch möglich |
| Richtiger Code | Verifizierter TOTP, AAL2, required=true |
| Neue Passwort-Sitzung | AAL1; privilegierte RPCs verweigert |
| TOTP erneut bestätigen | AAL2; zulässige Admin-Aktion möglich |
| Konto wechseln / abmelden | Kein QR-Code oder Geheimnis des alten Kontos sichtbar |
| Netzabbruch / Doppeltippen | Kein irreführender Erfolg, Wiederholung möglich |
| Geräteverlust | Betreiber identifiziert Testadmin, entfernt alten Faktor über autorisierte Auth-Admin-Verwaltung; Pflicht bleibt bestehen; neuer Faktor wird eingerichtet und bestätigt |
| Alte Sitzungen | Nach Wiederherstellung widerrufen; alte Faktoren nicht mehr nutzbar |

## Wiederherstellung
Kein globaler Bypass. Vorab unabhängigen Betreiberzugang und dessen Wiederherstellung testen. Faktorentfernung ausschließlich über unterstützte Auth-Admin-Verfahren, keine direkte Manipulation der Auth-Tabellen. Bei Geräteverlust die Identität außerhalb der App prüfen und Vorgang dokumentieren, keine TOTP-Geheimnisse protokollieren. Nach Entfernung muss der Admin weiterhin AAL2 für privilegierte Aktionen benötigen. Falls erneute Einrichtung nicht möglich ist, Test abbrechen und Recovery-Flow korrigieren; nicht die MFA-Pflicht entfernen.

## Freigabe
Build, statische Checks und alle Live-Tests müssen erfolgreich sein. QR-Darstellung auf iOS und Android separat prüfen. Keine Produktionsfreigabe ohne dokumentierte Wiederherstellungsprobe und ausdrückliche Abnahme. Aktueller Status: nicht ausgeführt.
