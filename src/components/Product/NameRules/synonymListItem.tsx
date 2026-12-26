/**
 * Eine Zeile der Synonym-Liste: Klick bearbeitet, 🗑 löscht.
 */
import React from "react";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Box from "@mui/material/Box";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import SwapHorizOutlined from "@mui/icons-material/SwapHorizOutlined";

import {ProductSynonymDomain} from "../../Database/Repository/ProductSynonymRepository";
import {EntryStatus} from "./entryStatus";
import {
  NAME_RULES_DELETE_ENTRY as TEXT_NAME_RULES_DELETE_ENTRY,
  NAME_RULES_EDIT_ENTRY as TEXT_NAME_RULES_EDIT_ENTRY,
  NAME_RULES_ENTRY_STATUS as TEXT_NAME_RULES_ENTRY_STATUS,
  SYNONYM_SPOKEN_PAIR as TEXT_SYNONYM_SPOKEN_PAIR,
} from "../../../constants/text";
import {useCustomStyles} from "../../../constants/styles";

/** Eigenschaften von `SynonymListItem`. */
type SynonymListItemProps = {
  /** Das angezeigte Paar. */
  synonym: ProductSynonymDomain;
  /** Markierung «neu»/«geändert»; `null` = unverändert. */
  entryStatus: EntryStatus | null;
  /** `true`, wenn das Paar gerade im Formular bearbeitet wird. */
  isSelected: boolean;
  /** Sperrt Zeile und Löschen, z.B. während des Speicherns. */
  isDisabled: boolean;
  /** Lädt das Paar ins Formular. */
  onEdit: (uid: string) => void;
  /** Entfernt das Paar aus dem Entwurf. */
  onRemove: (uid: string) => void;
};

/**
 * Zeigt ein Synonympaar als klickbare Zeile mit Markierung und Löschen.
 *
 * Der Pfeil ist ein Symbol ohne Text; damit Screenreader das Paar und die
 * Aktion verstehen, trägt die Zeile ein eigenes `aria-label`.
 *
 * @returns Listenzeile.
 * @example
 * <SynonymListItem synonym={pair} entryStatus={null} isSelected={false}
 *   isDisabled={false} onEdit={handleEdit} onRemove={handleRemove} />
 */
export const SynonymListItem = ({
  synonym,
  entryStatus,
  isSelected,
  isDisabled,
  onEdit,
  onRemove,
}: SynonymListItemProps) => {
  const classes = useCustomStyles();
  const pairLabel = TEXT_SYNONYM_SPOKEN_PAIR(synonym.nameA, synonym.nameB);

  return (
    <ListItem
      disablePadding
      sx={classes.nameRulesListItem}
      secondaryAction={
        <Box sx={classes.nameRulesListItemActions}>
          {entryStatus !== null && (
            <Chip
              component="span"
              size="small"
              label={TEXT_NAME_RULES_ENTRY_STATUS[entryStatus]}
            />
          )}
          <IconButton
            edge="end"
            aria-label={TEXT_NAME_RULES_DELETE_ENTRY(pairLabel)}
            onClick={() => onRemove(synonym.uid)}
            disabled={isDisabled}
          >
            <DeleteOutlined fontSize="small" />
          </IconButton>
        </Box>
      }
    >
      <ListItemButton
        sx={classes.nameRulesListItemButton}
        selected={isSelected}
        onClick={() => onEdit(synonym.uid)}
        aria-label={TEXT_NAME_RULES_EDIT_ENTRY(pairLabel)}
        disabled={isDisabled}
      >
        <ListItemText
          primary={synonym.nameA}
          sx={classes.nameRulesListItemFirst}
        />
        <SwapHorizOutlined sx={classes.nameRulesListItemArrow} />
        <ListItemText
          primary={synonym.nameB}
          sx={classes.nameRulesListItemSecond}
        />
      </ListItemButton>
    </ListItem>
  );
};
