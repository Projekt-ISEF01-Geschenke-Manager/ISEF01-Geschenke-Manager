// Macht einen beliebigen Text ungefaehrlich, bevor er in selbst gebautes
// HTML eingesetzt wird (HTML-Export der Gesamtliste, A11). React erledigt
// das in .tsx-Dateien automatisch - sobald HTML aber als Text
// zusammengebaut wird, muss es hier passieren. Sonst koennte z. B. ein
// Titel wie "<script>..." beim Oeffnen der Datei als Code laufen (XSS, QA5).
// "&" muss zuerst ersetzt werden, sonst wuerde aus "&lt;" spaeter "&amp;lt;".
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
