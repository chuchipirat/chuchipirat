/**
 * Aliasse im Dialog «Wortliste und Synonyme»: laden, von Hand hinzufügen,
 * löschen. Jede Änderung wird sofort gespeichert (kein Entwurf).
 */
import {useEffect, useState} from "react";
import {useDatabase} from "../../Database/DatabaseContext";
import {ItemAliasDomain} from "../../Database/Repository/ItemAliasRepository";
import {Material} from "../../Material/material.types";
import {AuthUser} from "../../Session/authUser.class";
import {ItemAliasSource} from "../Matching/productMatching.types";
import {Product} from "../product.types";
import {captureUnexpectedError} from "../../../utils/errorUtils";
import {AliasProblem, findAliasProblem} from "./aliasValidation";

/** Fehlercode der DB, wenn der Name schon vergeben ist. */
const NAME_TAKEN_CODE = "23505";

/** Rückgabe von `useItemAliases`. */
export type UseItemAliasesReturn = {
  /** Alle Aliasse beider Listen. */
  aliases: ItemAliasDomain[];
  /** Materialien, um die Ziele der Material-Aliasse zu benennen. */
  materials: Material[];
  /** `true`, solange geladen wird. */
  isLoading: boolean;
  /** `true`, wenn die Aliasse nicht geladen werden konnten. */
  hasLoadError: boolean;
  /** `true`, wenn das letzte Speichern aus anderem Grund scheiterte. */
  hasSaveError: boolean;
  /** Legt einen Produkt-Alias an; liefert das Problem oder `null`. */
  addAlias: (
    name: string,
    productUid: string | null,
  ) => Promise<AliasProblem | null>;
  /** Löscht einen Alias. */
  deleteAlias: (aliasUid: string) => Promise<void>;
};

/**
 * Lädt Aliasse und Materialien beim Einhängen (der Dialog wird nur offen
 * gerendert) und führt Hinzufügen und Löschen sofort aus.
 *
 * Die Prüfung vor dem Speichern deckt die Regeln der DB ab; lehnt die DB
 * trotzdem ab (`23505`, z.B. gleichzeitig von jemand anderem angelegt), gilt
 * das als «gibt es schon».
 *
 * @param products Produkte der Seite (Ziele und aktive Namen).
 * @param authUser Angemeldete Person.
 * @returns Siehe `UseItemAliasesReturn`.
 */
export const useItemAliases = (
  products: Product[],
  authUser: AuthUser | null,
): UseItemAliasesReturn => {
  const database = useDatabase();
  const [aliases, setAliases] = useState<ItemAliasDomain[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadError, setHasLoadError] = useState(false);
  const [hasSaveError, setHasSaveError] = useState(false);

  useEffect(() => {
    Promise.all([
      database.itemAliases.getAllAliases(),
      database.materials.getAllMaterials(false),
    ])
      .then(([loadedAliases, loadedMaterials]) => {
        setAliases(loadedAliases);
        setMaterials(loadedMaterials);
      })
      .catch((error) => {
        captureUnexpectedError(error, {context: "Aliasse laden"});
        setHasLoadError(true);
      })
      .finally(() => setIsLoading(false));
  }, [database]);

  const addAlias = async (
    name: string,
    productUid: string | null,
  ): Promise<AliasProblem | null> => {
    const problem = findAliasProblem({
      name,
      targetUid: productUid,
      aliasNames: aliases
        .filter((alias) => alias.itemType === "product")
        .map((alias) => alias.name),
      products,
    });
    if (problem !== null || productUid === null || authUser === null) {
      return problem;
    }

    setHasSaveError(false);
    try {
      const saved = await database.itemAliases.insertAlias(
        {
          itemType: "product",
          itemUid: productUid,
          name: name.trim(),
          source: ItemAliasSource.MANUAL,
        },
        authUser,
      );
      setAliases((current) => [...current, saved]);
      return null;
    } catch (error) {
      if ((error as {code?: string})?.code === NAME_TAKEN_CODE) {
        return AliasProblem.ALREADY_ALIAS;
      }
      captureUnexpectedError(error, {context: "Alias anlegen"});
      setHasSaveError(true);
      return null;
    }
  };

  const deleteAlias = async (aliasUid: string) => {
    setHasSaveError(false);
    try {
      await database.itemAliases.deleteAlias(aliasUid);
      setAliases((current) =>
        current.filter((alias) => alias.uid !== aliasUid),
      );
    } catch (error) {
      captureUnexpectedError(error, {context: "Alias löschen"});
      setHasSaveError(true);
    }
  };

  return {
    aliases,
    materials,
    isLoading,
    hasLoadError,
    hasSaveError,
    addAlias,
    deleteAlias,
  };
};
