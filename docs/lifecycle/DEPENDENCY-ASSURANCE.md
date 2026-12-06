# Abhängigkeiten und reproduzierbare Freigabe (FF-MGMT-002 / R12 / M19)
Stand 06.12.2026. **Offen, kein Schwachstellen-Fix oder vollständiger reproduzierbarer Build nachgewiesen.**

## Beobachtung
Native CI 47628179563: npm ci meldete 6 Funde (1 kritisch, 4 mittel, 1 niedrig). Nach automatischer Expo-Reparatur 5 Funde (1 kritisch, 4 mittel). Das sind npm-Audit-Meldungen, keine bestätigten Angriffswege. Paketkompatibilität: Expo, expo-file-system, expo-notifications wurden während CI aktualisiert. Die vorhandene Native CI bleibt vorläufig ein Entwicklungs-/Kompatibilitätslauf, keine unveränderte Release-Baseline.

## Neue automatisierte Kontrolle
- dependency-assurance.yml läuft bei main-Push, Pull Request und manuell. Zwei Audit-Sichten auf den vorhandenen npm-Lockfile (einschließlich dev und ohne dev); kein npm audit fix, keine Änderung an Manifest/Lockfile, keine Secrets oder produktiven Dienste. Audit-Ausgabe einschließlich mittlerer/niedriger Befunde sichtbar. Schwelle high; hohe/kritische Funde oder fehlgeschlagener Abruf blockieren die Prüfung.
- Separater npm-ci-/Expo-Check ohne --fix. Abweichung oder Änderung von package.json/package-lock.json blockiert. Dies prüft die Lockfile-/Expo-Kompatibilität, nicht die Bit-Reproduzierbarkeit eines Builds.
- Manuelles Release-Gate verlangt erfolgreiche Native CI UND Dependency-Assurance für exakt den freizugebenden mobilen SHA. Keine Store-Sperre außerhalb dieses Workflows. Alte GO-Nachweise würden den neuen Test nicht ersetzen.
- Audit-Quellen: https://docs.npmjs.com/cli/v10/commands/npm-audit/ und https://docs.expo.dev/more/expo-cli/ . npm audit sendet Abhängigkeitsdaten an die Registry; keine Zugangsdaten oder privaten Konten in der Prüfung.

## Auswertung und Behebung
Je Fund Advisory-ID/URL, Paket und tatsächlich aufgelöste Version, direkte/transitive Abhängigkeit, betroffene Laufzeit/Build-Werkzeug, Anwendbarkeit, Patch und Prüfergebnis dokumentieren. Sicherheitsfix einzeln auf kompatible Version aktualisieren, Manifest und Lockfile gemeinsam versionieren, ohne erzwungenes Major-Upgrade. npm ci, Expo-Check, erneutes Audit und echte Funktionsprüfungen. Kein Freigabe-Override durch Herabsetzung der Schwelle oder Weglassen betroffener Pakete. Restliche Befunde müssen im Risikoregister bewertet werden.
Anschließend Native- und EAS-Build ohne automatische Reparatur anhand eines fixierten Paketbestands und konkreter Toolchain prüfen. Admin-Web separat, Edge-Deno-Abhängigkeiten, native Android/iOS-Bibliotheken und externe Dienste separat inventarisieren; npm-Audit deckt diese nicht vollständig ab. Noch kein unabhängiger Penetrationstest oder Lizenznachweis.

## Ergebnis
Bis zu konkreten Advisories, erfolgreichen Tests, vollständiger Bewertung und Betreiberprüfung bleibt R12/M19 offen. Keine Freigabeentscheidung geändert.

## Nachtrag – SDK-Paketstand
Isolierte npm-Auflösung, Installation und Expo-Prüfung in Run 47630576032 erfolgreich. Drei direkte Versionen exakt festgelegt, 66 semantische Lockfile-Einträge betroffen. Native CI verwendet nun ausschließlich den gespeicherten Lockfile-Stand und prüft Paketmanifest/Lockfile auf unveränderten Inhalt. Vier mittlere Funde verbleiben; Build- und Geräteabnahme sowie Admin-/Edge-Inventar bleiben offen.

## Nachtrag – Admin und Terser
Mobile Native CI 47630684595 und Dependency Assurance 47630684590 erfolgreich. Admin bfc43319764e3c85d6354c3fbea06eed502f7196 mit geprüftem Lockfile und npm ci; Audit 47630732361 und Build 47630732413 erfolgreich. Terser 5.51.4 (GHSA-6jpm-p5cq-9q44) einzeln aufgelöst, Vorschau 47630806448 mit drei moderaten Restfunden. minimatch 10.2.6 über @expo/fingerprint; npm schlägt erzwungenes inkompatibles Expo-52-Downgrade vor, nicht übernommen. Restbefunde nicht ignorieren: kompatiblen Upstream-Patch prüfen, Verwendung und Erreichbarkeit bewerten, Freigabe-Nachweis aktualisieren. Keine Behauptung vollständiger Schwachstellenfreiheit.
