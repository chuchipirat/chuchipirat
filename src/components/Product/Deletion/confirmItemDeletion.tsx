import React from "react";
import Typography from "@mui/material/Typography";

import {WhereUsedEntry} from "../../Database/Repository/AdminOperationsRepository";
import {WhereUsedResultPanel} from "../../Admin/whereUsedResultPanel";
import {DialogType, useCustomDialog} from "../../Shared/customDialogContext";
import {blockingReferences} from "./blockingReferences";
import {
  CLOSE as TEXT_CLOSE,
  DELETE as TEXT_DELETE,
  ITEM_IN_USE_TEXT as TEXT_ITEM_IN_USE_TEXT,
  ITEM_IN_USE_TITLE as TEXT_ITEM_IN_USE_TITLE,
  DELETE_PRODUCT_CONFIRM as TEXT_DELETE_PRODUCT_CONFIRM,
  PRODUCT_CONVERSIONS_DELETED as TEXT_PRODUCT_CONVERSIONS_DELETED,
  PRODUCT_NOT_IN_USE as TEXT_PRODUCT_NOT_IN_USE,
} from "../../../constants/text";
import {
  DELETE_MATERIAL_CONFIRM as TEXT_DELETE_MATERIAL_CONFIRM,
  MATERIAL_NOT_IN_USE as TEXT_MATERIAL_NOT_IN_USE,
} from "../../../constants/text/materialQa";

/** Funktion, die den globalen Dialog öffnet (aus `useCustomDialog`). */
type CustomDialogFunction = ReturnType<typeof useCustomDialog>["customDialog"];

/**
 * Eingaben für `confirmItemDeletion`.
 *
 * @property itemType - Produkt oder Material.
 * @property itemName - Name des Eintrags für Titel und Texte.
 * @property references - Fundstellen aus dem Verwendungsnachweis.
 * @property customDialog - Öffnet den globalen Dialog.
 */
export type ConfirmItemDeletionProps = {
  itemType: "product" | "material";
  itemName: string;
  references: WhereUsedEntry[];
  customDialog: CustomDialogFunction;
};

/**
 * Fragt vor dem Löschen eines Produkts oder Materials nach.
 *
 * Wird der Eintrag noch verwendet, erklärt ein Dialog mit nur einem Button,
 * warum das Löschen nicht geht und was stattdessen hilft; die DB würde es
 * ohnehin ablehnen. Sonst fragt ein destruktiver Dialog nach, bei Produkten
 * mit dem Hinweis auf Umrechnungen, die mitgelöscht werden.
 *
 * @param params - Siehe `ConfirmItemDeletionParams`.
 * @returns `true`, wenn gelöscht werden soll.
 * @example
 * if (await confirmItemDeletion({itemType: "product", itemName: product.name, references, customDialog})) {
 *   await database.products.deleteProduct(product.uid);
 * }
 */
export const confirmItemDeletion = async ({
  itemType,
  itemName,
  references,
  customDialog,
}: ConfirmItemDeletionProps): Promise<boolean> => {
  const blocking = blockingReferences(references);
  if (blocking.length > 0) {
    await customDialog({
      dialogType: DialogType.Confirm,
      title: TEXT_ITEM_IN_USE_TITLE(itemName),
      text: (
        <ReferenceText
          text={TEXT_ITEM_IN_USE_TEXT(itemType)}
          references={blocking}
        />
      ),
      buttonTextConfirm: TEXT_CLOSE,
      hideCancel: true,
    });
    return false;
  }

  const confirmed = await customDialog({
    dialogType: DialogType.Confirm,
    destructive: true,
    buttonTextConfirm: TEXT_DELETE,
    title:
      itemType === "product"
        ? TEXT_DELETE_PRODUCT_CONFIRM(itemName)
        : TEXT_DELETE_MATERIAL_CONFIRM(itemName),
    text: deletableText(itemType, references),
  });
  return confirmed === true;
};

/**
 * Text des Löschen-Dialogs für einen Eintrag, der sich löschen lässt.
 *
 * @param itemType - Produkt oder Material.
 * @param references - Fundstellen; hier nur noch solche, die mitgelöscht werden.
 * @returns Inhalt des Dialogs.
 */
const deletableText = (
  itemType: "product" | "material",
  references: WhereUsedEntry[],
): React.JSX.Element => {
  if (references.length > 0) {
    return (
      <ReferenceText
        text={TEXT_PRODUCT_CONVERSIONS_DELETED}
        references={references}
      />
    );
  }
  return (
    <Typography variant="body2" sx={{color: "text.secondary"}}>
      {itemType === "product"
        ? TEXT_PRODUCT_NOT_IN_USE
        : TEXT_MATERIAL_NOT_IN_USE}
    </Typography>
  );
};

/**
 * Hinweis mit der Liste der Fundstellen darunter.
 *
 * @param text - Hinweis über der Liste.
 * @param references - Anzuzeigende Fundstellen.
 */
const ReferenceText = ({
  text,
  references,
}: {
  text: string;
  references: WhereUsedEntry[];
}) => (
  <>
    <Typography
      variant="body2"
      gutterBottom
      sx={{color: "warning.main", fontWeight: "bold"}}
    >
      {text}
    </Typography>
    <WhereUsedResultPanel entries={references} />
  </>
);
