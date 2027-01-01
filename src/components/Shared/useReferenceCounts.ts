import {useCallback, useEffect, useRef, useState} from "react";
import {useDatabase} from "../Database/DatabaseContext";
import {captureUnexpectedError} from "../../utils/errorUtils";

/**
 * Stand der Anzahl Referenzen eines Produkts oder Materials.
 *
 * - `loading`: Die Abfrage läuft noch.
 * - `loaded`: `count` enthält die Anzahl Fundstellen.
 * - `failed`: Die Abfrage ist gescheitert, die Anzahl ist unbekannt.
 */
export type ReferenceCount =
  {status: "loading"} | {status: "loaded"; count: number} | {status: "failed"};

/** Art der Einträge, deren Referenzen gezählt werden. */
export type ReferenceItemType = "product" | "material";

/** Stand, solange für eine UID noch kein Ergebnis da ist. */
const REFERENCE_COUNT_LOADING: ReferenceCount = {status: "loading"};

/** Trennzeichen für die UIDs in der Effect-Abhängigkeit. */
const UID_SEPARATOR = "|";

/**
 * Lädt für mehrere Produkte oder Materialien, an wie vielen Stellen sie
 * verwendet werden (Rezepte, Menüplan, Listen).
 *
 * Jede UID wird nur einmal abgefragt und das Ergebnis gemerkt. Tauscht der
 * Merge-Dialog Quelle und Ziel, stehen beide Zahlen darum sofort bereit.
 * Fehler gehen an Sentry, ausser erwartbare Netz- und Sitzungsfehler.
 *
 * @param itemUids - UIDs der Einträge; leere Werte werden übersprungen.
 * @param itemType - `product` oder `material`.
 * @returns Funktion, die zu einer UID den aktuellen Stand liefert.
 * @example
 * const getReferenceCount = useReferenceCounts([sourceUid, targetUid], "product");
 * getReferenceCount(sourceUid); // {status: "loading"}
 */
export function useReferenceCounts(
  itemUids: string[],
  itemType: ReferenceItemType,
): (itemUid: string) => ReferenceCount {
  const database = useDatabase();
  const [referenceCounts, setReferenceCounts] = useState<
    Record<string, ReferenceCount>
  >({});
  // Ref statt State: verhindert doppelte Abfragen auch beim zweiten
  // Effect-Durchlauf im StrictMode, ohne ein weiteres Rendern auszulösen.
  const requestedUids = useRef(new Set<string>());
  const uidsKey = itemUids.join(UID_SEPARATOR);

  useEffect(() => {
    const storeCount = (itemUid: string, referenceCount: ReferenceCount) =>
      setReferenceCounts((previous) => ({
        ...previous,
        [itemUid]: referenceCount,
      }));

    uidsKey
      .split(UID_SEPARATOR)
      .filter((itemUid) => itemUid && !requestedUids.current.has(itemUid))
      .forEach((itemUid) => {
        requestedUids.current.add(itemUid);
        database.adminOps
          .whereUsed(itemUid, itemType)
          .then((entries) =>
            storeCount(itemUid, {status: "loaded", count: entries.length}),
          )
          .catch((error: unknown) => {
            captureUnexpectedError(error, {itemUid, itemType});
            storeCount(itemUid, {status: "failed"});
          });
      });
  }, [database, itemType, uidsKey]);

  return useCallback(
    (itemUid: string) => referenceCounts[itemUid] ?? REFERENCE_COUNT_LOADING,
    [referenceCounts],
  );
}
