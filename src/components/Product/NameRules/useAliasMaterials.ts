/**
 * Materialien für den Tab «Aliasse»: Ziele zur Auswahl und Namen der Ziele
 * in der Liste.
 */
import {useEffect, useState} from "react";

import {useDatabase} from "../../Database/DatabaseContext";
import {Material} from "../../Material/material.types";
import {captureUnexpectedError} from "../../../utils/errorUtils";

/** Rückgabe von `useAliasMaterials`. */
export type UseAliasMaterialsReturn = {
  /** Alle Materialien, auch deaktivierte; leer bis geladen oder nach einem Fehler. */
  materials: Material[];
  /** `true`, wenn die Materialien nicht geladen werden konnten. */
  hasLoadError: boolean;
};

/**
 * Lädt die Materialien einmal beim Einhängen.
 *
 * Deaktivierte gehören dazu, weil auch ihre Aliasse in der Liste ein Ziel
 * brauchen. Ein Fehler sperrt den Tab nicht: Produkt-Aliasse bleiben
 * bearbeitbar, Material-Aliasse zeigen kein Ziel.
 *
 * @returns Siehe `UseAliasMaterialsReturn`.
 * @example
 * const {materials, hasLoadError} = useAliasMaterials();
 */
export const useAliasMaterials = (): UseAliasMaterialsReturn => {
  const database = useDatabase();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [hasLoadError, setHasLoadError] = useState(false);

  useEffect(() => {
    database.materials
      .getAllMaterials(false)
      .then(setMaterials)
      .catch((error) => {
        captureUnexpectedError(error, {
          context: "Materialien für Aliasse laden",
        });
        setHasLoadError(true);
      });
  }, [database]);

  return {materials, hasLoadError};
};
