import {Theme} from "@mui/material/styles";

/**
 * Styles der Hinweise beim Erstellen eines Produkts oder Materials, geordnet
 * wie das Bauteil: Bereich, Ladezeile, Karte, Titel, Vorschlagsliste, dann die
 * Fusszeile des Dialogs.
 * Ausgelagert aus `styles.ts` und dort in `useCustomStyles()` eingehängt.
 *
 * Lange Namen werden mit «…» gekürzt statt die Karte zu verbreitern, damit auf
 * dem Handy nichts waagrecht scrollt.
 *
 * @param theme Das aktive MUI-Theme.
 * @returns Style-Objekte für die `sx`-Prop.
 */
export const getNameCheckStyles = (theme: Theme) => {
  return {
    /** Bereich unter dem Namensfeld, Karten untereinander. */
    nameCheckHints: {
      display: "flex",
      flexDirection: "column",
      gap: theme.spacing(1),
      mt: theme.spacing(1),
    },
    /** Spinner und Ladetext auf einer Zeile. */
    nameCheckPreparing: {
      display: "flex",
      alignItems: "center",
      gap: theme.spacing(1),
    },
    // Ohne `flexGrow` wäre die Liste nur so breit wie ihr Inhalt und «Verwenden»
    // stünde nicht rechts; `minWidth: 0` lässt lange Namen schrumpfen
    nameCheckCard: {"& .MuiAlert-message": {flexGrow: 1, minWidth: 0}},
    /** Titel als Klapp-Button auf dem Handy; soll wie der Titel aussehen. */
    nameCheckToggle: {
      width: "100%",
      justifyContent: "flex-start",
      textAlign: "left",
      gap: theme.spacing(0.5),
      font: "inherit",
    },
    /** Name eines Vorschlags, einzeilig mit «…». */
    nameCheckSuggestionName: {
      "& .MuiListItemText-primary": {
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      },
    },
    // Der Name weicht, nicht der Button: «…» steht direkt vor «Verwenden»
    nameCheckUseButton: {flexShrink: 0},
    // Einzelne Aktion unter dem Satz; `ml: -1` gleicht den Innenabstand des
    // Text-Buttons aus, damit seine Schrift bündig mit dem Satz beginnt
    nameCheckAction: {mt: 0.5, ml: -1},
    /**
     * Sperrgrund: eigene Zeile über den Buttons. Im Dialog (`maxWidth="sm"`)
     * passen Satz und Buttons auch auf dem Desktop nicht nebeneinander.
     */
    nameCheckBlockedReason: {
      flexBasis: "100%",
    },
    // Fusszeile darf umbrechen; Innenabstand wie der Inhalt (24 px statt 8 px),
    // damit Grund und Buttons bündig mit den Feldern sind
    nameCheckDialogActions: {flexWrap: "wrap", px: 3},
  };
};
