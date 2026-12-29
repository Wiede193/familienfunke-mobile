# Abnahmemappe – Vorbereitung ohne Live-Tests
Stand 06.12.2026. **NO_GO, alle 20 Pflichtabnahmen offen.** Keine Zugangsdaten, keine Benutzer- oder Bilddaten in diesem Dokument. Kein festgelegter Release-Kandidat.
## Startvoraussetzungen (später)
- Das bekannte zu kurze Passwort des dritten ausdrücklich synthetischen Kontos korrigieren, das gültige Staging-Passwort von C (mindestens zwölf Zeichen) als separates Environment-Secret `FF_STAGE_PASSWORD_C` in `staging-qa` hinterlegen, echte Anmeldung vor allen weiteren Tests bestätigen. Der Wert ersetzt zur Laufzeit nur das Passwort des dritten Eintrags in `FF_STAGE_USERS_JSON`. Ist das separate Secret leer, gilt das Passwort aus der Liste.
- Exaktes Staging-Projekt und getrennten Moderationsschlüssel prüfen. Aktuelle App-/Admin-Commits, installierbare Staging-Artefakte, Backend-/Edge-/Konfigurationsstand erfassen. Keine Produktionsdaten oder -schlüssel.
- Betreiber und Reviewer benennen; Zustimmung zu Umfang, Schreibtests, höherer Last und gesondertem Backup/Restore einholen. Ein kleiner Lese-Lasttest muss vor dem schreibenden Kontentrennungstest erfolgen, solange der Auth-Preflight leere Kontakte/Blocks verlangt. Danach Fixtures kontrolliert zurücksetzen oder neu bereitstellen, nicht blind wiederholen.
## Ausführungsfolge
| Phase | Pflichtabnahmen | Startbedingung / Umfang |
|---|---|---|
| A Zugang | M01, M02 | Auth-Preflight mit drei Konten und echte Anmeldung/Kontowechsel |
| B Kleine Lese-Lastprobe | M14 (Teilnachweis) | bestandener Preflight, noch frische Fixtures; 30s/5 RPS, kein Produktionsziel |
| C Rechte und Moderation | M03, M04, M05, M09, M08 | getrennte Moderationskonfiguration, kontrollierter Schreibtest, zwei Geräte und drittes Kontrollkonto, echte Admin-MFA |
| D Produkt und Qualität | M06, M07, M10, M11, M12, M13 | installierbare Testversion, reale Geräte/Netze, erwachsene Testpersonen, Quellen und Barrierefreiheit |
| E Datenschutz und Betrieb | M15, M16, M17, M18, M14 (Rest) | fachlich bestätigter Export-/Löschumfang, isolierter Restore, Alarmempfang, Betreiberübungen, repräsentative Last inkl. gesonderter Schreiblast |
| F Freigabe | M20, M19 | Fach-/Store-Prüfung, alle Pflichtbelege auf konkreter Baseline, offene kritische Risiken geschlossen, ausdrücklich bestätigte Entscheidung |

## Vollständige Prüfliste (aus ACCEPTANCE.json)
- [ ] **M01 – App-Login und Kontowechsel** (iOS und Android)
- [ ] **M02 – Verifizierung und Sperrstatus** (Staging/API + Geräte)
- [ ] **M03 – Drei-Konten-Abnahme** (Staging HTTP + iOS/Android)
- [ ] **M04 – Fotos und Blockierung** (Staging HTTP + Geräte)
- [ ] **M05 – Upload- und Schreibrechte** (Staging HTTP + Geräte)
- [ ] **M06 – Basar-Journey** (iOS und Android + Staging)
- [ ] **M07 – Produkt-Funktionsjourneys** (iOS und Android)
- [ ] **M08 – Admin- und MFA-Abnahme** (Staging Admin-Web)
- [ ] **M09 – Moderations- und KI-Fehlerpfad** (Staging HTTP)
- [ ] **M10 – Netzwerk und Wiederanlauf** (iOS und Android)
- [ ] **M11 – Online-Karte und TV** (iOS und Android mit Netz)
- [ ] **M12 – Quellenprüfung** (Redaktion)
- [ ] **M13 – Barrierefreiheit und echte Nutzer** (Geräte + mindestens fünf freiwillige erwachsene Testpersonen)
- [ ] **M14 – Last- und Kapazitätsnachweis** (Staging)
- [ ] **M15 – Betroffenenrechte** (Staging + Betreiber)
- [ ] **M16 – Backup/Restore/Versionsrückkehr** (Isolierte Wiederherstellungsumgebung)
- [ ] **M17 – Alarm und Betriebsstatus** (Betreiber + Staging)
- [ ] **M18 – Wartung, Lieferanten und Stilllegung** (Betreiber)
- [ ] **M19 – Release-Evidenz und Risikoentscheidung** (Betreiber + Reviewer)
- [ ] **M20 – Store, Recht und Kinderschutz** (Betreiber + fachlicher Reviewer)
Maßgeblich bleiben die aktuellen Soll-/Ist-Kriterien und Verfahren in ACCEPTANCE.json, nicht die Kurzliste. Kein Häkchen ohne dokumentierten tatsächlichen Test.

## Protokollvorlage je Test (geschützt ausfüllen)
Test-ID / FF-Anforderungs-ID / Datum / Reviewer / App-SHA / Admin-SHA / Backend-Baseline / Artefaktversion und Plattform / synthetischer Fixture-Umfang / Soll / tatsächliches Ist / Ergebnis PASS, FAIL oder BLOCKED / geschützter Nachweis / Fehler- und Wiederholungsbedarf. Kein PASS bei fehlendem oder nur synthetischem Nachweis einer geforderten Live-Prüfung. Bei Änderungen der Baseline betroffene Nachweise erneut bewerten. RELEASE.json bleibt NO_GO, bis die verbindlichen Kriterien tatsächlich vorliegen.

## Organisatorisch weiterhin offen
Vollständigen Normtext rechtmäßig beschaffen und anwendbare Anforderungen mit Belegen abgleichen, zuständige Personen/Verträge/Datenschutz-/Store-Entscheidungen bestätigen und gegebenenfalls unabhängiges Konformitätsbewertungsverfahren klären. Nicht mit einem normalen App-Build gleichsetzen.

## Buildnachweis und Qualitätsziel

Der manuelle Preview-Workflow erzeugt `build-evidence.json` neben der APK/IPA. Der Nachweis verbindet die Datei per SHA-256 mit der EAS-Build-ID und dem EAS-Quellcommit. Der Quellcommit muss zum Workflow-Checkout passen. Erfasste Supabase-Hosts sind Hinweise aus dem eingebetteten Bundle. Bei leerer Liste ist das Ziel daraus nicht bestimmbar. Der tatsächlich getestete Backendstand wird für die Abnahme separat anhand von Migrationsstand und Edge-Versionen dokumentiert. Das Feld `backendDeployment` bleibt im automatisch erzeugten Nachweis leer.

Vorschlag für ein messbares Qualitätsziel zur Bestätigung durch die Leitung: Alle internen Geräteabnahmen dokumentieren die Build-ID, den Backendstand, das erwartete Verhalten und das beobachtete Ergebnis. Die Quote vollständiger Protokolle wird pro Prüfrunde aus den ausgeführten Szenarien ermittelt. Zielwert 100 Prozent. Offene Abnahmen und NO_GO bleiben erkennbar.

Die isolierte Supabase-Wiederherstellung bleibt ein separater praktischer Nachweis nach BACKUP-VERIFICATION.md. Das bestehende PostgreSQL-Labor deckt einen Teil der Wiederherstellung ab.

## Aktuelle Arbeitsliste erzeugen

Vor jeder Prüfrunde im Projektverzeichnis `node scripts/check-lifecycle.mjs --pretest` ausführen. Die Markdown-Ausgabe zeigt den Stand aus RELEASE.json, die Schritte und Soll-Ergebnisse aus ACCEPTANCE.json sowie die offenen kritischen Risiken aus RISKS.json. Die Nummerierung dient zum Nachschlagen. Für die Durchführung gilt die Phasenfolge oben, insbesondere die Aufteilung von M14.

Ein als bestanden eingetragener Fall mit abweichendem Prüfstand oder fehlenden Prüfangaben zählt als unvollständig bestätigt. Fehlgeschlagene Fälle bleiben auch bei fehlenden Belegen als solche sichtbar. Externe Links werden nur formal geprüft. Inhalte, Erreichbarkeit und Zuordnung zum tatsächlichen Build müssen die Prüfer bestätigen. Das Kommando ändert keine Dateien und startet keine Tests gegen Staging. Ein erfolgreicher Programmlauf bedeutet nur, dass die Liste erzeugt wurde.


## Prüfkandidat vom 23.12.2026

Die Änderungen sind zunächst Quellstand. Keine SQL-Datei ungeprüft über einen vorhandenen MFA-Stand spielen. Vor der Abnahme die geänderten Funktionen mit der installierten Definition abgleichen und die MFA-Prüfung erhalten. Ein unabhängiger Moderator muss für die Freigabe eigener Angebote oder Fotos des ersten Moderators verfügbar sein.

1. Im manuellen Workflow „Staging authentication preflight“ mit dem geprüften Branch und `CONFIG_ONLY` beginnen. Dies prüft die Eingaben ohne Supabase-Anmeldung. Der öffentliche Schlüssel muss dem Profil `mfa-staging` in eas.json entsprechen. Bei Rotation beide Konfigurationen abgleichen. Konto C verwendet vorrangig das gesonderte Secret. Erst nach echter Anmeldung und erfolgreichem Lesetest mit `SYNTHETIC_LOGIN_READ_ONLY` ist die Isolation teilweise belegt.
2. Bei M04/M08 eigenes Foto und bei M06/M08 eigenes Inserat zur manuellen Freigabe vorlegen. Erwartet wird eine Ablehnung ohne Statusänderung. Bei einem zweiten berechtigten Moderator muss die reguläre Freigabe mit Prüfprotokoll möglich sein. Zusätzlich Kontowechsel während des Ladens und nach Abmeldung auf beiden Plattformen prüfen.
3. Bei M15 zwei verschiedene Anträge nacheinander öffnen. Die erste Ansicht muss sofort leer werden. Löschung separat mit synthetischen Konten, Nachkontrolle beider Speicherbereiche und Kontrolle fremder Daten protokollieren. Für M16 einen isolierten Restore einschließlich beider Bildspeicher durchführen.
4. Im M20-Eintrag von RELEASE.json die Felder `deletionUrl` (öffentliche HTTPS-Seite), `storeReviewEvidence` und `supplierReviewEvidence` (Belegverweise) ergänzen. Die automatische Prüfung bewertet nur die Form. Die Löschanfrage ohne installierte App durchführen, in der App den Weg bis zur Bestätigung prüfen und Bearbeitungszeit sowie Abschlussmitteilung dokumentieren. Store-Angaben mit Datenflüssen und Anbieterregister abgleichen. Siehe [Google Play](https://support.google.com/googleplay/android-developer/answer/13327111) und [Apple](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion).

## Android-Pilot vom 27.12.2026

**Die bisherigen Zugangsdaten nicht an die Testgruppe verteilen.** Bei der Bestandsaufnahme hatte eines der beiden sichtbaren Beta-Konten gleichzeitig die einzige aktive Owner-Rolle. Diesen Zugang intern behalten. Vor der Gruppenrunde die Selbstregistrierung im Staging-Projekt ausschalten, den Owner mit MFA absichern und ein separates sichtbares Mitgliedskonto ohne Verwaltungsrechte bereitstellen. Für den Isolationstest zwei sichtbare und ein verborgenes synthetisches Mitglied ohne Teamrolle verwenden. Zugangsdaten ausschließlich im geschützten Testsystem pflegen. Bei mehr Personen zusätzliche getrennte Konten vorsehen.

Die drei Live-Prüfskripte prüfen vor dem Login die Einladungseinstellung und nach dem Login die Rolle über ff_staging_member_eligible. Die Prüfung gilt für die Testskripte und ersetzt keine Konfiguration des Anmeldediensts. CONFIG_ONLY bleibt rein lokal. Die neue SQL-Funktion ist nur für Staging bestimmt. Die Moderationsfunktionen für Text und Foto laufen dort als Version 5. Die beiden manuellen Freigabefunktionen wurden mit dem Stand im MFA-Skript abgeglichen.

Die Demo ist ein separater Build mit lokalem Beispielprofil und gesperrtem Internetzugriff. Für die Bedienungsprobe eignen sich die Tour, die Suche nach Kinderjeans, der Kindergeld-Ratgeber, die Menüsuche und große Schrift. Keine persönlichen Daten eingeben. Schreibvorgänge, echte Nachrichten, Online-Karte und Videowiedergabe sind nicht Gegenstand der Demo. Die Testversion mit Login ist bis zur Abnahme nur für interne Betreuung vorgesehen. Beide Pilot-Signaturen werden pro Build neu erzeugt. Eine spätere Neuinstallation kann eine Deinstallation und damit den Verlust lokaler Testdaten erfordern.
