/**
 * Eine Zeile der Wortliste: Klick bearbeitet, 🗑 löscht.
 */
import React from "react";
import {EntryStatus} from "./entryStatus";
import {ProductNameWordDomain} from "../../Database/Repository/ProductNameWordRepository";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";

import {
  NAME_RULES_ENTRY_STATUS as TEXT_NAME_RULES_ENTRY_STATUS,
  NAME_RULES_DELETE_ENTRY as TEXT_NAME_RULES_DELETE_ENTRY,
  NAME_RULES_EDIT_ENTRY as TEXT_NAME_RULES_EDIT_ENTRY,
  NAME_PROPERTY as TEXT_NAME_PROPERTY,
  NAME_WORD_SPOKEN_MAPPING as TEXT_NAME_WORD_SPOKEN_MAPPING,
} from "../../../constants/text";
import ArrowRightAltOutlined from "@mui/icons-material/ArrowRightAltOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import {useCustomStyles} from "../../../constants/styles";

/**
 * Zusatz in der Zeile: Eigenschaft oder allgemeiner Begriff, falls gesetzt.
 *
 * @param nameWord Angezeigtes Wort.
 * @returns Text für die zweite Zeile oder `null`.
 */
const getDetailText = (nameWord: ProductNameWordDomain): string | null => {
  if (nameWord.property !== null) return TEXT_NAME_PROPERTY[nameWord.property];
  if (nameWord.genericTerm !== null) return nameWord.genericTerm;
  return null;
};

/** Eigenschaften von `NameWordListItem`. */
type NameWordListItemProps = {
  /** Das angezeigte Wort. */
  nameWord: ProductNameWordDomain;
  /** Markierung «neu»/«geändert»; `null` = unverändert. */
  entryStatus: EntryStatus | null;
  /** `true`, wenn das Wort gerade im Formular bearbeitet wird. */
  isSelected: boolean;
  /** Sperrt Zeile und Löschen, z.B. während des Speicherns. */
  isDisabled: boolean;
  /** Lädt das Wort ins Formular. */
  onEdit: (uid: string) => void;
  /** Entfernt das Wort aus dem Entwurf. */
  onRemove: (uid: string) => void;
};

/**
 * Zeigt ein Wort als klickbare Zeile mit Eigenschaft bzw. allgemeinem Begriff,
 * Markierung und Löschen.
 *
 * @returns Listenzeile.
 * @example
 * <NameWordListItem nameWord={gehackt} entryStatus={null} isSelected={false}
 *   isDisabled={false} onEdit={nameWordForm.edit}
 *   onRemove={nameWordForm.remove} />
 */
export const NameWordListItem = ({
  nameWord,
  entryStatus,
  isSelected,
  isDisabled,
  onEdit,
  onRemove,
}: NameWordListItemProps) => {
  const classes = useCustomStyles();
  const secondaryText = getDetailText(nameWord);
  // Der Pfeil ist nur ein Symbol; Screenreader hören das Ziel als Text
  const spokenLabel = secondaryText
    ? TEXT_NAME_WORD_SPOKEN_MAPPING(nameWord.word, secondaryText)
    : nameWord.word;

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
            aria-label={TEXT_NAME_RULES_DELETE_ENTRY(spokenLabel)}
            onClick={() => onRemove(nameWord.uid)}
            disabled={isDisabled}
          >
            <DeleteOutlined fontSize="small" />
          </IconButton>
        </Box>
      }
    >
      <ListItemButton
        selected={isSelected}
        onClick={() => onEdit(nameWord.uid)}
        aria-label={TEXT_NAME_RULES_EDIT_ENTRY(spokenLabel)}
        disabled={isDisabled}
        sx={classes.nameRulesListItemButton}
      >
        <ListItemText
          primary={nameWord.word}
          sx={classes.nameRulesListItemFirst}
        />
        {secondaryText && (
          <>
            <ArrowRightAltOutlined sx={classes.nameRulesListItemArrow} />
            <ListItemText
              primary={secondaryText}
              sx={classes.nameRulesListItemSecond}
            />
          </>
        )}
      </ListItemButton>
    </ListItem>
  );
};
