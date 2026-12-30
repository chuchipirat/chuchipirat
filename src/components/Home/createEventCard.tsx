/**
 * Karte «Anlass erstellen» auf der Startseite, neben oder anstelle der
 * bevorstehenden Anlässe.
 */
import {MouseEvent} from "react";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Typography from "@mui/material/Typography";

import AddOutlinedIcon from "@mui/icons-material/AddOutlined";

import * as TEXT from "../../constants/text";

import {useCustomStyles} from "../../constants/styles";

/**
 * Props der Karte «Anlass erstellen».
 *
 * @param alwaysLarge - Zeigt auch mobil die hohe Karte statt der niedrigen.
 * @param onClick - Klick auf die Karte.
 */
type CreateEventCardProps = {
  alwaysLarge: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
};

/** Hohe, gestrichelte Karte mit dem Symbol über dem Text. */
const LARGE = {
  minHeight: 200,
  borderStyle: "dashed",
  flexDirection: "column",
  iconSize: 48,
};

/** Niedrige Karte, die wie ein Knopf aussieht. */
const COMPACT = {
  minHeight: 56,
  borderStyle: "solid",
  flexDirection: "row",
  iconSize: 24,
};

/**
 * Karte «Anlass erstellen». Mobil ist sie niedrig wie ein Knopf, ab 600 px so
 * hoch wie die Karten der Anlässe daneben.
 */
export const CreateEventCard = ({
  alwaysLarge,
  onClick,
}: CreateEventCardProps) => {
  const classes = useCustomStyles();
  const mobile = alwaysLarge ? LARGE : COMPACT;

  return (
    <Card
      variant="outlined"
      sx={{
        ...classes.card,
        display: "flex",
        minHeight: {xs: mobile.minHeight, sm: LARGE.minHeight},
        borderStyle: {xs: mobile.borderStyle, sm: LARGE.borderStyle},
      }}
    >
      <CardActionArea
        onClick={onClick}
        sx={{
          flexGrow: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 1,
          color: "primary.main",
          flexDirection: {xs: mobile.flexDirection, sm: LARGE.flexDirection},
        }}
      >
        <AddOutlinedIcon
          sx={{fontSize: {xs: mobile.iconSize, sm: LARGE.iconSize}}}
        />
        <Typography>{TEXT.CREATE_EVENT}</Typography>
      </CardActionArea>
    </Card>
  );
};
