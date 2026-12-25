/**
 * Meldung nach dem Speichern von Wortliste und Synonymen.
 */
import React from "react";
import {NameRulesSaveResult} from "./useNameRulesEditor";

import {
  NAME_RULES_SAVE_SUCCESS as TEXT_NAME_RULES_SAVE_SUCCESS,
  NAME_RULES_SAVE_FAILURE as TEXT_NAME_RULES_SAVE_FAILURE,
  NAME_RULES_SAVE_FAILURE_REASON as TEXT_NAME_RULES_SAVE_FAILURE_REASON,
  NAME_RULES_SAVE_FAILED as TEXT_NAME_RULES_SAVE_FAILED,
  NAME_RULES_RELOADED as TEXT_NAME_RULES_RELOADED,
} from "../../../constants/text";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Typography from "@mui/material/Typography";
import {useCustomStyles} from "../../../constants/styles";

/** Eigenschaften von `SaveResultAlert`. */
type SaveResultAlertProps = {
  /** Ergebnis des letzten Speicherns; `null` = keine Meldung. */
  saveResult: NameRulesSaveResult | null;
};

/**
 * Zeigt «Gespeichert.» oder die gescheiterten Einträge mit Grund.
 *
 * Bei Fehlern steht der Hinweis auf das Neuladen dabei: Die Liste zeigt danach
 * den Stand der Datenbank, nicht mehr den Entwurf.
 *
 * @param props.saveResult Ergebnis aus `useNameRulesEditor`.
 * @returns Alert oder `null`.
 * @example
 * <SaveResultAlert saveResult={editor.saveResult} />
 */
export const SaveResultAlert = ({saveResult}: SaveResultAlertProps) => {
  const classes = useCustomStyles();
  if (!saveResult) return null;

  if (saveResult.failures.length === 0) {
    return (
      <Alert severity="success" sx={classes.nameRulesAlert}>
        {TEXT_NAME_RULES_SAVE_SUCCESS}
      </Alert>
    );
  }

  return (
    <Alert severity="warning" sx={classes.nameRulesAlert}>
      <AlertTitle>{TEXT_NAME_RULES_SAVE_FAILED}</AlertTitle>

      {saveResult.failures.map((failure) => (
        <Typography key={failure.label}>
          {TEXT_NAME_RULES_SAVE_FAILURE(
            failure.label,
            TEXT_NAME_RULES_SAVE_FAILURE_REASON[failure.reason],
          )}
        </Typography>
      ))}
      <Typography>{TEXT_NAME_RULES_RELOADED}</Typography>
    </Alert>
  );
};
