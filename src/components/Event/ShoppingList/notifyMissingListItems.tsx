/**
 * Hinweis-Dialog nach dem Erstellen oder Aktualisieren einer Einkaufs- oder
 * Materialliste, wenn Produkte oder Materialien aus Rezepten oder dem
 * Menüplan fehlen.
 */
import React from "react";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import * as TEXT from "../../../constants/text";
import {captureUnexpectedError} from "../../../utils/errorUtils";
import {DatabaseService} from "../../Database/DatabaseService";
import {DeactivatedItem} from "../../Product/Matching/productMatching.types";
import {DeactivatedMaterial, MaterialType} from "../../Material/material.types";
import {DialogType, useCustomDialog} from "../../Shared/customDialogContext";
import {
  ActiveListItems,
  describeMissingListItems,
  MissingListItemsDescription,
} from "./describeMissingListItems";
import {ItemType} from "./shoppingList.class";
import {MissingListItem, MissingListKind} from "./missingListItems";

/** Funktion, die den globalen Dialog öffnet (aus `useCustomDialog`). */
type CustomDialogFunction = ReturnType<typeof useCustomDialog>["customDialog"];

/** Deaktivierte Einträge; Materialien mit Typ, um sie der Liste zuzuordnen. */
type LoadedDeactivatedItems = {
  /** Deaktivierte Produkte. */
  products: DeactivatedItem[];
  /** Deaktivierte Materialien mit Typ. */
  materials: DeactivatedMaterial[];
};

/** Materialtyp, der in die jeweilige Liste gehört. */
const MATERIAL_TYPE_OF_LIST: Record<MissingListKind, MaterialType> = {
  shoppingList: MaterialType.consumable,
  materialList: MaterialType.usage,
};

/**
 * Eingaben für `notifyMissingListItems`.
 *
 * @property missingItems - Fehlende Einträge aus der Listengenerierung.
 * @property activeItems - Geladene, aktive Produkte und Materialien.
 * @property database - Für die deaktivierten Einträge mit Grund und Ersatz.
 * @property customDialog - Öffnet den globalen Dialog.
 * @property listKind - Liste, für die der Hinweis erscheint.
 */
export type NotifyMissingListItemsProps = {
  missingItems: MissingListItem[];
  activeItems: ActiveListItems;
  database: DatabaseService;
  customDialog: CustomDialogFunction;
  listKind: MissingListKind;
};

/**
 * Zeigt, welche Produkte und Materialien nicht in die Liste kamen, mit Grund
 * und Ersatz, falls sie deaktiviert sind. Ohne fehlende Einträge passiert
 * nichts, auch keine Abfrage.
 *
 * Ein fehlendes Material könnte in beide Listen gehören. Ist es deaktiviert,
 * zeigt sein Typ, ob es in diese Liste gehört; sonst fehlt es nicht und wird
 * nicht genannt. Den Typ eines neu angelegten Materials kennt die App nicht,
 * es erscheint darum in beiden Listen.
 *
 * Kann der Stand nicht geladen werden, erscheint der Hinweis trotzdem, nur
 * ohne Grund; der Fehler geht an Sentry.
 *
 * @param params - Siehe `NotifyMissingListItemsProps`.
 * @returns Sobald der Dialog geschlossen ist.
 * @example
 * await notifyMissingListItems({missingItems, activeItems: {products, materials},
 *   database, customDialog, listKind: "materialList"});
 */
export const notifyMissingListItems = async ({
  missingItems,
  activeItems,
  database,
  customDialog,
  listKind,
}: NotifyMissingListItemsProps): Promise<void> => {
  if (missingItems.length === 0) return;

  const deactivatedItems = await loadDeactivatedItems(database, missingItems);
  const itemsOfList = missingItems.filter((missingItem) =>
    belongsToList(missingItem, deactivatedItems, listKind),
  );
  if (itemsOfList.length === 0) return;

  const description = describeMissingListItems({
    missingItems: itemsOfList,
    deactivatedItems,
    activeItems,
    listKind,
  });

  await customDialog({
    dialogType: DialogType.Confirm,
    title: TEXT.MISSING_LIST_ITEMS_TITLE,
    text: (
      <MissingListItemsText
        intro={TEXT.MISSING_LIST_ITEMS_INTRO(listKind)}
        description={description}
      />
    ),
    buttonTextConfirm: TEXT.CLOSE,
    hideCancel: true,
  });
};

/**
 * Prüft, ob ein fehlender Eintrag in diese Liste gehört. Produkte und
 * Materialien mit unbekanntem Typ gehören dazu; ein deaktiviertes Material
 * nur, wenn sein Typ zur Liste passt.
 *
 * @returns `true`, wenn der Eintrag im Hinweis erscheinen soll.
 */
const belongsToList = (
  missingItem: MissingListItem,
  deactivatedItems: LoadedDeactivatedItems | null,
  listKind: MissingListKind,
): boolean => {
  if (missingItem.itemType !== ItemType.material) return true;
  const deactivatedMaterial = deactivatedItems?.materials.find(
    (material) => material.uid === missingItem.uid,
  );
  if (!deactivatedMaterial) return true;
  return deactivatedMaterial.type === MATERIAL_TYPE_OF_LIST[listKind];
};

/**
 * Lädt die deaktivierten Einträge der Arten, die fehlen.
 *
 * @returns Deaktivierte Produkte und Materialien; `null` bei einem Fehler.
 */
const loadDeactivatedItems = async (
  database: DatabaseService,
  missingItems: MissingListItem[],
): Promise<LoadedDeactivatedItems | null> => {
  const hasType = (itemType: ItemType) =>
    missingItems.some((missingItem) => missingItem.itemType === itemType);
  try {
    const [products, materials] = await Promise.all([
      hasType(ItemType.food) ? database.products.getDeactivatedProducts() : [],
      hasType(ItemType.material)
        ? database.materials.getDeactivatedMaterials()
        : [],
    ]);
    return {products, materials};
  } catch (error) {
    captureUnexpectedError(error, {missingItemCount: missingItems.length});
    return null;
  }
};

/**
 * Inhalt des Dialogs: Einleitung, eine Zeile je Eintrag, nächster Schritt.
 *
 * @param intro - Einleitung, passend zur Liste.
 * @param description - Aufbereitete Zeilen aus `describeMissingListItems`.
 */
const MissingListItemsText = ({
  intro,
  description,
}: {
  intro: string;
  description: MissingListItemsDescription;
}) => (
  <Stack spacing={1}>
    <Typography variant="body2">{intro}</Typography>
    <List dense disablePadding>
      {description.lines.map((line) => (
        <ListItem key={line.key} disableGutters>
          <ListItemText
            primary={`«${line.name}»`}
            secondary={[line.sources, line.status].filter(Boolean).join(". ")}
          />
        </ListItem>
      ))}
    </List>
    <Typography variant="body2">{description.nextStep}</Typography>
  </Stack>
);
