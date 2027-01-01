/**
 * Formatierung der Zahlen auf der Seite «Produkterkennung».
 */

/** Ersatz für einen Anteil ohne Grundlage (keine Vorgänge). */
export const NO_SHARE = "–";

/**
 * Formatiert einen Anteil als ganze Prozent.
 *
 * @param share Anteil 0..1 aus `shareOf`; `null` ohne Grundlage.
 * @returns Zum Beispiel «25 %»; «–» ohne Grundlage.
 * @example
 * formatShare(0.254) // "25 %"
 */
export const formatShare = (share: number | null): string =>
  share === null ? NO_SHARE : `${Math.round(share * 100)} %`;

/**
 * Formatiert Bytes als Megabytes mit einer Nachkommastelle.
 *
 * @param bytes Grösse in Bytes.
 * @returns Zum Beispiel «2.5 MB».
 * @example
 * formatMegabytes(2_500_000) // "2.5 MB"
 */
export const formatMegabytes = (bytes: number): string =>
  `${(bytes / 1_000_000).toFixed(1)} MB`;
