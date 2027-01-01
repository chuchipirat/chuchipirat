/**
 * Hinweise unter dem Namensfeld beim Erstellen oder Umbenennen eines Produkts
 * oder Materials.
 *
 * Reine Anzeige: Die Hinweise kommen fertig aus der Abgleich-Logik, die
 * Aktionen gehen über Callbacks an den Dialog.
 */
import React, {useState} from "react";
import {NameHint, NameHintKind} from "../Matching/nameHint.types";
import {
  MatchCandidate,
  MatchSource,
  NameProperty,
  ProductMatch,
} from "../Matching/productMatching.types";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import CircularProgress from "@mui/material/CircularProgress";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import {useTheme} from "@mui/material/styles";
import {
  NAME_CHECK_USE as TEXT_NAME_CHECK_USE,
  NAME_CHECK_DETAIL_REPLACE as TEXT_NAME_CHECK_DETAIL_REPLACE,
  NAME_CHECK_PREPARING as TEXT_NAME_CHECK_PREPARING,
  NAME_CHECK_USE_NAMED as TEXT_NAME_CHECK_USE_NAMED,
  NAME_CHECK_SHOW_LESS as TEXT_NAME_CHECK_SHOW_LESS,
  NAME_CHECK_SHOW_MORE as TEXT_NAME_CHECK_SHOW_MORE,
  NAME_CHECK_PROPERTY_CONFLICT_TEXT,
} from "../../../constants/text";
import {visibleHints} from "./nameHintDisplay";
import {hintText, hintTitle} from "./nameHintTexts";
import ExpandLessOutlined from "@mui/icons-material/ExpandLessOutlined";
import ExpandMoreOutlined from "@mui/icons-material/ExpandMoreOutlined";
import {useCustomStyles} from "../../../constants/styles";
import {DietProperties} from "../product.types";
import {findPropertyConflict} from "./propertyConflict";

/**
 * Arten, die genau einen Vorschlag direkt als Button «{Name} verwenden»
 * zeigen; beim deaktivierten Namen ist es der Ersatz.
 */
const SINGLE_SUGGESTION_KINDS = [
  NameHintKind.EXACT_PRODUCT,
  NameHintKind.CONTAINS_PRODUCT,
  NameHintKind.ALIAS,
  NameHintKind.DEACTIVATED_PRODUCT,
];

/** Arten mit Vorschlagsliste; die ersten beiden nur bei mehr als einem Vorschlag. */
const LIST_KINDS = [
  ...SINGLE_SUGGESTION_KINDS,
  NameHintKind.SIMILAR_PRODUCT,
  NameHintKind.BRAND,
];

/** Vorschläge, die eine Liste zeigt, bevor «weitere anzeigen» nötig ist. */
const VISIBLE_SUGGESTIONS = 3;

/** Props von `NameHints`. */
export type NameHintsProps = {
  /** Hinweise aus `buildNameHints`, in der Reihenfolge der Logik. */
  hints: NameHint[];
  /** Liste, in der erstellt wird; bestimmt Texte und ausgeblendete Arten. */
  target: MatchSource;
  /** Eingegebener Name, für Sätze ohne bestehenden Eintrag. */
  enteredName: string;
  /** Ob Index und Vokabular noch geladen werden. */
  isPreparing: boolean;
  /**
   * Gewählte Produkteigenschaft im Dialog; mit `onResolveProperty` zeigt die
   * Eigenschafts-Karte einen Widerspruch zum Namen samt Button zum Lösen.
   */
  dietProperties?: DietProperties;
  /**
   * Bestehenden Eintrag statt eines neuen verwenden. Fehlt er (zum Beispiel
   * beim Umbenennen), zeigen die Karten keine «Verwenden»-Buttons.
   */
  onUseSuggestion?: (candidate: MatchCandidate) => void;
  /** Namensfeld auf diesen Namen setzen (Zubereitung entfernen). */
  onReplaceName: (name: string) => void;
  /** Produkteigenschaft an die Eigenschaft im Namen anpassen. */
  onResolveProperty?: (property: NameProperty) => void;
};

/**
 * Zeigt die Hinweise zum eingegebenen Namen als Karten, blockierende rot,
 * übrige blau.
 *
 * Der Bereich ist immer im DOM und mit `aria-live="polite"` markiert: Ein
 * Live-Bereich muss vor der Änderung existieren, sonst liest der Screenreader
 * den ersten Hinweis nicht vor. Auf dem Handy sind ab dem zweiten Hinweis alle
 * nicht blockierenden eingeklappt.
 *
 * Mit `dietProperties` und `onResolveProperty` vergleicht die Eigenschafts-Karte
 * das Wort im Namen mit der gewählten Produkteigenschaft und bietet bei einem
 * Widerspruch einen Button zum Lösen an.
 *
 * @param props Siehe `NameHintsProps`.
 * @returns Bereich mit Ladetext oder Hinweis-Karten, leer ohne Hinweise.
 * @example
 * <NameHints hints={hints} target="product" enteredName={name}
 *   isPreparing={isPreparing} onUseSuggestion={useExisting}
 *   onReplaceName={setName} />
 */

export const NameHints = ({
  hints,
  target,
  enteredName,
  isPreparing,
  dietProperties,
  onUseSuggestion,
  onReplaceName,
  onResolveProperty,
}: NameHintsProps) => {
  const theme = useTheme();
  const classes = useCustomStyles();
  // Hier `useMediaQuery` statt Breakpoint im CSS: Auf dem Handy ändert sich das
  // Verhalten (einklappen, Button mit aria-expanded), nicht nur das Aussehen
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"), {noSsr: true});

  return (
    <Box aria-live="polite" sx={classes.nameCheckHints}>
      {isPreparing ? (
        <Box sx={classes.nameCheckPreparing}>
          <CircularProgress size={16} />
          <Typography>{TEXT_NAME_CHECK_PREPARING}</Typography>
        </Box>
      ) : (
        visibleHints(hints, target).map((hint, index) => (
          <NameHintCard
            key={hint.kind}
            hint={hint}
            target={target}
            enteredName={enteredName}
            isCollapsible={isMobile && index > 0 && !hint.blocking}
            dietProperties={dietProperties}
            onUseSuggestion={onUseSuggestion}
            onReplaceName={onReplaceName}
            onResolveProperty={onResolveProperty}
          />
        ))
      )}
    </Box>
  );
};

/** Props einer Hinweis-Karte. */
type NameHintCardProps = {
  hint: NameHint;
  target: MatchSource;
  enteredName: string;
  /** Ob die Karte eingeklappt starten und sich auf- und zuklappen lässt. */
  isCollapsible: boolean;
  /** Gewählte Produkteigenschaft, siehe `NameHintsProps`. */
  dietProperties?: DietProperties;
  onUseSuggestion?: (candidate: MatchCandidate) => void;
  onReplaceName: (name: string) => void;
  /** Produkteigenschaft anpassen, siehe `NameHintsProps`. */
  onResolveProperty?: (property: NameProperty) => void;
};

/**
 * Eine Karte mit Titel, Satz und Aktion.
 *
 * Der Zustand «aufgeklappt» liegt in der Karte; weil der Schlüssel die Art ist,
 * bleibt er erhalten, wenn beim Tippen ein Hinweis davor wegfällt.
 * Eingeklappt sind Satz und Aktion nicht im DOM, also auch nicht per Tab
 * erreichbar.
 *
 * Widerspricht eine Eigenschaft im Namen der Produkteigenschaft, ersetzt der
 * Widerspruchs-Satz den gewöhnlichen, und der Button zum Lösen steht an der
 * Stelle der Aktion (Eigenschafts-Hinweise haben sonst keine).
 *
 * @param props Siehe `NameHintCardProps`.
 * @returns MUI-`Alert` mit `role="note"` statt der Standardrolle `alert`, die
 * bei jedem Tastendruck vorlesen und unterbrechen würde.
 */
const NameHintCard = ({
  hint,
  target,
  enteredName,
  isCollapsible,
  dietProperties,
  onUseSuggestion,
  onReplaceName,
  onResolveProperty,
}: NameHintCardProps) => {
  const classes = useCustomStyles();
  const [isExpanded, setIsExpanded] = useState(false);
  const isOpen = !isCollapsible || isExpanded;

  // Eigene Konstante: In `onClick` bleibt sie eingeengt, `hint.property` nicht
  const property = hint.property;

  // Widerspruch nur, wenn der Dialog ihn auch lösen kann
  const conflict =
    property && dietProperties && onResolveProperty
      ? findPropertyConflict(property, dietProperties)
      : null;

  const cardText = conflict
    ? NAME_CHECK_PROPERTY_CONFLICT_TEXT(hint.word ?? "", conflict.currentLabel)
    : hintText(hint, target, enteredName);

  return (
    <Alert
      role="note"
      severity={hint.blocking ? "error" : "info"}
      sx={classes.nameCheckCard}
    >
      {isCollapsible ? (
        <AlertTitle>
          <ButtonBase
            aria-expanded={isOpen}
            onClick={() => setIsExpanded((expanded) => !expanded)}
            sx={classes.nameCheckToggle}
          >
            {isOpen ? <ExpandLessOutlined /> : <ExpandMoreOutlined />}
            {hintTitle(hint, target)}
          </ButtonBase>
        </AlertTitle>
      ) : (
        <AlertTitle>{hintTitle(hint, target)}</AlertTitle>
      )}
      {isOpen && (
        <>
          <Typography variant="body2">{cardText}</Typography>
          {conflict && property && onResolveProperty && (
            <Button
              onClick={() => onResolveProperty(property)}
              sx={classes.nameCheckAction}
            >
              {conflict.resolveLabel}
            </Button>
          )}
          <HintActions
            hint={hint}
            onUseSuggestion={onUseSuggestion}
            onReplaceName={onReplaceName}
          />
        </>
      )}
    </Alert>
  );
};

/** Props der Aktion einer Karte. */
type HintActionsProps = {
  hint: NameHint;
  onUseSuggestion?: (candidate: MatchCandidate) => void;
  onReplaceName: (name: string) => void;
};

/**
 * Aktion einer Karte: Name ohne Zubereitung übernehmen, einen einzelnen
 * Vorschlag verwenden oder aus einer Liste wählen. «Name ändern» braucht
 * `onUseSuggestion` nicht und steht darum vor der Prüfung auf den Callback.
 *
 * @param props Hinweis und Callbacks.
 * @returns Button, Vorschlagsliste oder `null` bei reinen Hinweisen und
 * ohne `onUseSuggestion`.
 */
const HintActions = ({
  hint,
  onUseSuggestion,
  onReplaceName,
}: HintActionsProps) => {
  const classes = useCustomStyles();
  const replacementName = hint.replacementName;

  // Zubereitung: Name ohne Zubereitungswörter übernehmen
  if (hint.kind === NameHintKind.DETAIL_WORD && replacementName) {
    return (
      <Button
        onClick={() => onReplaceName(replacementName)}
        sx={classes.nameCheckAction}
      >
        {TEXT_NAME_CHECK_DETAIL_REPLACE(replacementName)}
      </Button>
    );
  }

  // Ohne Callback lässt sich nichts verwenden (Umbenennen): nur Titel und Satz
  if (onUseSuggestion === undefined) return null;

  // Genau ein Vorschlag: direkt als Button mit Namen
  const [onlySuggestion] = hint.suggestions;
  if (
    SINGLE_SUGGESTION_KINDS.includes(hint.kind) &&
    hint.suggestions.length === 1
  ) {
    return (
      <Button
        onClick={() => onUseSuggestion(onlySuggestion.candidate)}
        sx={classes.nameCheckAction}
      >
        {TEXT_NAME_CHECK_USE_NAMED(onlySuggestion.candidate.name)}
      </Button>
    );
  }

  if (LIST_KINDS.includes(hint.kind) && hint.suggestions.length > 0) {
    return (
      <SuggestionList
        suggestions={hint.suggestions}
        onUseSuggestion={onUseSuggestion}
      />
    );
  }

  return null;
};

/** Props der Vorschlagsliste. */
type SuggestionListProps = {
  suggestions: ProductMatch[];
  onUseSuggestion: (candidate: MatchCandidate) => void;
};

/**
 * Vorschläge mit je einem «Verwenden»; zuerst drei, der Rest über
 * «weitere anzeigen». Jedes «Verwenden» trägt den Namen im `aria-label`,
 * sonst hörte man nur «Verwenden, Verwenden, Verwenden».
 *
 * @param props Vorschläge in der Reihenfolge der Logik und Callback.
 * @returns Liste und, falls nötig, Button zum Auf- und Zuklappen.
 */
const SuggestionList = ({
  suggestions,
  onUseSuggestion,
}: SuggestionListProps) => {
  const classes = useCustomStyles();
  const [isExpanded, setIsExpanded] = useState(false);

  const visibleSuggestions = isExpanded
    ? suggestions
    : suggestions.slice(0, VISIBLE_SUGGESTIONS);

  const hiddenCount = suggestions.length - VISIBLE_SUGGESTIONS;

  return (
    <>
      <List dense disablePadding>
        {visibleSuggestions.map((suggestion) => (
          <ListItem key={suggestion.candidate.uid} disableGutters>
            <ListItemText
              primary={suggestion.candidate.name}
              sx={classes.nameCheckSuggestionName}
            />
            <Button
              onClick={() => onUseSuggestion(suggestion.candidate)}
              aria-label={TEXT_NAME_CHECK_USE_NAMED(suggestion.candidate.name)}
              sx={classes.nameCheckUseButton}
            >
              {TEXT_NAME_CHECK_USE}
            </Button>
          </ListItem>
        ))}
      </List>
      {hiddenCount > 0 && (
        <Button
          onClick={() => setIsExpanded((expanded) => !expanded)}
          aria-expanded={isExpanded}
        >
          {isExpanded
            ? TEXT_NAME_CHECK_SHOW_LESS
            : TEXT_NAME_CHECK_SHOW_MORE(hiddenCount)}
        </Button>
      )}
    </>
  );
};
