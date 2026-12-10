/**
 * Speichern der Admin-Raster mit Rückfrage «Alte Namen als Alias behalten?».
 */
import {useState} from "react";
import {useDatabase} from "../../Database/DatabaseContext";
import {AuthUser} from "../../Session/authUser.class";
import {ItemAliasSource, MatchSource} from "../Matching/productMatching.types";
import {captureUnexpectedError} from "../../../utils/errorUtils";
import {findRenames, Rename} from "./findRenames";

/** Fehlercode der DB, wenn der Name schon vergeben ist (aktiver Name oder Alias). */
const NAME_TAKEN_CODE = "23505";

/** Eingaben von `useRenameConfirmation`. */
export type UseRenameConfirmationParams = {
  /** Liste der Seite. */
  itemType: MatchSource;
  /** Angemeldete Person, für das Repository. */
  authUser: AuthUser | null;
  /** Stand beim Start des Bearbeitens. */
  getSnapshot: () => {uid: string; name: string}[];
  /** Geänderte Einträge, wie sie gespeichert werden. */
  getChangedItems: () => {uid: string; name: string}[];
  /** Speichert die Änderungen; `true`, wenn es geklappt hat. */
  saveChanges: () => Promise<boolean>;
  /** Meldet alte Namen, die nicht Alias werden konnten (Name vergeben). */
  onAliasesSkipped: (oldNames: string[]) => void;
};

/** Rückgabe von `useRenameConfirmation`. */
export type UseRenameConfirmationReturn = {
  /** Umbenennungen, zu denen gerade gefragt wird; leer ohne Rückfrage. */
  pendingRenames: Rename[];
  /** «Speichern» im Raster: ohne Umbenennung direkt, sonst erst fragen. */
  requestSave: () => Promise<void>;
  /** Rückfrage bestätigt: speichern, dann Aliasse für die behaltenen Namen. */
  confirm: (keepUids: string[]) => Promise<void>;
  /** Rückfrage abgebrochen: nichts speichern, weiter bearbeiten. */
  cancel: () => void;
};

/**
 * Fragt beim Speichern, ob alte Namen umbenannter Einträge als Alias bleiben.
 *
 * Die Aliasse entstehen erst nach erfolgreichem Speichern. Ein alter Name,
 * den die DB ablehnt (schon ein aktiver Name oder Alias), bricht nichts ab
 * und wird gemeldet; andere Fehler gehen zusätzlich an Sentry.
 *
 * @param params Siehe `UseRenameConfirmationParams`.
 * @returns Offene Umbenennungen und die drei Aktionen.
 * @example
 * const renameConfirmation = useRenameConfirmation({itemType: "product", authUser,
 *   getSnapshot, getChangedItems, saveChanges: onSave, onAliasesSkipped});
 */
export const useRenameConfirmation = ({
  itemType,
  authUser,
  getSnapshot,
  getChangedItems,
  saveChanges,
  onAliasesSkipped,
}: UseRenameConfirmationParams): UseRenameConfirmationReturn => {
  const database = useDatabase();
  const [pendingRenames, setPendingRenames] = useState<Rename[]>([]);

  const requestSave = async () => {
    const renames = findRenames(getSnapshot(), getChangedItems());
    if (renames.length === 0) {
      await saveChanges();
      return;
    }
    setPendingRenames(renames);
  };

  /** Legt einen Alias an; liefert den alten Namen, wenn er nicht ging. */
  const keepOldName = async (rename: Rename): Promise<string | null> => {
    if (authUser === null) return rename.oldName;
    try {
      await database.itemAliases.insertAlias(
        {
          itemType,
          itemUid: rename.uid,
          name: rename.oldName,
          source: ItemAliasSource.RENAME,
        },
        authUser,
      );
      return null;
    } catch (error) {
      if ((error as {code?: string})?.code !== NAME_TAKEN_CODE) {
        captureUnexpectedError(error, {context: "Alias beim Umbenennen"});
      }
      return rename.oldName;
    }
  };

  const confirm = async (keepUids: string[]) => {
    const renames = pendingRenames;
    setPendingRenames([]);

    const saved = await saveChanges();
    if (!saved) return;

    const kept = renames.filter((rename) => keepUids.includes(rename.uid));
    const skipped = (await Promise.all(kept.map(keepOldName))).filter(
      (oldName): oldName is string => oldName !== null,
    );
    if (skipped.length === 0) onAliasesSkipped(skipped);
  };

  const cancel = () => setPendingRenames([]);

  return {pendingRenames, requestSave, confirm, cancel};
};
