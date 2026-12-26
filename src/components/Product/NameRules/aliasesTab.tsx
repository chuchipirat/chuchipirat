/**
 * Tab «Aliasse» im Pflege-Dialog: Erklärung, Formular für neue Aliasse,
 * darunter die Liste. Reine Anzeige; den Formular-Zustand hält `useAliasForm`
 * im Dialog, gespeichert wird mit den übrigen Änderungen.
 */
import React from "react";
import Alert from "@mui/material/Alert";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";

import {ItemAliasDomain} from "../../Database/Repository/ItemAliasRepository";
import {Material} from "../../Material/material.types";
import {MatchSource} from "../Matching/productMatching.types";
import {Product} from "../product.types";
import {AliasProblem, ALIAS_MAX_LENGTH} from "./aliasValidation";
import {getEntryStatus} from "./entryStatus";
import {NameRulesChanges, NameRulesDraft} from "./nameRules.types";
import {AliasTargetOption, UseAliasFormReturn} from "./useAliasForm";
import {
  ALIAS_EMPTY as TEXT_ALIAS_EMPTY,
  ALIAS_EXPLANATION as TEXT_ALIAS_EXPLANATION,
  ALIAS_FIELD_LIST as TEXT_ALIAS_FIELD_LIST,
  ALIAS_FIELD_NAME as TEXT_ALIAS_FIELD_NAME,
  ALIAS_LIST as TEXT_ALIAS_LIST,
  ALIAS_MATERIALS_LOAD_ERROR as TEXT_ALIAS_MATERIALS_LOAD_ERROR,
  ALIAS_PROBLEM as TEXT_ALIAS_PROBLEM,
  ALIAS_ROW_DETAIL as TEXT_ALIAS_ROW_DETAIL,
  ALIAS_SOURCE as TEXT_ALIAS_SOURCE,
  ALIAS_UNKNOWN_TARGET as TEXT_ALIAS_UNKNOWN_TARGET,
  BUTTON_ADD as TEXT_BUTTON_ADD,
  BUTTON_CANCEL as TEXT_BUTTON_CANCEL,
  NAME_RULES_DELETE_ENTRY as TEXT_NAME_RULES_DELETE_ENTRY,
  NAME_RULES_ENTRY_STATUS as TEXT_NAME_RULES_ENTRY_STATUS,
} from "../../../constants/text";
import {useCustomStyles} from "../../../constants/styles";

/** Eigenschaften von `AliasesTab`. */
export type AliasesTabProps = {
  /** Entwurf mit allen ungespeicherten Änderungen. */
  draft: NameRulesDraft;
  /** Gespeicherter Stand, für die Markierung «Neu». */
  saved: NameRulesDraft;
  /** Änderungen aus `diffNameRules`. */
  changes: NameRulesChanges;
  /** Sperrt Formular und Liste, zum Beispiel während des Speicherns. */
  isDisabled: boolean;
  /** Zustand und Aktionen des Formulars aus `useAliasForm`. */
  form: UseAliasFormReturn;
  /** Alle Produkte, um die Ziele der Produkt-Aliasse zu benennen. */
  products: Product[];
  /** Alle Materialien, um die Ziele der Material-Aliasse zu benennen. */
  materials: Material[];
  /** `true`, wenn die Materialien nicht geladen werden konnten. */
  hasMaterialLoadError: boolean;
};

/**
 * Sortiert die Aliasse alphabetisch, auf einer Kopie.
 *
 * @param aliases Aliasse im Entwurf; werden nicht verändert.
 * @returns Neue, sortierte Liste.
 */
const sortByName = (aliases: ItemAliasDomain[]): ItemAliasDomain[] =>
  [...aliases].sort((aliasA, aliasB) =>
    aliasA.name.localeCompare(aliasB.name, "de"),
  );

/**
 * Zeigt Erklärung, Formular und die alphabetische Liste der Aliasse beider
 * Listen. Löschen ohne Rückfrage: Bis zum Speichern lässt es sich verwerfen.
 *
 * @param props Siehe `AliasesTabProps`.
 * @returns Inhalt des Tabs.
 * @example
 * <AliasesTab draft={editor.draft} saved={editor.saved} changes={editor.changes}
 *   isDisabled={false} form={aliasForm} products={products}
 *   materials={materials} hasMaterialLoadError={false} />
 */
export const AliasesTab = ({
  draft,
  saved,
  changes,
  isDisabled,
  form,
  products,
  materials,
  hasMaterialLoadError,
}: AliasesTabProps) => {
  const classes = useCustomStyles();

  const targetName = (alias: ItemAliasDomain): string => {
    const items: (Product | Material)[] =
      alias.itemType === "product" ? products : materials;
    return (
      items.find((item) => item.uid === alias.itemUid)?.name ??
      TEXT_ALIAS_UNKNOWN_TARGET
    );
  };

  return (
    <>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={classes.nameRulesExplanation}
      >
        {TEXT_ALIAS_EXPLANATION}
      </Typography>
      {hasMaterialLoadError && (
        <Alert severity="warning" sx={classes.nameRulesAlert}>
          {TEXT_ALIAS_MATERIALS_LOAD_ERROR}
        </Alert>
      )}
      <AliasForm form={form} isDisabled={isDisabled} />
      <Box sx={classes.nameRulesList}>
        {draft.aliases.length === 0 ? (
          <Typography>{TEXT_ALIAS_EMPTY}</Typography>
        ) : (
          <List dense>
            {sortByName(draft.aliases).map((alias) => {
              const entryStatus = getEntryStatus(alias.uid, changes, saved);
              return (
                <ListItem
                  key={alias.uid}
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
                        aria-label={TEXT_NAME_RULES_DELETE_ENTRY(alias.name)}
                        onClick={() => form.remove(alias.uid)}
                        disabled={isDisabled}
                      >
                        <DeleteOutlined fontSize="small" />
                      </IconButton>
                    </Box>
                  }
                >
                  <ListItemText
                    primary={`${alias.name} → ${targetName(alias)}`}
                    secondary={TEXT_ALIAS_ROW_DETAIL(
                      TEXT_ALIAS_LIST[alias.itemType],
                      TEXT_ALIAS_SOURCE[alias.source],
                    )}
                  />
                </ListItem>
              );
            })}
          </List>
        )}
      </Box>
    </>
  );
};

/** Eigenschaften von `AliasForm`. */
type AliasFormProps = {
  /** Zustand und Aktionen aus `useAliasForm`. */
  form: UseAliasFormReturn;
  /** Sperrt Felder und Buttons. */
  isDisabled: boolean;
};

/**
 * Formular für einen neuen Alias: Liste, Alias und Ziel.
 *
 * Das Ziel-Feld heisst wie die gewählte Liste («Produkt», «Material»), damit
 * klar bleibt, wohin der Alias führt.
 *
 * @param props Siehe `AliasFormProps`.
 * @returns Formular.
 */
const AliasForm = ({form, isDisabled}: AliasFormProps) => {
  const classes = useCustomStyles();
  const {values, problem} = form;
  const isTargetProblem = problem === AliasProblem.NO_TARGET;
  const problemText =
    problem !== null ? TEXT_ALIAS_PROBLEM(problem, values.itemType) : null;
  const selectedTarget =
    form.targetOptions.find((option) => option.uid === values.targetUid) ??
    null;

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.submit();
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={classes.aliasForm}>
      <ToggleButtonGroup
        exclusive
        size="small"
        aria-label={TEXT_ALIAS_FIELD_LIST}
        value={values.itemType}
        // Ein zweiter Klick auf die gewählte Liste liefert `null`; die Wahl bleibt
        onChange={(_event, itemType: MatchSource | null) =>
          itemType !== null && form.changeItemType(itemType)
        }
        disabled={isDisabled}
      >
        <ToggleButton value="product">{TEXT_ALIAS_LIST.product}</ToggleButton>
        <ToggleButton value="material">{TEXT_ALIAS_LIST.material}</ToggleButton>
      </ToggleButtonGroup>
      <Box sx={classes.aliasFormFields}>
        <TextField
          label={TEXT_ALIAS_FIELD_NAME}
          size="small"
          fullWidth
          value={values.name}
          onChange={(event) => form.updateName(event.target.value)}
          error={problemText !== null && !isTargetProblem}
          helperText={!isTargetProblem ? problemText : null}
          slotProps={{htmlInput: {maxLength: ALIAS_MAX_LENGTH}}}
          disabled={isDisabled}
        />
        <Autocomplete<AliasTargetOption>
          options={form.targetOptions}
          value={selectedTarget}
          onChange={(_event, option) => form.changeTarget(option?.uid ?? null)}
          getOptionLabel={(option) => option.name}
          getOptionKey={(option) => option.uid}
          isOptionEqualToValue={(option, value) => option.uid === value.uid}
          size="small"
          disabled={isDisabled}
          renderInput={(params) => (
            <TextField
              {...params}
              label={TEXT_ALIAS_LIST[values.itemType]}
              error={isTargetProblem}
              helperText={isTargetProblem ? problemText : null}
            />
          )}
        />
        <Box sx={classes.aliasFormActions}>
          {form.hasPendingInput && (
            <Button
              variant="outlined"
              size="small"
              onClick={form.reset}
              disabled={isDisabled}
            >
              {TEXT_BUTTON_CANCEL}
            </Button>
          )}
          <Button
            variant="contained"
            size="small"
            type="submit"
            disabled={isDisabled}
          >
            {TEXT_BUTTON_ADD}
          </Button>
        </Box>
      </Box>
    </Box>
  );
};
