/**
 * Gemeinsame Abfrage für «mobil», damit Komponenten die Breite nicht selbst prüfen.
 */
import {useTheme} from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";

/**
 * Sagt, ob die App auf Handybreite läuft (unterhalb des Breakpoints `sm`).
 * Reagiert auch auf Breitenwechsel, zum Beispiel beim Drehen des Handys.
 *
 * Nur verwenden, wenn sich mobil Aufbau oder Verhalten ändert. Abstände,
 * Grössen und Spalten gehören als Breakpoints in `sx`.
 *
 * @returns `true` auf Handybreite, sonst `false`.
 * @example
 * const isMobile = useIsMobile();
 * return isMobile ? <ActivityCards /> : <ActivityTable />;
 */
export const useIsMobile = (): boolean => {
  const theme = useTheme();
  return useMediaQuery(theme.breakpoints.down("sm"));
};
