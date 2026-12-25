/**
 * Hinweis-Dialog nach dem Erstellen oder Aktualisieren einer Einkaufsliste,
 * wenn Produkte oder Materialien aus Rezepten oder dem Menüplan fehlen.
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
import {DeactivatedItems} from "../../Product/NameRules/toMatchCandidates";
import {DialogType, useCustomDialog} from "../../Shared/customDialogContext";
import {
  ActiveListItems,
  describeMissingListItems,
  MissingListItemsDescription,
} from "./describeMissingListItems";
import {ItemType, MissingListItem} from "./shoppingList.class";

/** Funktion, die den globalen Dialog öffnet (aus `useCustomDialog`). */
type CustomDialogFunction = ReturnType<typeof useCustomDialog>["customDialog"];

/**
 * Eingaben für `notifyMissingListItems`.
 *
 * @property missingItems - Fehlende Einträge aus der Listengenerierung.
 * @property activeItems - Geladene, aktive Produkte und Materialien.
 * @property database - Für die deaktivierten Einträge mit Grund und Ersatz.
 * @property customDialog - Öffnet den globalen Dialog.
 */
export type NotifyMissingListItemsProps = {
  missingItems: MissingListItem[];
  activeItems: ActiveListItems;
  database: DatabaseService;
  customDialog: CustomDialogFunction;
};

/**
 * Zeigt, welche Produkte und Materialien nicht in die Einkaufsliste kamen,
 * mit Grund und Ersatz, falls sie deaktiviert sind. Ohne fehlende Einträge
 * passiert nichts, auch keine Abfrage.
 *
 * Kann der Stand nicht geladen werden, erscheint der Hinweis trotzdem, nur
 * ohne Grund; der Fehler geht an Sentry.
 *
 * @param params - Siehe `NotifyMissingListItemsProps`.
 * @returns Sobald der Dialog geschlossen ist.
 * @example
 * await notifyMissingListItems({missingItems, activeItems: {products, materials}, database, customDialog});
 */
export const notifyMissingListItems = async ({
  missingItems,
  activeItems,
  database,
  customDialog,
}: NotifyMissingListItemsProps): Promise<void> => {
  if (missingItems.length === 0) return;

  const deactivatedItems = await loadDeactivatedItems(database, missingItems);
  const description = describeMissingListItems({
    missingItems,
    deactivatedItems,
    activeItems,
  });

  await customDialog({
    dialogType: DialogType.Confirm,
    title: TEXT.MISSING_LIST_ITEMS_TITLE,
    text: <MissingListItemsText description={description} />,
    buttonTextConfirm: TEXT.CLOSE,
    hideCancel: true,
  });
};

/**
 * Lädt die deaktivierten Einträge der Arten, die fehlen.
 *
 * @returns Deaktivierte Produkte und Materialien; `null` bei einem Fehler.
 */
const loadDeactivatedItems = async (
  database: DatabaseService,
  missingItems: MissingListItem[],
): Promise<DeactivatedItems | null> => {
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
 * @param description - Aufbereitete Zeilen aus `describeMissingListItems`.
 */
const MissingListItemsText = ({
  description,
}: {
  description: MissingListItemsDescription;
}) => (
  <Stack spacing={1}>
    <Typography variant="body2">{TEXT.MISSING_LIST_ITEMS_INTRO}</Typography>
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
