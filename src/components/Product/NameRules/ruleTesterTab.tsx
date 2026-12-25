/**
 * Tab «Testen» im Pflege-Dialog: zeigt vor dem Speichern, was der Entwurf
 * bewirkt. Reine Anzeige; den Zustand hält `useRuleTester` im Dialog.
 */
import React, {useState} from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {ButtonProps} from "@mui/material/Button";
import InfoOutlined from "@mui/icons-material/InfoOutlined";

import {
  DuplicateResult,
  NameTestResult,
  UseRuleTesterReturn,
} from "./useRuleTester";
import {PairComparison} from "./compareRuleResults";
import {ResultChange} from "./nameRules.types";
import {HintRow, toHintRows} from "./toHintRows";
import {DuplicatePair} from "../Matching/findDuplicatePairs";
import {
  RULE_TESTER_BUTTON_SEARCH_DUPLICATES as TEXT_RULE_TESTER_BUTTON_SEARCH_DUPLICATES,
  RULE_TESTER_BUTTON_TEST as TEXT_RULE_TESTER_BUTTON_TEST,
  RULE_TESTER_CALCULATION_ERROR as TEXT_RULE_TESTER_CALCULATION_ERROR,
  RULE_TESTER_CHANGE as TEXT_RULE_TESTER_CHANGE,
  RULE_TESTER_COLUMN_DRAFT as TEXT_RULE_TESTER_COLUMN_DRAFT,
  RULE_TESTER_COLUMN_RESULT as TEXT_RULE_TESTER_COLUMN_RESULT,
  RULE_TESTER_COLUMN_SAVED as TEXT_RULE_TESTER_COLUMN_SAVED,
  RULE_TESTER_EXPLANATION as TEXT_RULE_TESTER_EXPLANATION,
  RULE_TESTER_HINT_KIND as TEXT_RULE_TESTER_HINT_KIND,
  RULE_TESTER_DUPLICATES_EXPLANATION as TEXT_RULE_TESTER_DUPLICATES_EXPLANATION,
  RULE_TESTER_DUPLICATES_NEEDS_CHANGES as TEXT_RULE_TESTER_DUPLICATES_NEEDS_CHANGES,
  RULE_TESTER_DUPLICATES_OUTDATED as TEXT_RULE_TESTER_DUPLICATES_OUTDATED,
  RULE_TESTER_DUPLICATES_SUMMARY as TEXT_RULE_TESTER_DUPLICATES_SUMMARY,
  RULE_TESTER_DUPLICATES_TITLE as TEXT_RULE_TESTER_DUPLICATES_TITLE,
  RULE_TESTER_MATERIAL_ERROR as TEXT_RULE_TESTER_MATERIAL_ERROR,
  RULE_TESTER_MORE_PAIRS as TEXT_RULE_TESTER_MORE_PAIRS,
  RULE_TESTER_NAME_FIELD as TEXT_RULE_TESTER_NAME_FIELD,
  RULE_TESTER_NAME_OUTDATED as TEXT_RULE_TESTER_NAME_OUTDATED,
  RULE_TESTER_NAME_TITLE as TEXT_RULE_TESTER_NAME_TITLE,
  RULE_TESTER_NO_CHANGES as TEXT_RULE_TESTER_NO_CHANGES,
  RULE_TESTER_NO_HINTS as TEXT_RULE_TESTER_NO_HINTS,
  RULE_TESTER_PAIR_SECOND as TEXT_RULE_TESTER_PAIR_SECOND,
  RULE_TESTER_PAIRS as TEXT_RULE_TESTER_PAIRS,
  RULE_TESTER_PENDING_INPUT as TEXT_RULE_TESTER_PENDING_INPUT,
  RULE_TESTER_ROWS_CHANGED as TEXT_RULE_TESTER_ROWS_CHANGED,
  RULE_TESTER_ROWS_UNCHANGED as TEXT_RULE_TESTER_ROWS_UNCHANGED,
  RULE_TESTER_VALUE_NONE as TEXT_RULE_TESTER_VALUE_NONE,
  RULE_TESTER_VALUE_SAME as TEXT_RULE_TESTER_VALUE_SAME,
} from "../../../constants/text";
import {useCustomStyles} from "../../../constants/styles";

/** Aktion, deren Rechnung zuletzt gestartet wurde; dort steht die Ladeanzeige. */
enum TesterAction {
  NAME_TEST = "nameTest",
  DUPLICATE_SEARCH = "duplicateSearch",
}

// Höchstens 50 Paare: Bei rund 10'000 Paaren im Bestand bliebe die Liste sonst unlesbar
const MAX_SHOWN_PAIRS = 50;

/* =====================================================================
// Tab
// ===================================================================== */

/** Eigenschaften von `RuleTesterTab`. */
type RuleTesterTabProps = {
  /** Ergebnisse und Aktionen aus `useRuleTester`. */
  tester: UseRuleTesterReturn;
  /** `true`, wenn in einem Formular eine Eingabe noch nicht übernommen ist. */
  hasPendingInput: boolean;
  /** Sperrt beide Aktionen, zum Beispiel während des Speicherns. */
  isDisabled: boolean;
  /** `true`, wenn der Entwurf vom gespeicherten Stand abweicht. */
  hasChanges: boolean;
};

/**
 * Zeigt «Name testen» und «Produkte auf Duplikate prüfen» mit den Hinweisen
 * darüber.
 *
 * Beide Aktionen sind während des Rechnens gesperrt, damit nicht zwei
 * Rechnungen gleichzeitig laufen. Die Ladeanzeige steht im geklickten
 * Button, damit man sieht, was gerade läuft.
 *
 * @returns Inhalt des Tabs.
 * @example
 * <RuleTesterTab tester={tester} hasPendingInput={false} isDisabled={false} hasChanges />
 */
export const RuleTesterTab = ({
  tester,
  hasPendingInput,
  isDisabled,
  hasChanges,
}: RuleTesterTabProps) => {
  const classes = useCustomStyles();
  const [lastAction, setLastAction] = useState<TesterAction>(
    TesterAction.NAME_TEST,
  );
  const isBlocked = isDisabled || tester.isCalculating;

  const handleTestName = (name: string) => {
    setLastAction(TesterAction.NAME_TEST);
    tester.testName(name);
  };
  const handleSearchDuplicates = () => {
    setLastAction(TesterAction.DUPLICATE_SEARCH);
    tester.searchDuplicates();
  };
  const isCalculatingFor = (action: TesterAction) =>
    tester.isCalculating && lastAction === action;

  return (
    <Box sx={classes.ruleTesterTab}>
      {hasPendingInput && (
        <Alert severity="info">{TEXT_RULE_TESTER_PENDING_INPUT}</Alert>
      )}
      {tester.hasMaterialLoadError && (
        <Alert severity="warning">{TEXT_RULE_TESTER_MATERIAL_ERROR}</Alert>
      )}
      {tester.hasCalculationError && (
        <Alert severity="error">{TEXT_RULE_TESTER_CALCULATION_ERROR}</Alert>
      )}
      <Typography variant="body2" color="text.secondary">
        {TEXT_RULE_TESTER_EXPLANATION}
      </Typography>
      <NameTestSection
        nameResult={tester.nameResult}
        hasChanges={hasChanges}
        isBlocked={isBlocked}
        isCalculating={isCalculatingFor(TesterAction.NAME_TEST)}
        onTestName={handleTestName}
      />
      <DuplicateSection
        duplicateResult={tester.duplicateResult}
        hasChanges={hasChanges}
        isBlocked={isBlocked}
        isCalculating={isCalculatingFor(TesterAction.DUPLICATE_SEARCH)}
        onSearch={handleSearchDuplicates}
      />
    </Box>
  );
};

/** Eigenschaften von `BusyButton`: MUI-Button plus Ladezustand. */
type BusyButtonProps = ButtonProps & {
  /** Zeigt die Ladeanzeige im Button und sperrt ihn. */
  isBusy: boolean;
};

/**
 * Button mit Ladeanzeige vor dem Text. Die Breite bleibt gleich, auf dem
 * Handy (volle Breite) verschiebt sich nichts.
 *
 * @returns Button.
 */
const BusyButton = ({isBusy, disabled, ...buttonProps}: BusyButtonProps) => (
  <Button
    {...buttonProps}
    size="small"
    disabled={disabled || isBusy}
    aria-busy={isBusy}
    startIcon={
      isBusy ? <CircularProgress size={16} color="inherit" /> : undefined
    }
  />
);

/* =====================================================================
// Name testen
// ===================================================================== */

/** Eigenschaften von `NameTestSection`. */
type NameTestSectionProps = {
  /** Letzter Namenstest; `null` vor dem ersten. */
  nameResult: NameTestResult | null;
  /** Ob es etwas zu vergleichen gibt; sonst eine Spalte «Ergebnis». */
  hasChanges: boolean;
  /** Sperrt «Testen». */
  isBlocked: boolean;
  /** Zeigt die Ladeanzeige in «Testen». */
  isCalculating: boolean;
  /** Testet den getrimmten Namen. */
  onTestName: (name: string) => void;
};

/**
 * Feld und Button für einen Namen, darunter das Ergebnis.
 *
 * Das Feld startet mit dem zuletzt getesteten Namen, damit er nach einem
 * Tab-Wechsel wieder dasteht.
 *
 * @returns Abschnitt «Name testen».
 */
const NameTestSection = ({
  nameResult,
  hasChanges,
  isBlocked,
  isCalculating,
  onTestName,
}: NameTestSectionProps) => {
  const classes = useCustomStyles();
  const [name, setName] = useState<string>(nameResult?.name ?? "");
  const trimmedName = name.trim();

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onTestName(trimmedName);
  };

  return (
    <Box component="section" sx={classes.ruleTesterSection}>
      <Typography variant="subtitle1" component="h3">
        {TEXT_RULE_TESTER_NAME_TITLE}
      </Typography>
      <Box component="form" onSubmit={handleSubmit} sx={classes.ruleTesterForm}>
        <TextField
          label={TEXT_RULE_TESTER_NAME_FIELD}
          size="small"
          fullWidth
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Box sx={classes.ruleTesterFormActions}>
          <BusyButton
            type="submit"
            variant="contained"
            isBusy={isCalculating}
            disabled={isBlocked || trimmedName === ""}
          >
            {TEXT_RULE_TESTER_BUTTON_TEST}
          </BusyButton>
        </Box>
      </Box>
      {/* Immer da, damit Screenreader ein neues Ergebnis ansagen */}
      <Box aria-live="polite">
        {nameResult !== null && (
          <NameResult nameResult={nameResult} hasChanges={hasChanges} />
        )}
      </Box>
    </Box>
  );
};

/** Eigenschaften von `NameResult`. */
type NameResultProps = {nameResult: NameTestResult; hasChanges: boolean};

/**
 * Ergebnis eines Namenstests: Hinweise, darunter die Zeilen.
 *
 * Ohne Änderungen wären beide Seiten gleich; dann steht das Ergebnis nur
 * einmal da, mit einem Hinweis, wofür es gilt.
 *
 * @returns Ergebnis.
 */
const NameResult = ({nameResult, hasChanges}: NameResultProps) => {
  const classes = useCustomStyles();
  const rows = toHintRows(nameResult.comparison);

  return (
    <Box sx={classes.ruleTesterResult}>
      {nameResult.isOutdated && (
        <Alert severity="info">{TEXT_RULE_TESTER_NAME_OUTDATED}</Alert>
      )}
      {!hasChanges && (
        <Box sx={classes.ruleTesterNotice}>
          <InfoOutlined fontSize="small" />
          <Typography variant="body2">{TEXT_RULE_TESTER_NO_CHANGES}</Typography>
        </Box>
      )}
      {rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {TEXT_RULE_TESTER_NO_HINTS}
        </Typography>
      ) : hasChanges ? (
        <ComparedRows rows={rows} />
      ) : (
        <ResultRows rows={rows} />
      )}
    </Box>
  );
};

/**
 * Zeilen mit beiden Regel-Ständen: Kopfzeile (nur Desktop), geänderte
 * Zeilen, dann «Unverändert».
 *
 * Beide Gruppen nutzen dieselben Spalten wie die Kopfzeile, damit sie auf
 * dem Desktop wie eine Tabelle stehen. Auf dem Handy stapeln die Styles.
 *
 * @returns Zeilen.
 */
const ComparedRows = ({rows}: {rows: HintRow[]}) => {
  const classes = useCustomStyles();
  const changedRows = rows.filter((row) => row.change !== null);
  const unchangedRows = rows.filter((row) => row.change === null);

  return (
    <>
      {/* Für Screenreader nennt jede Zeile ihre Werte selbst */}
      <Box sx={classes.ruleTesterHeader} aria-hidden>
        <span />
        <span>{TEXT_RULE_TESTER_COLUMN_SAVED}</span>
        <span>{TEXT_RULE_TESTER_COLUMN_DRAFT}</span>
      </Box>
      {changedRows.length > 0 && (
        <Box
          component="ul"
          sx={classes.ruleTesterRows}
          aria-label={TEXT_RULE_TESTER_ROWS_CHANGED}
        >
          {changedRows.map((row) => (
            <ChangedRow key={row.kind} row={row} />
          ))}
        </Box>
      )}
      {unchangedRows.length > 0 && (
        <>
          {changedRows.length > 0 && (
            <Typography
              variant="subtitle2"
              component="h4"
              sx={classes.ruleTesterUnchangedTitle}
            >
              {TEXT_RULE_TESTER_ROWS_UNCHANGED}
            </Typography>
          )}
          <Box
            component="ul"
            sx={classes.ruleTesterRows}
            aria-label={TEXT_RULE_TESTER_ROWS_UNCHANGED}
          >
            {unchangedRows.map((row) => (
              <UnchangedRow key={row.kind} row={row} />
            ))}
          </Box>
        </>
      )}
    </>
  );
};

/**
 * Eine geänderte Zeile: Art, beide Werte mit Beschriftung, Chip.
 *
 * Die Beschriftungen sind auf dem Desktop nur für Screenreader da (dort
 * steht die Kopfzeile), auf dem Handy sichtbar.
 *
 * @returns Listenzeile.
 */
const ChangedRow = ({row}: {row: HintRow}) => {
  const classes = useCustomStyles();

  return (
    <Box component="li" sx={classes.ruleTesterChangedRow}>
      <Typography variant="body2" sx={classes.ruleTesterRowLabel}>
        {TEXT_RULE_TESTER_HINT_KIND[row.kind]}
      </Typography>
      <RowValue
        caption={TEXT_RULE_TESTER_COLUMN_SAVED}
        value={row.savedValue}
        area="saved"
      />
      <RowValue
        caption={TEXT_RULE_TESTER_COLUMN_DRAFT}
        value={row.draftValue}
        area="draft"
      />
      {row.change !== null && (
        <Chip
          size="small"
          label={TEXT_RULE_TESTER_CHANGE[row.change]}
          sx={classes.ruleTesterRowChip}
        />
      )}
    </Box>
  );
};

/** Eigenschaften von `RowValue`. */
type RowValueProps = {
  /** Beschriftung, auf dem Desktop nur für Screenreader. */
  caption: string;
  /** Wert; `null` = Art fehlt auf dieser Seite. */
  value: string | null;
  /** Rasterbereich der Zelle. */
  area: "saved" | "draft";
};

/**
 * Ein Wert einer geänderten Zeile, mit Beschriftung; «Keine», wenn die Art
 * auf dieser Seite fehlt.
 *
 * @returns Zelle.
 */
const RowValue = ({caption, value, area}: RowValueProps) => {
  const classes = useCustomStyles();

  return (
    <Box sx={{...classes.ruleTesterRowValue, gridArea: area}}>
      <Typography
        variant="caption"
        component="span"
        sx={classes.ruleTesterCaption}
      >
        {caption}
      </Typography>
      <Typography
        variant="body2"
        sx={
          value === null
            ? classes.ruleTesterValueNone
            : classes.ruleTesterValueChanged
        }
      >
        {value ?? TEXT_RULE_TESTER_VALUE_NONE}
      </Typography>
    </Box>
  );
};

/**
 * Eine unveränderte Zeile: Art, Wert und rechts «gleich» (nur Desktop).
 *
 * @returns Listenzeile.
 */
const UnchangedRow = ({row}: {row: HintRow}) => {
  const classes = useCustomStyles();

  return (
    <Box component="li" sx={classes.ruleTesterUnchangedRow}>
      <Typography variant="body2" sx={classes.ruleTesterRowLabel}>
        {TEXT_RULE_TESTER_HINT_KIND[row.kind]}
      </Typography>
      <Typography variant="body2" sx={classes.ruleTesterRowValue}>
        {row.savedValue}
      </Typography>
      <Typography variant="body2" sx={classes.ruleTesterValueSame}>
        {TEXT_RULE_TESTER_VALUE_SAME}
      </Typography>
    </Box>
  );
};

/**
 * Zeilen ohne Vergleich: Art und Wert, unter dem Titel «Ergebnis».
 *
 * @returns Zeilen.
 */
const ResultRows = ({rows}: {rows: HintRow[]}) => {
  const classes = useCustomStyles();

  return (
    <>
      <Box sx={classes.ruleTesterHeaderSingle} aria-hidden>
        <span />
        <span>{TEXT_RULE_TESTER_COLUMN_RESULT}</span>
      </Box>
      <Box
        component="ul"
        sx={classes.ruleTesterRows}
        aria-label={TEXT_RULE_TESTER_COLUMN_RESULT}
      >
        {rows.map((row) => (
          <Box component="li" key={row.kind} sx={classes.ruleTesterResultRow}>
            <Typography variant="body2" sx={classes.ruleTesterRowLabel}>
              {TEXT_RULE_TESTER_HINT_KIND[row.kind]}
            </Typography>
            <Typography variant="body2" sx={classes.ruleTesterRowValue}>
              {row.draftValue}
            </Typography>
          </Box>
        ))}
      </Box>
    </>
  );
};

/* =====================================================================
// Produkte auf Duplikate prüfen
// ===================================================================== */

/** Eigenschaften von `DuplicateSection`. */
type DuplicateSectionProps = {
  /** Letzte Suche; `null` vor der ersten. */
  duplicateResult: DuplicateResult | null;
  /** Ohne Änderungen ist die Suche gesperrt. */
  hasChanges: boolean;
  /** Sperrt «Duplikate suchen». */
  isBlocked: boolean;
  /** Zeigt die Ladeanzeige in «Duplikate suchen». */
  isCalculating: boolean;
  /** Startet die Suche. */
  onSearch: () => void;
};

/**
 * Button «Duplikate suchen», darunter Zusammenfassung und geänderte Paare.
 *
 * Ohne Änderungen ist der Button gesperrt: Das Ergebnis wäre immer «keine
 * Änderung», und die Suche kostet spürbar Zeit.
 *
 * @returns Abschnitt «Produkte auf Duplikate prüfen».
 */
const DuplicateSection = ({
  duplicateResult,
  hasChanges,
  isBlocked,
  isCalculating,
  onSearch,
}: DuplicateSectionProps) => {
  const classes = useCustomStyles();

  return (
    <Box component="section" sx={classes.ruleTesterSection}>
      <Typography variant="subtitle1" component="h3">
        {TEXT_RULE_TESTER_DUPLICATES_TITLE}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {TEXT_RULE_TESTER_DUPLICATES_EXPLANATION}
      </Typography>
      <Box sx={classes.ruleTesterDuplicateActions}>
        <BusyButton
          variant="outlined"
          isBusy={isCalculating}
          disabled={isBlocked || !hasChanges}
          onClick={onSearch}
        >
          {TEXT_RULE_TESTER_BUTTON_SEARCH_DUPLICATES}
        </BusyButton>
        {!hasChanges && (
          <Typography variant="body2" color="text.secondary">
            {TEXT_RULE_TESTER_DUPLICATES_NEEDS_CHANGES}
          </Typography>
        )}
      </Box>
      <Box aria-live="polite">
        {duplicateResult !== null && (
          <DuplicateResultView duplicateResult={duplicateResult} />
        )}
      </Box>
    </Box>
  );
};

/**
 * Ergebnis der Duplikat-Suche: Hinweis, Zusammenfassung, Paare.
 *
 * @returns Ergebnis.
 */
const DuplicateResultView = ({
  duplicateResult,
}: {
  duplicateResult: DuplicateResult;
}) => {
  const classes = useCustomStyles();
  const {added, removed} = duplicateResult.comparison;

  return (
    <Box sx={classes.ruleTesterResult}>
      {duplicateResult.isOutdated && (
        <Alert severity="info">{TEXT_RULE_TESTER_DUPLICATES_OUTDATED}</Alert>
      )}
      <Typography>
        {TEXT_RULE_TESTER_DUPLICATES_SUMMARY(added.length, removed.length)}
      </Typography>
      <PairList comparison={duplicateResult.comparison} />
    </Box>
  );
};

/** Ein Paar mit seiner Markierung. */
type MarkedPair = {pair: DuplicatePair; change: ResultChange};

/**
 * Eine Liste aller geänderten Paare, neue zuerst, gekürzt auf die ersten
 * Einträge; der Rest als Satz.
 *
 * @returns Liste oder `null`, wenn sich nichts ändert.
 */
const PairList = ({comparison}: {comparison: PairComparison}) => {
  const classes = useCustomStyles();
  const markedPairs: MarkedPair[] = [
    ...comparison.added.map((pair) => ({pair, change: ResultChange.ADDED})),
    ...comparison.removed.map((pair) => ({
      pair,
      change: ResultChange.REMOVED,
    })),
  ];
  if (markedPairs.length === 0) return null;

  const shownPairs = markedPairs.slice(0, MAX_SHOWN_PAIRS);
  const hiddenCount = markedPairs.length - shownPairs.length;

  return (
    <>
      <List aria-label={TEXT_RULE_TESTER_PAIRS} disablePadding>
        {shownPairs.map(({pair, change}) => (
          <ListItem
            key={`${pair.productA.uid}|${pair.productB.uid}`}
            disableGutters
            sx={classes.ruleTesterPairRow}
          >
            <ListItemText
              primary={pair.productA.name}
              secondary={TEXT_RULE_TESTER_PAIR_SECOND(pair.productB.name)}
            />
            <Chip size="small" label={TEXT_RULE_TESTER_CHANGE[change]} />
          </ListItem>
        ))}
      </List>
      {hiddenCount > 0 && (
        <Typography variant="body2" color="text.secondary">
          {TEXT_RULE_TESTER_MORE_PAIRS(hiddenCount)}
        </Typography>
      )}
    </>
  );
};
