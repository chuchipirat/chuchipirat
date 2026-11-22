import {Theme} from "@mui/material/styles";

/**
 * Styles des Dialogs «Wortliste und Synonyme».
 * Ausgelagert aus `styles.ts` und dort in `useCustomStyles()` eingehängt.
 *
 * Handy und Desktop unterscheiden sich nur über Breakpoints im CSS, nicht über
 * `useMediaQuery` in den Komponenten: ein Mechanismus, und die Tests sehen
 * dieselbe Struktur wie der Browser.
 *
 * @param theme - Das aktive MUI-Theme.
 * @returns Style-Objekte für die `sx`-Prop.
 */
export const getNameRulesStyles = (theme: Theme) => {
  const mobile = theme.breakpoints.down("sm");
  const arrowColumnWidth = theme.spacing(3); // 24px
  // Platz für «Abbrechen» + «Übernehmen» (klein) im Formular; die Liste nutzt dieselbe
  // Spalte für Markierung + Papierkorb, damit Formular und Liste bündig bleiben
  const actionsColumnWidth = theme.spacing(25); // 200px
  const fieldHeight = 40; // Höhe eines TextFields mit size="small"
  const columnGap = theme.spacing(2);
  const textInset = theme.spacing(1.75); // 14px, entspricht dem Innenabstand der TextFields

  // Formular, Kopfzeile und Liste teilen sich Spalten und Abstände, damit sie bündig stehen
  const synonymGridColumns = `minmax(0, 1fr) ${arrowColumnWidth} minmax(0, 1fr) ${actionsColumnWidth}`;

  // Buttons rechts neben den Feldern; auf dem Handy volle Breite und gross genug für den Finger
  const formActions = {
    height: fieldHeight,
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: theme.spacing(1),
  };
  // Nur für Screenreader: unsichtbar, aber im Text (wie MUIs visuallyHidden)
  const visuallyHidden = {
    position: "absolute",
    // Als Text: Zahlen bis 1 liest `sx` als Anteil (1 = 100%)
    width: "1px",
    height: "1px",
    margin: "-1px",
    padding: 0,
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
    whiteSpace: "nowrap",
    border: 0,
  };

  // Ergebnis von «Name testen»: Art · gespeichert · mit Änderungen · Chip
  const chipColumnWidth = theme.spacing(11); // 88px, Platz für den Chip «Geändert»
  const resultGrid = {
    display: "grid",
    gridTemplateColumns: `minmax(0, 0.7fr) minmax(0, 1fr) minmax(0, 1fr) ${chipColumnWidth}`,
    gridTemplateAreas: `"label saved draft chip"`,
    columnGap,
    paddingInline: theme.spacing(1),
  };
  const resultGridSingle = {
    display: "grid",
    gridTemplateColumns: `minmax(0, 0.7fr) minmax(0, 2fr)`,
    gridTemplateAreas: `"label saved"`,
    columnGap,
    paddingInline: theme.spacing(1),
  };
  const mobileLabelWidth = theme.spacing(14); // 112px, reicht für «In der anderen Liste» zweizeilig

  const formActionsMobile = {
    height: "auto",
    "& > .MuiButton-root": {flex: 1, minHeight: 44},
  };

  return {
    /* ------------------------------------------
    // Dialog: Fusszeile
    // ------------------------------------------ */
    nameRulesFooter: {
      flex: 1, // füllt den Footer-Container, falls dieser eine Flex-Zeile ist
      display: "flex",
      alignItems: "center",
      gap: theme.spacing(2),
      [mobile]: {
        flexDirection: "column",
        alignItems: "stretch",
        gap: theme.spacing(1),
      },
    },
    nameRulesFooterButtons: {
      display: "flex",
      gap: theme.spacing(1),
      marginLeft: "auto", // Buttons bleiben rechts, auch wenn der Text fehlt
      [mobile]: {
        marginLeft: 0,
        "& > .MuiButton-root": {
          flex: 1,
          minWidth: 0,
          minHeight: 44,
          paddingInline: theme.spacing(1),
        },
      },
    },
    nameRulesTabs: {
      borderBottom: 1,
      borderColor: "divider",
    },

    nameRulesAlert: {
      marginTop: theme.spacing(2),
    },
    nameRulesLoading: {
      display: "flex",
      justifyContent: "center",
      padding: theme.spacing(4),
    },

    /* ------------------------------------------
    // Synonyme: Erklärung und Formular
    // ------------------------------------------ */
    nameRulesExplanation: {
      marginTop: theme.spacing(1),
      marginBottom: theme.spacing(2),
    },
    synonymFormGrid: {
      display: "grid",
      gridTemplateColumns: synonymGridColumns,
      alignItems: "start",
      columnGap,
      rowGap: theme.spacing(1),
      paddingTop: theme.spacing(1), // sonst schneidet der Dialog das Label des fokussierten Felds ab
      [mobile]: {
        gridTemplateColumns: "1fr",
        rowGap: theme.spacing(2),
      },
    },
    synonymFormArrow: {
      height: fieldHeight, // damit der Pfeil mittig neben den Feldern steht
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: theme.palette.text.secondary,
      [mobile]: {
        display: "none",
      },
    },
    synonymFormActions: {
      ...formActions,
      [mobile]: formActionsMobile,
    },
    /* ------------------------------------------
    // Synonyme: Liste
    // ------------------------------------------ */
    nameRulesList: {
      marginTop: theme.spacing(2),
    },
    // Auf dem Handy steht ein Titel statt der Spaltenköpfe (die Namen stehen dort untereinander)
    synonymListTitle: {
      display: "none",
      [mobile]: {display: "block"},
    },
    synonymListHeader: {
      display: "grid",
      gridTemplateColumns: synonymGridColumns,
      columnGap,
      alignItems: "center",
      height: theme.spacing(4),
      borderBottom: `1px solid ${theme.palette.divider}`,
      color: theme.palette.text.secondary,
      "& > :nth-of-type(1), & > :nth-of-type(3)": {
        paddingLeft: textInset,
      },
      [mobile]: {display: "none"},
    },
    nameRulesListSubheader: {
      // Deckendes Grau, heller als der Dialog, statt background.paper (fast schwarz)
      backgroundColor:
        theme.palette.mode === "dark"
          ? theme.palette.grey[800]
          : theme.palette.grey[100],
      color: theme.palette.text.primary,
      typography: "subtitle2",
      lineHeight: theme.spacing(6),
      paddingLeft: textInset,
      // Auf dem Handy rücken die Zeilen weiter ein; der Titel bleibt bündig dazu
      [mobile]: {paddingLeft: theme.spacing(2)},
    },
    nameWordKindOption: {whiteSpace: "normal"}, // lange Hinweise dürfen umbrechen
    nameRulesListItem: {
      // MUI setzt bei secondaryAction padding-right: 48px auf den Button: gleich spezifisch überschreiben
      "& > .MuiListItemButton-root": {
        // Breite der rechten Spalte plus Spaltenabstand, wie in Formular und Kopfzeile
        paddingRight: `calc(${actionsColumnWidth} + ${columnGap})`,
      },
    },
    nameRulesListItemButton: {
      display: "grid",
      gridTemplateColumns: `minmax(0, 1fr) ${arrowColumnWidth} minmax(0, 1fr)`,
      gridTemplateAreas: `"first arrow second"`,
      columnGap,
      alignItems: "center",
      minHeight: theme.spacing(6),
      padding: 0,
      borderBottom: `1px solid ${theme.palette.divider}`,
      "& .MuiListItemText-root": {margin: 0, paddingLeft: textInset},
      // Handy: erster Begriff oben, darunter Pfeil und zweiter Begriff
      [mobile]: {
        gridTemplateColumns: `auto minmax(0, 1fr)`,
        gridTemplateAreas: `"first first" "arrow second"`,
        alignContent: "center", // Zeilen nicht strecken, Block mittig in der Zeile
        columnGap: theme.spacing(0.5),
        minHeight: theme.spacing(8),
        paddingLeft: theme.spacing(2),
        "& .MuiListItemText-root": {paddingLeft: 0},
      },
    },
    nameRulesListItemFirst: {
      gridArea: "first",
    },
    nameRulesListItemSecond: {
      gridArea: "second",
      [mobile]: {
        "& .MuiListItemText-primary": {
          color: theme.palette.text.secondary,
          fontSize: theme.typography.body2.fontSize,
        },
      },
    },
    nameRulesListItemArrow: {
      gridArea: "arrow",
      justifySelf: "center",
      fontSize: theme.typography.pxToRem(20),
      color: theme.palette.text.secondary,
      [mobile]: {
        fontSize: theme.typography.pxToRem(16),
      },
    },
    nameRulesListItemActions: {
      display: "flex",
      alignItems: "center",
      gap: theme.spacing(0.5),
    },
    /* ------------------------------------------
      // Wortliste: Formular
      // ------------------------------------------ */
    nameWordFormGrid: {
      display: "grid",
      // Wort · Art · Zusatzfeld · Aktionen; die Spalte des Zusatzfelds bleibt leer, wenn die Art keines hat
      gridTemplateColumns: `repeat(3, minmax(0, 1fr)) ${actionsColumnWidth}`,
      alignItems: "start",
      columnGap,
      rowGap: theme.spacing(1),
      paddingTop: theme.spacing(1), // sonst schneidet der Dialog das Label des fokussierten Felds ab
      [mobile]: {
        gridTemplateColumns: "1fr",
        rowGap: theme.spacing(2),
      },
    },
    nameWordFormActions: {
      ...formActions,
      // Fest in der letzten Spalte: ohne Zusatzfeld rutschten die Buttons sonst in dessen Spalte
      gridColumn: "-2 / -1",
      [mobile]: {...formActionsMobile, gridColumn: "auto"},
    },
    /* ------------------------------------------
    // Regel testen
    // ------------------------------------------ */
    // Abstände über `gap` statt Margins: Hinweise erscheinen und verschwinden,
    // der Rhythmus bleibt trotzdem gleich
    ruleTesterTab: {
      display: "flex",
      flexDirection: "column",
      gap: theme.spacing(3),
      paddingTop: theme.spacing(2),
    },
    ruleTesterSection: {
      display: "flex",
      flexDirection: "column",
      gap: theme.spacing(1),
    },
    // Feld volle Breite, Button rechts in derselben Spalte wie in den anderen Tabs
    ruleTesterForm: {
      display: "grid",
      gridTemplateColumns: `minmax(0, 1fr) ${actionsColumnWidth}`,
      alignItems: "start",
      columnGap,
      paddingTop: theme.spacing(1), // sonst schneidet der Dialog das Label des fokussierten Felds ab
      [mobile]: {
        gridTemplateColumns: "1fr",
        rowGap: theme.spacing(2),
      },
    },
    ruleTesterFormActions: {
      ...formActions,
      [mobile]: formActionsMobile,
    },
    // Button und Hinweis nebeneinander; auf dem Handy Button volle Breite, Hinweis darunter
    ruleTesterImpactActions: {
      display: "flex",
      alignItems: "center",
      flexWrap: "wrap",
      gap: theme.spacing(2),
      [mobile]: {
        flexDirection: "column",
        alignItems: "stretch",
        gap: theme.spacing(1),
        "& > .MuiButton-root": {minHeight: 44},
      },
    },
    ruleTesterResult: {
      display: "flex",
      flexDirection: "column",
      gap: theme.spacing(1),
      marginTop: theme.spacing(1), // Ergebnis sichtbar vom Formular abgesetzt
    },
    ruleTesterNotice: {
      display: "flex",
      alignItems: "flex-start",
      gap: theme.spacing(1),
      color: theme.palette.text.secondary,
    },
    // Ergebnis-Zeilen: Kopfzeile und Zeilen teilen dieselben Spalten, damit sie
    // auf dem Desktop wie eine Tabelle stehen, obwohl jede Zeile ein eigenes Raster ist
    ruleTesterHeader: {
      ...resultGrid,
      typography: "subtitle2",
      paddingBlock: theme.spacing(0.5),
      borderBottom: `1px solid ${theme.palette.divider}`,
      [mobile]: {display: "none"}, // auf dem Handy beschriftet jede Zeile ihre Werte
    },
    ruleTesterHeaderSingle: {
      ...resultGridSingle,
      typography: "subtitle2",
      paddingBlock: theme.spacing(0.5),
      borderBottom: `1px solid ${theme.palette.divider}`,
      [mobile]: {display: "none"},
    },
    ruleTesterRows: {
      listStyle: "none",
      margin: 0,
      padding: 0,
      display: "flex",
      flexDirection: "column",
      gap: theme.spacing(0.5), // hervorgehobene Zeilen kleben sonst aneinander
    },
    ruleTesterRowLabel: {
      gridArea: "label",
      color: theme.palette.text.secondary,
    },
    ruleTesterChangedRow: {
      ...resultGrid,
      alignItems: "center",
      paddingBlock: theme.spacing(1),
      borderRadius: theme.shape.borderRadius,
      // Hervorhebung zusätzlich zum Chip; die Farbe allein trägt keine Information
      backgroundColor: theme.palette.action.selected,
      [mobile]: {
        gridTemplateColumns: "minmax(0, 1fr) auto",
        gridTemplateAreas: `"label chip" "saved saved" "draft draft"`,
        rowGap: theme.spacing(0.5),
      },
    },
    ruleTesterUnchangedRow: {
      ...resultGrid,
      paddingBlock: theme.spacing(0.75),
      [mobile]: {
        gridTemplateColumns: `${mobileLabelWidth} minmax(0, 1fr)`,
        gridTemplateAreas: `"label saved"`,
      },
    },
    ruleTesterResultRow: {
      ...resultGridSingle,
      paddingBlock: theme.spacing(0.75),
      [mobile]: {
        gridTemplateColumns: `${mobileLabelWidth} minmax(0, 1fr)`,
      },
    },
    ruleTesterRowChip: {
      gridArea: "chip",
      justifySelf: "end",
    },
    // Auf dem Desktop nennt die Kopfzeile die Spalte; die Beschriftung bleibt
    // für Screenreader im Text, wird aber nicht gezeigt
    ruleTesterCaption: {
      ...visuallyHidden,
      [mobile]: {
        position: "static",
        width: "auto",
        height: "auto",
        margin: 0,
        overflow: "visible",
        clip: "auto",
        whiteSpace: "normal",
        display: "block",
        color: theme.palette.text.secondary,
      },
    },
    ruleTesterValueChanged: {
      fontWeight: theme.typography.fontWeightMedium,
    },
    ruleTesterValueNone: {
      color: theme.palette.text.secondary,
    },
    ruleTesterValueSame: {
      gridArea: "draft",
      color: theme.palette.text.secondary,
      [mobile]: {display: "none"}, // auf dem Handy stehen die Zeilen unter «Unverändert»
    },
    ruleTesterUnchangedTitle: {
      display: "none",
      [mobile]: {display: "block", marginTop: theme.spacing(1)},
    },
    // Paar: Desktop eine Zeile «A und B», Handy zweiter Name darunter
    ruleTesterPairRow: {
      display: "flex",
      alignItems: "center",
      gap: theme.spacing(1),
      borderBottom: `1px solid ${theme.palette.divider}`,
      "& .MuiListItemText-root": {
        minWidth: 0,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "baseline",
        columnGap: "0.5ch",
        [mobile]: {flexDirection: "column", alignItems: "flex-start"},
      },
      // Desktop: eine Zeile, beide Namen gleich gross; Handy: zweiter Name kleiner darunter
      "& .MuiListItemText-secondary": {
        fontSize: theme.typography.body1.fontSize,
        [mobile]: {fontSize: theme.typography.body2.fontSize},
      },
      "& .MuiChip-root": {flexShrink: 0},
    },
  };
};
