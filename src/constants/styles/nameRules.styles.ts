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
  const synonymArrowWidth = theme.spacing(3); // 24px
  // Platz für «Abbrechen» + «Übernehmen» (klein) im Formular; die Liste nutzt dieselbe
  // Spalte für Markierung + Papierkorb, damit Formular und Liste bündig bleiben
  const synonymActionsWidth = theme.spacing(25); // 200px
  const synonymFieldHeight = 40; // Höhe eines TextFields mit size="small"
  const synonymColumnGap = theme.spacing(2);
  const synonymTextInset = theme.spacing(1.75); // 14px, entspricht dem Innenabstand der TextFields

  // Formular, Kopfzeile und Liste teilen sich Spalten und Abstände, damit sie bündig stehen
  const synonymGridColumns = `minmax(0, 1fr) ${synonymArrowWidth} minmax(0, 1fr) ${synonymActionsWidth}`;

  // Buttons rechts neben den Feldern; auf dem Handy volle Breite und gross genug für den Finger
  const formActions = {
    height: synonymFieldHeight,
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: theme.spacing(1),
  };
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
      columnGap: synonymColumnGap,
      rowGap: theme.spacing(1),
      paddingTop: theme.spacing(1), // sonst schneidet der Dialog das Label des fokussierten Felds ab
      [mobile]: {
        gridTemplateColumns: "1fr",
        rowGap: theme.spacing(2),
      },
    },
    synonymFormArrow: {
      height: synonymFieldHeight, // damit der Pfeil mittig neben den Feldern steht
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
      columnGap: synonymColumnGap,
      alignItems: "center",
      height: theme.spacing(4),
      borderBottom: `1px solid ${theme.palette.divider}`,
      color: theme.palette.text.secondary,
      "& > :nth-of-type(1), & > :nth-of-type(3)": {
        paddingLeft: synonymTextInset,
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
      paddingLeft: synonymTextInset,
      // Auf dem Handy rücken die Zeilen weiter ein; der Titel bleibt bündig dazu
      [mobile]: {paddingLeft: theme.spacing(2)},
    },
    nameRulesKindOption: {whiteSpace: "normal"}, // lange Hinweise dürfen umbrechen
    nameRulesListItem: {
      // MUI setzt bei secondaryAction padding-right: 48px auf den Button: gleich spezifisch überschreiben
      "& > .MuiListItemButton-root": {
        // Breite der rechten Spalte plus Spaltenabstand, wie in Formular und Kopfzeile
        paddingRight: `calc(${synonymActionsWidth} + ${synonymColumnGap})`,
      },
    },
    synonymListItemButton: {
      display: "grid",
      gridTemplateColumns: `minmax(0, 1fr) ${synonymArrowWidth} minmax(0, 1fr)`,
      gridTemplateAreas: `"nameA arrow nameB"`,
      columnGap: synonymColumnGap,
      alignItems: "center",
      minHeight: theme.spacing(6),
      padding: 0,
      borderBottom: `1px solid ${theme.palette.divider}`,
      "& .MuiListItemText-root": {margin: 0, paddingLeft: synonymTextInset},
      // Handy: erster Begriff oben, darunter Pfeil und zweiter Begriff
      [mobile]: {
        gridTemplateColumns: `auto minmax(0, 1fr)`,
        gridTemplateAreas: `"nameA nameA" "arrow nameB"`,
        alignContent: "center", // Zeilen nicht strecken, Block mittig in der Zeile
        columnGap: theme.spacing(0.5),
        minHeight: theme.spacing(8),
        paddingLeft: theme.spacing(2),
        "& .MuiListItemText-root": {paddingLeft: 0},
      },
    },
    synonymNameA: {
      gridArea: "nameA",
    },
    synonymNameB: {
      gridArea: "nameB",
      [mobile]: {
        "& .MuiListItemText-primary": {
          color: theme.palette.text.secondary,
          fontSize: theme.typography.body2.fontSize,
        },
      },
    },
    synonymListItemArrow: {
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
      gridTemplateColumns: `repeat(3, minmax(0, 1fr)) ${synonymActionsWidth}`,
      alignItems: "start",
      columnGap: synonymColumnGap,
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
  };
};
