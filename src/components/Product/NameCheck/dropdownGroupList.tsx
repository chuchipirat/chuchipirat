import Box from "@mui/material/Box";
import ListSubheader from "@mui/material/ListSubheader";
import React from "react";

/** Eigenschaften von `DropdownGroupList`. */
type DropdownGroupListProps = {
  /** Überschrift der Gruppe; leer für Einträge ohne Überschrift. */
  group: string;
  /** Einträge der Gruppe, wie MUI sie rendert. */
  children?: React.ReactNode;
};

/**
 * Gruppe im Produkt- oder Material-Dropdown.
 *
 * Nur die Vorschläge haben eine Überschrift; normale Treffer und
 * «hinzufügen» stehen ohne Überschrift, wie bisher.
 *
 * @param props Siehe `DropdownGroupListProps`.
 * @returns Liste mit Überschrift oder nur die Einträge.
 * @example
 * renderGroup={(params) => (
 *   <DropdownGroupList key={params.key} group={params.group}>
 *     {params.children}
 *   </DropdownGroupList>
 * )}
 */
export const DropdownGroupList = ({
  group,
  children,
}: DropdownGroupListProps) => {
  if (group === "") return <>{children}</>;

  return (
    <li>
      <ListSubheader component="div">{group}</ListSubheader>
      <Box component="ul" sx={{padding: 0}}>
        {children}
      </Box>
    </li>
  );
};
