/**
 * Gemeinsame UID-Spalte der Stammdaten-Tabellen (Produkte, Materialien):
 * Spaltendefinition, Sichtbarkeit je Gerät und Suche nach einer UID.
 */
import React from "react";
import Box from "@mui/material/Box";
import {useTheme} from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import type {GridColDef, GridColumnVisibilityModel} from "@mui/x-data-grid";

import {UID as TEXT_UID} from "../../constants/text";
import {useCustomStyles} from "../../constants/styles";

/**
 * Ab so vielen Zeichen gilt ein Suchtext als mögliche UID (erster Block einer
 * UUID). Kürzere Begriffe wie «be» kämen zufällig in vielen UUIDs vor.
 */
const MIN_UID_SEARCH_LENGTH = 8;

/**
 * Zeigt eine UID in der Code-Schrift.
 *
 * @param props.uid Anzuzeigende UID.
 */
const UidCell = ({uid}: {uid: string}) => {
  const classes = useCustomStyles();
  return (
    <Box component="span" sx={classes.typographyCode}>
      {uid}
    </Box>
  );
};

/** UID-Spalte für einen DataGrid, breit genug für eine ganze UUID. */
export const UID_COLUMN: GridColDef = {
  field: "uid",
  headerName: TEXT_UID,
  editable: false,
  width: 330,
  renderCell: (params) => <UidCell uid={params.value as string} />,
};

/**
 * Sichtbarkeit der Spalten für den DataGrid.
 *
 * @property columnVisibilityModel Sichtbarkeit je Spalte.
 * @property onColumnVisibilityModelChange Übernimmt die Wahl der Person.
 */
type UidColumnVisibility = {
  columnVisibilityModel: GridColumnVisibilityModel;
  onColumnVisibilityModelChange: (model: GridColumnVisibilityModel) => void;
};

/**
 * Steuert, ob die UID-Spalte sichtbar ist. Auf dem Smartphone ist sie zuerst
 * ausgeblendet, damit der Name Platz hat. Wer Spalten über das Spaltenmenü
 * ein- oder ausblendet, behält diese Wahl bis zum Neuladen.
 *
 * @returns Props für den DataGrid.
 * @example
 * const uidColumnVisibility = useUidColumnVisibility();
 * <DataGrid {...uidColumnVisibility} rows={rows} columns={columns} />
 */
export function useUidColumnVisibility(): UidColumnVisibility {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"), {noSsr: true});
  const [chosenModel, setChosenModel] =
    React.useState<GridColumnVisibilityModel | null>(null);

  return {
    columnVisibilityModel: chosenModel ?? {uid: !isMobile},
    onColumnVisibilityModelChange: setChosenModel,
  };
}

/**
 * Prüft, ob ein Suchtext zu einer UID passt (ganz oder als Teil davon).
 *
 * @param uid UID des Eintrags.
 * @param searchText Eingabe aus dem Suchfeld.
 * @returns `true` bei einem Treffer; unter 8 Zeichen immer `false`.
 * @example
 * matchesUid("3f2a9c41-7d5e-4b7a-9c1d-0e8f6a2b4c5d", "3F2A9C41") // true
 */
export function matchesUid(uid: string, searchText: string): boolean {
  const searchedUid = searchText.trim().toLowerCase();
  return (
    searchedUid.length >= MIN_UID_SEARCH_LENGTH &&
    uid.toLowerCase().includes(searchedUid)
  );
}
