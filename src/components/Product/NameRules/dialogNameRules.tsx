/**
 * Dialog «Wortliste und Synonyme» für Admins und Community-Leader.
 *
 * Änderungen sammeln sich in einem Entwurf und werden erst mit «Speichern»
 * geschrieben; Schliessen mit Änderungen oder offener Eingabe fragt zuerst nach.
 */
import React, {useState} from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import {useTheme} from "@mui/material/styles";
import {useNameRulesEditor} from "./useNameRulesEditor";
import {useSynonymForm} from "./useSynonymForm";

import {
  NAME_RULES_TITLE as TEXT_NAME_RULES_TITLE,
  NAME_RULES_LABEL_WITH_COUNT as TEXT_NAME_RULES_LABEL_WITH_COUNT,
  NAME_RULES_TAB_SYNONYMS as TEXT_NAME_RULES_TAB_SYNONYMS,
  NAME_RULES_LOAD_ERROR as TEXT_NAME_RULES_LOAD_ERROR,
  NAME_RULES_CHANGE_COUNT as TEXT_NAME_RULES_CHANGE_COUNT,
  NAME_RULES_DISCARD_QUESTION as TEXT_NAME_RULES_DISCARD_QUESTION,
  NAME_RULES_PENDING_INPUT_IN_TABS as TEXT_NAME_RULES_PENDING_INPUT_IN_TABS,
  NAME_RULES_TAB_WORDS as TEXT_NAME_RULES_TAB_WORDS,
  BUTTON_CLOSE as TEXT_BUTTON_CLOSE,
  BUTTON_SAVE as TEXT_BUTTON_SAVE,
  BUTTON_DISCARD as TEXT_BUTTON_DISCARD,
  BUTTON_KEEP_EDITING as TEXT_BUTTON_KEEP_EDITING,
  NAME_RULES_TAB_TESTER as TEXT_NAME_RULES_TAB_TESTER,
  NAME_RULES_TAB_ALIASES as TEXT_NAME_RULES_TAB_ALIASES,
} from "../../../constants/text";
import {SaveResultAlert} from "./saveResultAlert";
import {SynonymsTab} from "./synonymsTab";
import {useCustomStyles} from "../../../constants/styles";
import {useNameWordForm} from "./useNameWordForm";
import {NameWordsTab} from "./nameWordsTab";
import {Product} from "../product.types";
import {useRuleTester} from "./useRuleTester";
import {RuleTesterTab} from "./ruleTesterTab";
import {AliasesTab} from "./aliasesTab";
import {useAliasForm} from "./useAliasForm";
import {useAliasMaterials} from "./useAliasMaterials";

/** Eigenschaften von `DialogNameRules`. */
type DialogNameRulesProps = {
  /** Dialog sichtbar. */
  open: boolean;
  /** Alle Produkte, auch deaktivierte; Grundlage für den Regel-Tester. */
  products: Product[];
  /** Wird aufgerufen, wenn der Dialog wirklich schliesst (nach allfälliger Rückfrage). */
  onClose: () => void;
};

/** Tabs des Dialogs. */
enum NameRulesTab {
  WORDS = "words",
  SYNONYMS = "synonyms",
  TESTER = "tester",
  ALIASES = "aliases",
}

/**
 * Lädt Wortliste, Synonyme und Aliasse, zeigt sie in Tabs und speichert den
 * Entwurf.
 *
 * Der Dialog soll nur gerendert werden, solange er offen ist: Beim Einhängen
 * lädt der Hook den aktuellen Stand, beim Aushängen fällt der Entwurf weg.
 *
 * @param props.open Dialog sichtbar.
 * @param props.products Alle Produkte für den Regel-Tester und die Ziele der Aliasse.
 * @param props.onClose Schliesst den Dialog.
 * @returns Dialog.
 * @example
 * {isOpen && <DialogNameRules open={isOpen} products={products} onClose={() => setIsOpen(false)} />}
 */
export const DialogNameRules = ({
  open,
  products,
  onClose,
}: DialogNameRulesProps) => {
  const editor = useNameRulesEditor();
  const aliasMaterials = useAliasMaterials();
  const tester = useRuleTester({
    products,
    saved: editor.saved,
    draft: editor.draft,
  });

  const synonymForm = useSynonymForm({
    draft: editor.draft,
    onAdd: editor.addSynonym,
    onReplace: editor.replaceSynonym,
    onRemove: editor.removeSynonym,
  });
  const nameWordForm = useNameWordForm({
    draft: editor.draft,
    onAdd: editor.addNameWord,
    onReplace: editor.replaceNameWord,
    onRemove: editor.removeNameWord,
  });

  const aliasForm = useAliasForm({
    draft: editor.draft,
    products,
    materials: aliasMaterials.materials,
    onAdd: editor.addAlias,
    onRemove: editor.removeAlias,
  });

  const [activeTab, setActiveTab] = useState<NameRulesTab>(NameRulesTab.WORDS);

  const [isConfirmingDiscard, setIsConfirmingDiscard] =
    useState<boolean>(false);
  const hasChanges = editor.changeCount > 0;
  const pendingTabNames = getPendingTabNames(
    nameWordForm.hasPendingInput,
    synonymForm.hasPendingInput,
    aliasForm.hasPendingInput,
  );
  // Offene Eingabe würde beim Speichern oder Schliessen still verloren gehen
  const hasPendingInput = pendingTabNames.length > 0;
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
    nameWordForm.reset();
    aliasForm.reset();
  };

  const handleConfirmDiscard = () => {
    discardAll();
    setIsConfirmingDiscard(false);
    onClose();
  };
  const handleKeepEditing = () => {
    setIsConfirmingDiscard(false);
  };

  const isContentShown = !editor.isLoading && !editor.hasLoadError;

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
            value={NameRulesTab.WORDS}
            label={TEXT_NAME_RULES_LABEL_WITH_COUNT(
              TEXT_NAME_RULES_TAB_WORDS,
              editor.draft.nameWords.length,
            )}
          />
          <Tab
            value={NameRulesTab.SYNONYMS}
            label={TEXT_NAME_RULES_LABEL_WITH_COUNT(
              TEXT_NAME_RULES_TAB_SYNONYMS,
              editor.draft.synonyms.length,
            )}
          />
          <Tab value={NameRulesTab.TESTER} label={TEXT_NAME_RULES_TAB_TESTER} />
          <Tab
            value={NameRulesTab.ALIASES}
            label={TEXT_NAME_RULES_LABEL_WITH_COUNT(
              TEXT_NAME_RULES_TAB_ALIASES,
              editor.draft.aliases.length,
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
        {/* Ohne geladene Daten wäre die leere Liste irreführend («Noch keine Wörter») */}
        {isContentShown && activeTab === NameRulesTab.WORDS && (
          <NameWordsTab
            draft={editor.draft}
            saved={editor.saved}
            changes={editor.changes}
            isDisabled={isDisabled}
            form={nameWordForm}
          />
        )}
        {isContentShown && activeTab === NameRulesTab.SYNONYMS && (
          <SynonymsTab
            draft={editor.draft}
            saved={editor.saved}
            changes={editor.changes}
            isDisabled={isDisabled}
            form={synonymForm}
          />
        )}
        {isContentShown && activeTab === NameRulesTab.ALIASES && (
          <AliasesTab
            draft={editor.draft}
            saved={editor.saved}
            changes={editor.changes}
            isDisabled={isDisabled}
            form={aliasForm}
            products={products}
            materials={aliasMaterials.materials}
            hasMaterialLoadError={aliasMaterials.hasLoadError}
          />
        )}
        {isContentShown && activeTab === NameRulesTab.TESTER && (
          <RuleTesterTab
            tester={tester}
            hasPendingInput={hasPendingInput}
            isDisabled={isDisabled}
            hasChanges={hasChanges}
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
              pendingTabNames,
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
 * Namen der Tabs, in deren Formular eine Eingabe noch nicht übernommen ist.
 *
 * Die Fusszeile nennt sie, weil die Eingabe auch im gerade nicht sichtbaren
 * Tab stehen kann.
 *
 * @param isWordInputPending Offene Eingabe im Tab «Wortliste».
 * @param isSynonymInputPending Offene Eingabe im Tab «Synonyme».
 * @param isAliasInputPending Offene Eingabe im Tab «Aliasse».
 * @returns Tab-Namen in der Reihenfolge der Tabs; leer, wenn nichts offen ist.
 * @example
 * getPendingTabNames(true, false, true) // ["Wortliste", "Aliasse"]
 */
const getPendingTabNames = (
  isWordInputPending: boolean,
  isSynonymInputPending: boolean,
  isAliasInputPending: boolean,
): string[] => {
  const pendingTabNames: string[] = [];
  if (isWordInputPending) pendingTabNames.push(TEXT_NAME_RULES_TAB_WORDS);
  if (isSynonymInputPending) pendingTabNames.push(TEXT_NAME_RULES_TAB_SYNONYMS);
  if (isAliasInputPending) pendingTabNames.push(TEXT_NAME_RULES_TAB_ALIASES);
  return pendingTabNames;
};

/**
 * Text links in der Fusszeile: offene Eingabe vor Anzahl Änderungen.
 *
 * @param pendingTabNames Tabs mit offener Eingabe, aus `getPendingTabNames`.
 * @param entryChangeCount Anzahl geänderter Einträge.
 * @returns Text oder `null`, wenn es nichts zu melden gibt.
 */
const getFooterStatus = (
  pendingTabNames: string[],
  entryChangeCount: number,
): string | null => {
  if (pendingTabNames.length > 0)
    return TEXT_NAME_RULES_PENDING_INPUT_IN_TABS(pendingTabNames);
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
