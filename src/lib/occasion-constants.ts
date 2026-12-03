// Eigene Datei (kein "use server"), weil Next.js aus eine "use server"-Datei
// nur async-Funktionen exportieren laesst - src/app/actions/occasions.ts
// kann diesen Namen also nicht selbst exportieren (siehe Task 6: npm run
// build schlug mit "A 'use server' file can only export async functions"
// fehl, weil sowohl occasions.ts selbst als auch seine Importer - u. a.
// convert-past-gifts.ts, dashboard/page.tsx - SYSTEM_OCCASION_NAMES als
// Wert brauchen).
//
// Namen, die der Registrierungs-Trigger automatisch anlegt (siehe initiale
// Migration) und die deshalb ihre eigene, feste Datums-Logik behalten
// (Weihnachten: fest 24.12.; Geburtstag: people.birthday_day/month) - nicht
// über die Occasion-Actions umbenennbar/bearbeitbar.
export const SYSTEM_OCCASION_NAMES = ["Weihnachten", "Geburtstag"] as const;
