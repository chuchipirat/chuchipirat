/**
 * Dialog «Wortliste und Synonyme» für Admins und Community-Leader.
 *
 * Änderungen sammeln sich in einem Entwurf und werden erst mit «Speichern»
 * geschrieben; Schliessen mit Änderungen oder offener Eingabe fragt zuerst nach.
 */
import React, {useState} from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {useNameRulesEditor} from "./useNameRulesEditor";
import {useSynonymForm} from "./useSynonymForm";

import {
  NAME_RULES_TITLE as TEXT_NAME_RULES_TITLE,
  NAME_RULES_TAB_LABEL as TEXT_NAME_RULES_TAB_LABEL,
  NAME_RULES_TAB_SYNONYMS as TEXT_NAME_RULES_TAB_SYNONYMS,
  NAME_RULES_LOAD_ERROR as TEXT_NAME_RULES_LOAD_ERROR,
  NAME_RULES_CHANGE_COUNT as TEXT_NAME_RULES_CHANGE_COUNT,
  NAME_RULES_DISCARD_QUESTION as TEXT_NAME_RULES_DISCARD_QUESTION,
  NAME_RULES_PENDING_INPUT as TEXT_NAME_RULES_PENDING_INPUT,
  BUTTON_CLOSE as TEXT_BUTTON_CLOSE,
  BUTTON_SAVE as TEXT_BUTTON_SAVE,
  BUTTON_DISCARD as TEXT_BUTTON_DISCARD,
  BUTTON_KEEP_EDITING as TEXT_BUTTON_KEEP_EDITING,
} from "../../../constants/text";
import {SaveResultAlert} from "./saveResultAlert";
import {SynonymsTab} from "./synonymsTab";
import {useCustomStyles} from "../../../constants/styles";

/** Eigenschaften von `DialogNameRules`. */
type DialogNameRulesProps = {
  /** Dialog sichtbar. */
  open: boolean;
  /** Wird aufgerufen, wenn der Dialog wirklich schliesst (nach allfälliger Rückfrage). */
  onClose: () => void;
};

/** Tabs des Dialogs. */
enum NameRulesTab {
  SYNONYMS = "synonyms",
}

/**
 * Lädt Wortliste und Synonyme, zeigt sie in Tabs und speichert den Entwurf.
 *
 * Der Dialog soll nur gerendert werden, solange er offen ist: Beim Einhängen
 * lädt der Hook den aktuellen Stand, beim Aushängen fällt der Entwurf weg.
 *
 * @param props.open Dialog sichtbar.
 * @param props.onClose Schliesst den Dialog.
 * @returns Dialog.
 * @example
 * {isOpen && <DialogNameRules open={isOpen} onClose={() => setIsOpen(false)} />}
 */
export const DialogNameRules = ({open, onClose}: DialogNameRulesProps) => {
  const editor = useNameRulesEditor();
  const synonymForm = useSynonymForm({
    draft: editor.draft,
    onAdd: editor.addSynonym,
    onReplace: editor.replaceSynonym,
    onRemove: editor.removeSynonym,
  });

  const [activeTab, setActiveTab] = useState<NameRulesTab>(
    NameRulesTab.SYNONYMS,
  );

  const [isConfirmingDiscard, setIsConfirmingDiscard] =
    useState<boolean>(false);
  const hasChanges = editor.changeCount > 0;
  // Offene Eingabe würde beim Speichern oder Schliessen still verloren gehen
  const hasPendingInput = synonymForm.hasPendingInput;
  const canSave =
    hasChanges &&
    !hasPendingInput &&
    !editor.isSaving &&
    !editor.isLoading &&
    !editor.hasLoadError;
  const isDisabled = editor.isSaving || editor.isLoading;

  const classes = useCustomStyles();
  const theme = useTheme();
  // Nur für `fullScreen`: eine Prop, kein CSS, deshalb hier im JS
  const isFullScreen = useMediaQuery(theme.breakpoints.down("sm"), {
    noSsr: true,
  });

  const handleTabChange = (
    _event: React.SyntheticEvent,
    newValue: NameRulesTab,
  ) => {
    setActiveTab(newValue);
  };

  // Button, Esc und Hintergrund-Klick laufen alle hierüber, damit keiner
  // ungespeicherte Änderungen ohne Rückfrage verwirft
  const requestClose = () => {
    if (!hasChanges && !hasPendingInput) {
      onClose();
      return;
    }
    setIsConfirmingDiscard(true);
  };
  const handleSave = () => {
    editor.save();
  };

  // Verwerfen gilt für Entwurf und Formular, sonst bliebe eine Eingabe zu
  // einem Paar stehen, das es nach dem Zurücksetzen nicht mehr gibt
  const discardAll = () => {
    editor.discardChanges();
    synonymForm.reset();
  };

  const handleConfirmDiscard = () => {
    discardAll();
    setIsConfirmingDiscard(false);
    onClose();
  };
  const handleKeepEditing = () => {
    setIsConfirmingDiscard(false);
  };

  return (
    <Dialog
      open={open}
      onClose={requestClose}
      fullWidth
      maxWidth="md"
      fullScreen={isFullScreen}
    >
      <DialogTitle>{TEXT_NAME_RULES_TITLE}</DialogTitle>
      <DialogContent dividers>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          sx={classes.nameRulesTabs}
        >
          <Tab
            value={NameRulesTab.SYNONYMS}
            label={TEXT_NAME_RULES_TAB_LABEL(
              TEXT_NAME_RULES_TAB_SYNONYMS,
              editor.draft.synonyms.length,
            )}
          />
        </Tabs>
        {editor.hasLoadError && (
          <Alert severity="error" sx={classes.nameRulesAlert}>
            {TEXT_NAME_RULES_LOAD_ERROR}
          </Alert>
        )}
        <SaveResultAlert saveResult={editor.saveResult} />
        {editor.isLoading && (
          <Box sx={classes.nameRulesLoading}>
            <CircularProgress />
          </Box>
        )}
        {/* Ohne geladene Daten wäre die leere Liste irreführend («Noch keine Synonyme») */}
        {!editor.isLoading && !editor.hasLoadError && (
          <SynonymsTab
            draft={editor.draft}
            saved={editor.saved}
            changes={editor.changes}
            isDisabled={isDisabled}
            form={synonymForm}
          />
        )}
      </DialogContent>
      <DialogActions sx={{flexWrap: "wrap"}}>
        {isConfirmingDiscard ? (
          <DiscardConfirmation
            onKeepEditing={handleKeepEditing}
            onConfirmDiscard={handleConfirmDiscard}
          />
        ) : (
          <FooterButtons
            statusText={getFooterStatus(
              hasPendingInput,
              editor.entryChangeCount,
            )}
            canDiscard={(hasChanges || hasPendingInput) && !editor.isSaving}
            canSave={canSave}
            onDiscard={discardAll}
            onClose={requestClose}
            onSave={handleSave}
          />
        )}
      </DialogActions>
    </Dialog>
  );
};

/**
 * Text links in der Fusszeile: offene Eingabe vor Anzahl Änderungen.
 *
 * @param hasPendingInput `true`, wenn im Formular etwas nicht übernommen ist.
 * @param entryChangeCount Anzahl geänderter Einträge.
 * @returns Text oder `null`, wenn es nichts zu melden gibt.
 */
const getFooterStatus = (
  hasPendingInput: boolean,
  entryChangeCount: number,
): string | null => {
  if (hasPendingInput) return TEXT_NAME_RULES_PENDING_INPUT;
  if (entryChangeCount > 0)
    return TEXT_NAME_RULES_CHANGE_COUNT(entryChangeCount);
  return null;
};

/** Eigenschaften der Fusszeile im Normalzustand. */
type FooterButtonsProps = {
  /** Anzahl Änderungen oder Hinweis auf offene Eingabe; `null` = nichts. */
  statusText: string | null;
  /** «Verwerfen» ist möglich. */
  canDiscard: boolean;
  /** «Speichern» ist möglich. */
  canSave: boolean;
  onDiscard: () => void;
  onClose: () => void;
  onSave: () => void;
};

/**
 * Fusszeile mit Anzahl Änderungen, Verwerfen, Schliessen und Speichern.
 *
 * «Verwerfen» setzt Entwurf und Formular zurück und lässt den Dialog offen.
 * Bei offener Eingabe ist «Speichern» gesperrt, der Hinweis steht anstelle
 * der Anzahl, damit klar ist, warum.
 *
 * @returns Inhalt der Fusszeile.
 */
const FooterButtons = ({
  statusText,
  canDiscard,
  canSave,
  onDiscard,
  onClose,
  onSave,
}: FooterButtonsProps) => {
  const classes = useCustomStyles();

  return (
    <Box sx={classes.nameRulesFooter}>
      {statusText !== null && (
        <Typography variant="body2" color="text.secondary">
          {statusText}
        </Typography>
      )}
      <Box sx={classes.nameRulesFooterButtons}>
        <Button variant="outlined" onClick={onDiscard} disabled={!canDiscard}>
          {TEXT_BUTTON_DISCARD}
        </Button>
        <Button variant="outlined" onClick={onClose}>
          {TEXT_BUTTON_CLOSE}
        </Button>
        <Button variant="contained" onClick={onSave} disabled={!canSave}>
          {TEXT_BUTTON_SAVE}
        </Button>
      </Box>
    </Box>
  );
};

/** Eigenschaften der Rückfrage in der Fusszeile. */
type DiscardConfirmationProps = {
  onKeepEditing: () => void;
  onConfirmDiscard: () => void;
};

/**
 * Rückfrage beim Schliessen mit ungespeicherten Änderungen.
 *
 * Ersetzt die normale Fusszeile statt eines zweiten Dialogs: Auf dem Handy
 * wäre ein Dialog über dem Vollbild-Dialog unhandlich.
 *
 * @returns Inhalt der Fusszeile.
 */
const DiscardConfirmation = ({
  onKeepEditing,
  onConfirmDiscard,
}: DiscardConfirmationProps) => {
  const classes = useCustomStyles();

  return (
    <Box sx={classes.nameRulesFooter}>
      <Typography variant="body2" color="text.secondary">
        {TEXT_NAME_RULES_DISCARD_QUESTION}
      </Typography>
      <Box sx={classes.nameRulesFooterButtons}>
        <Button variant="outlined" onClick={onConfirmDiscard}>
          {TEXT_BUTTON_DISCARD}
        </Button>
        <Button variant="contained" onClick={onKeepEditing}>
          {TEXT_BUTTON_KEEP_EDITING}
        </Button>
      </Box>
    </Box>
  );
};
