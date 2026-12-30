/**
 * Gemeinsamer Titel für die Abschnitte der Startseite.
 */
import {ReactNode} from "react";
import Typography from "@mui/material/Typography";

/**
 * Props eines Abschnittstitels.
 *
 * @param children - Text des Titels.
 */
type HomeSectionTitleProps = {
  children: ReactNode;
};

/**
 * Titel eines Abschnitts der Startseite, damit alle Abschnitte gleich aussehen.
 *
 * @example
 * <HomeSectionTitle>{TEXT.FEED}</HomeSectionTitle>
 */
export const HomeSectionTitle = ({children}: HomeSectionTitleProps) => {
  return (
    <Typography variant="h6" component="h2">
      {children}
    </Typography>
  );
};
