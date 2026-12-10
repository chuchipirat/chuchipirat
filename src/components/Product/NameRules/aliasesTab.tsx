/**
 * Tab «Aliasse» im Dialog «Wortliste und Synonyme».
 */
import React, {useState} from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {DeleteOutlined} from "@mui/icons-material";

import {Product} from "../product.types";
import {AliasProblem, ALIAS_MAX_LENGTH} from "./aliasValidation";
import {UseItemAliasesReturn} from "./useItemAliases";
import {
  ALIAS_ADD as TEXT_ALIAS_ADD,
  ALIAS_DELETE as TEXT_ALIAS_DELETE,
  ALIAS_EMPTY as TEXT_ALIAS_EMPTY,
  ALIAS_FIELD_NAME as TEXT_ALIAS_FIELD_NAME,
  ALIAS_FIELD_TARGET as TEXT_ALIAS_FIELD_TARGET,
  ALIAS_LIST as TEXT_ALIAS_LIST,
  ALIAS_LOAD_ERROR as TEXT_ALIAS_LOAD_ERROR,
  ALIAS_PROBLEM as TEXT_ALIAS_PROBLEM,
  ALIAS_ROW_DETAIL as TEXT_ALIAS_ROW_DETAIL,
  ALIAS_SAVE_ERROR as TEXT_ALIAS_SAVE_ERROR,
  ALIAS_SOURCE as TEXT_ALIAS_SOURCE,
  ALIAS_UNKNOWN_TARGET as TEXT_ALIAS_UNKNOWN_TARGET,
} from "../../../constants/text";

/** Eigenschaften von `AliasesTab`. */
export type AliasesTabProps = {
  /** Zustand und Aktionen aus `useItemAliases`. */
  aliases: UseItemAliasesReturn;
  /** Produkte der Seite (Ziele zur Auswahl und Namen der Ziele). */
  products: Product[];
};

/**
 * Liste aller Aliasse (Alias → Eintrag, Liste, Herkunft) mit Löschen und ein
 * Formular für neue Produkt-Aliasse. Alles wird sofort gespeichert; Löschen
 * ohne Rückfrage, weil ein Alias leicht neu angelegt ist.
 *
 * @param props Siehe `AliasesTabProps`.
 * @returns Inhalt des Tabs.
 */
export const AliasesTab = ({aliases, products}: AliasesTabProps) => {
  const [name, setName] = useState("");
  const [target, setTarget] = useState<Product | null>(null);
  const [problem, setProblem] = useState<AliasProblem | null>(null);

  const targetName = (itemType: string, itemUid: string): string => {
    const list = itemType === "product" ? products : aliases.materials;
    return (
      list.find((item) => item.uid === itemUid)?.name ??
      TEXT_ALIAS_UNKNOWN_TARGET
    );
  };

  const add = async () => {
    const result = await aliases.addAlias(name, target?.uid ?? null);
    setProblem(result);
    if (result === null) {
      setName("");
      setTarget(null);
    }
  };

  if (aliases.isLoading) {
    return (
      <Box sx={{display: "flex", justifyContent: "center", p: 2}}>
        <CircularProgress />
      </Box>
    );
  }
  if (aliases.hasLoadError) {
    return <Alert severity="error">{TEXT_ALIAS_LOAD_ERROR}</Alert>;
  }

  const isTargetProblem = problem === AliasProblem.NO_TARGET;
  const sortedAliases = [...aliases.aliases].sort((aliasA, aliasB) =>
    aliasA.name.localeCompare(aliasB.name, "de"),
  );

  return (
    <Stack spacing={2} sx={{mt: 2}}>
      <Stack direction={{xs: "column", sm: "row"}} spacing={1}>
        <TextField
          label={TEXT_ALIAS_FIELD_NAME}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setProblem(null);
          }}
          error={problem !== null && !isTargetProblem}
          helperText={
            problem !== null && !isTargetProblem
              ? TEXT_ALIAS_PROBLEM[problem]
              : ""
          }
          slotProps={{htmlInput: {maxLength: ALIAS_MAX_LENGTH}}}
          fullWidth
        />
        <Autocomplete
          options={products.filter((product) => product.usable)}
          value={target}
          onChange={(_event, value) => {
            setTarget(value);
            setProblem(null);
          }}
          getOptionLabel={(option) => option.name}
          getOptionKey={(option) => option.uid}
          isOptionEqualToValue={(option, value) => option.uid === value.uid}
          renderInput={(params) => (
            <TextField
              {...params}
              label={TEXT_ALIAS_FIELD_TARGET}
              error={isTargetProblem}
              helperText={
                isTargetProblem
                  ? TEXT_ALIAS_PROBLEM[AliasProblem.NO_TARGET]
                  : ""
              }
            />
          )}
          fullWidth
        />
        <Box>
          <Button variant="outlined" onClick={add}>
            {TEXT_ALIAS_ADD}
          </Button>
        </Box>
      </Stack>
      {aliases.hasSaveError && (
        <Alert severity="error">{TEXT_ALIAS_SAVE_ERROR}</Alert>
      )}
      {sortedAliases.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {TEXT_ALIAS_EMPTY}
        </Typography>
      ) : (
        <List dense>
          {sortedAliases.map((alias) => (
            <ListItem
              key={alias.uid}
              disableGutters
              secondaryAction={
                <IconButton
                  edge="end"
                  aria-label={TEXT_ALIAS_DELETE(alias.name)}
                  onClick={() => aliases.deleteAlias(alias.uid)}
                >
                  <DeleteOutlined />
                </IconButton>
              }
            >
              <ListItemText
                primary={`${alias.name} → ${targetName(alias.itemType, alias.itemUid)}`}
                secondary={TEXT_ALIAS_ROW_DETAIL(
                  TEXT_ALIAS_LIST[alias.itemType],
                  TEXT_ALIAS_SOURCE[alias.source],
                )}
              />
            </ListItem>
          ))}
        </List>
      )}
    </Stack>
  );
};
