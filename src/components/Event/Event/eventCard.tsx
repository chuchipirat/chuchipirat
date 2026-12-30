import {type MouseEvent, useState} from "react";

import Typography from "@mui/material/Typography";
import Card from "@mui/material/Card";
import CardHeader from "@mui/material/CardHeader";
import CardActionArea from "@mui/material/CardActionArea";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Chip from "@mui/material/Chip";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import Checkbox from "@mui/material/Checkbox";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";

import {useCustomStyles} from "../../../constants/styles";
import {parseLocalDate} from "../../../utils/dateUtils";
import * as TEXT from "../../../constants/text";
import {ImageWithPlaceholder} from "../../Shared/imageWithPlaceholder";
import {
  EventCardLayout,
  getEventCardStyles,
} from "../../../constants/styles/eventCard.styles";

/**
 * Minimale Datumsangabe fuer die EventCard-Anzeige.
 * Kompatibel mit EventDateDomain (dateFrom/dateTo) und EventDate (from/to).
 */
type CardDateEntry = {
  dateFrom?: Date;
  dateTo?: Date;
  from?: Date;
  to?: Date;
};

/**
 * Minimaler Type fuer die EventCard-Daten.
 * Wird sowohl von EventDomain als auch von der alten Event-Klasse erfuellt.
 *
 * @param uid - Eindeutige ID des Events
 * @param name - Name des Events
 * @param motto - Motto des Events
 * @param pictureSrc - URL des Event-Bilds
 * @param dates - Zeitscheiben (optional, fuer Datumsanzeige)
 */
export type EventCardData = {
  uid: string;
  name: string;
  motto: string;
  pictureSrc: string;
  dates?: CardDateEntry[];
};

/**
 * Countdown-Badge für die EventCard des nächsten bevorstehenden Anlasses.
 *
 * @param label - Countdown-/Status-Text (z.B. "Heute", "Morgen", "In 5 Tagen", "Tag 2 von 5").
 */
type EventCardCountdown = {
  label: string;
};

/**
 * Wettervorhersage für einen einzelnen Tag, zur Anzeige im Subheader der Karte.
 *
 * @param date - Datum dieses Vorhersagetages ("YYYY-MM-DD", lokal).
 * @param iconLabel - Emoji-Symbol für den Wetterzustand.
 * @param tempMax - Maximaltemperatur in Grad Celsius.
 * @param tempMin - Minimaltemperatur in Grad Celsius.
 */
export type EventCardWeatherDay = {
  date: string;
  iconLabel: string;
  tempMax: number;
  tempMin: number;
};

/**
 * Ein Eintrag der Bereitschafts-Checkliste (Menuplan/Einkaufsliste/Materialliste).
 *
 * @param label - Anzeigetext des Eintrags.
 * @param ready - Ob die Liste für die aktuelle Zeitscheibe bereits existiert.
 * @param onNavigate - Callback beim Klick — navigiert zum passenden Tab des Anlasses.
 */
export type EventCardReadinessItem = {
  label: string;
  ready: boolean;
  onNavigate: () => void;
};

type EventCardProps = {
  event: EventCardData;
  onCardClick: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Optionaler Callback zum Kopieren des Events. Zeigt das Kontextmenü nur wenn gesetzt. */
  onCopyClick?: (event: EventCardData) => void;
  /** Optionaler Countdown-Badge, nur für den nächsten bevorstehenden bzw. laufenden Anlass. */
  countdown?: EventCardCountdown;
  /** Optionale Mehrtages-Wettervorhersage, angezeigt im Subheader unterhalb des Datumsbereichs. */
  weatherDays?: EventCardWeatherDay[];
  /** Optionale Bereitschafts-Checkliste, angezeigt im Subheader (nur bevorstehende Anlässe, nahe am Start). */
  readiness?: EventCardReadinessItem[];
  /** Anordnung von Bild und Text, ohne Angabe eine Karte. */
  layout?: EventCardLayout;
};

const formatDay = (date: Date) =>
  `${date.getDate().toString().padStart(2, "0")}.${(date.getMonth() + 1).toString().padStart(2, "0")}.`;

const formatFull = (date: Date) => `${formatDay(date)}${date.getFullYear()}`;

/**
 * Formatiert eine einzelne Zeitscheibe als lesbaren Datumsstring.
 * Zeigt nur ein Datum, falls Start und Ende identisch sind, sonst einen Bereich.
 *
 * @param from - Startdatum
 * @param to - Enddatum
 * @returns Formatierter String (z.B. "12.03. – 14.03.2026")
 */
function formatSingleRange(from: Date, to: Date): string {
  if (from.getTime() === to.getTime()) {
    return formatFull(from);
  }
  return `${formatDay(from)} – ${formatFull(to)}`;
}

/**
 * Formatiert alle Zeitscheiben eines Events als separate Strings.
 * Jede Zeitscheibe wird einzeln dargestellt, damit bei mehreren
 * Zeitscheiben alle Bereiche sichtbar sind.
 *
 * @param dates - Die Zeitscheiben des Events
 * @returns Array mit einem formatierten String pro Zeitscheibe
 */
function formatDateRanges(dates?: CardDateEntry[]): string[] {
  if (!dates || dates.length === 0) return [];

  return dates
    .map((dateSlice) => {
      // Kompatibel mit EventDateDomain (dateFrom/dateTo) und EventDate (from/to)
      const from = dateSlice.dateFrom ?? dateSlice.from;
      const to = dateSlice.dateTo ?? dateSlice.to;
      if (!from || !to) return "";
      return formatSingleRange(from, to);
    })
    .filter(Boolean);
}

/**
 * Formatiert ein "YYYY-MM-DD"-Datum als kurzes Wochentagskürzel (z.B. "Mo").
 *
 * @param dateStr - Datum als "YYYY-MM-DD" String.
 * @returns Kurzes deutsches Wochentagskürzel.
 */
function formatWeekdayShort(dateStr: string): string {
  return new Intl.DateTimeFormat("de-CH", {weekday: "short"}).format(
    parseLocalDate(dateStr),
  );
}

// ===================================================================== */
/**
 * Event-Karte mit Bild, Name, Motto und optionalem Datumsbereich.
 *
 * @param event - Die Event-Daten
 * @param onCardClick - Callback beim Klick auf die Karte
 * @param onCopyClick - Optionaler Callback zum Kopieren des Events
 * @param countdown - Optionaler Countdown-Badge für den nächsten bevorstehenden bzw. laufenden Anlass
 * @param weatherDays - Optionale Mehrtages-Wettervorhersage
 * @param readiness - Optionale Bereitschafts-Checkliste
 * @param layout - Anordnung von Bild und Text, ohne Angabe eine Karte
 * @returns JSX-Element
 */
const EventCard = ({
  event,
  onCardClick,
  onCopyClick,
  countdown,
  weatherDays,
  readiness,
  layout = "card",
}: EventCardProps) => {
  const classes = useCustomStyles();
  const styles = getEventCardStyles(layout);
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);

  /** Kontextmenü öffnen — stopPropagation verhindert Navigation. */
  const handleMenuOpen = (clickEvent: MouseEvent<HTMLButtonElement>) => {
    clickEvent.stopPropagation();
    clickEvent.preventDefault();
    setMenuAnchor(clickEvent.currentTarget);
  };

  /** Kontextmenü schliessen. */
  const handleMenuClose = () => {
    setMenuAnchor(null);
  };

  /** «Anlass kopieren» im Kontextmenü. */
  const handleCopyClick = () => {
    handleMenuClose();
    onCopyClick?.(event);
  };

  const dateLines = formatDateRanges(event.dates);

  return (
    <Card
      sx={{
        ...classes.card,
        "&:hover .MuiCardMedia-root": {transform: "scale(1.05)"},
      }}
      key={"eventcard_" + event.uid}
    >
      {/* Kontextmenü-Button — nur sichtbar wenn onCopyClick übergeben */}
      {onCopyClick && (
        <IconButton
          size="small"
          onClick={handleMenuOpen}
          aria-label={TEXT.EVENT_CARD_OPTIONS(event.name)}
          sx={{
            position: "absolute",
            top: 4,
            right: 4,
            zIndex: 1,
            "&:hover": {backgroundColor: "rgba(255,255,255,0.9)"},
          }}
        >
          <MoreVertIcon fontSize="small" />
        </IconButton>
      )}
      {onCopyClick && (
        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={handleMenuClose}
          onClick={(clickEvent) => clickEvent.stopPropagation()}
        >
          <MenuItem onClick={handleCopyClick}>
            <ListItemIcon>
              <ContentCopyIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{TEXT.COPY_EVENT}</ListItemText>
          </MenuItem>
        </Menu>
      )}
      <CardActionArea
        data-event-uid={event.uid}
        onClick={onCardClick}
        style={{height: "100%"}}
      >
        <Box
          component="div"
          sx={{...classes.card, ...styles.content}}
          data-testid="eventCardContent"
        >
          {/* Countdown-/Status-Badge — nur für den nächsten bevorstehenden bzw. laufenden Anlass */}
          {countdown && (
            <Chip
              size="small"
              color="primary"
              label={countdown.label}
              sx={styles.countdown}
              data-testid="eventCardCountdown"
            />
          )}
          <Box sx={styles.media}>
            <ImageWithPlaceholder
              sx={styles.image}
              src={event.pictureSrc}
              alt={event.name}
              title={event.name}
            />
          </Box>
          <CardHeader
            title={event.name}
            sx={styles.header}
            subheader={
              <>
                <Typography variant="body2" color="textSecondary">
                  {event.motto}
                </Typography>
                {dateLines.map((line, counter) => (
                  <Typography
                    variant="caption"
                    color="textSecondary"
                    key={counter}
                    sx={{
                      display: "block",
                    }}
                  >
                    {line}
                  </Typography>
                ))}
                {weatherDays && weatherDays.length > 0 && (
                  <Typography
                    variant="caption"
                    color="textSecondary"
                    sx={{
                      display: "block",
                      mt: 0.75,
                    }}
                  >
                    {weatherDays
                      .map(
                        (day) =>
                          `${formatWeekdayShort(day.date)} ${day.iconLabel} ${Math.round(day.tempMax)}°/${Math.round(day.tempMin)}°`,
                      )
                      .join("   ")}
                  </Typography>
                )}
              </>
            }
          />
        </Box>
      </CardActionArea>
      {/* Bereitschafts-Checkliste — ausserhalb der CardActionArea, da ein
          MUI Checkbox selbst ein interaktives Element ist und nicht
          innerhalb eines anderen Buttons verschachtelt werden darf. */}
      {readiness && readiness.length > 0 && (
        <Box sx={{px: 2, pt: 1, pb: 0.5}}>
          <Typography
            variant="caption"
            sx={{
              color: "text.secondary",
            }}
          >
            {TEXT.EVENT_READINESS_CHECKLIST_TITLE}
          </Typography>
          <List dense disablePadding>
            {readiness.map((item, counter) => (
              <ListItemButton
                key={counter}
                onClick={item.onNavigate}
                dense
                disableGutters
                sx={{py: 0, minHeight: 28}}
              >
                <Checkbox
                  checked={item.ready}
                  disabled
                  edge="start"
                  size="small"
                  sx={{p: 0.5}}
                />
                <ListItemText
                  primary={item.label}
                  slotProps={{
                    primary: {
                      variant: "body2",
                      color: item.ready ? "text.secondary" : "text.primary",
                    },
                  }}
                  sx={{my: 0}}
                />
              </ListItemButton>
            ))}
          </List>
        </Box>
      )}
    </Card>
  );
};

/**
 * Platzhalter in der Form der {@link EventCard}, solange die Anlässe laden.
 *
 * @param layout - Gleiche Anordnung wie die Karten, die danach erscheinen.
 * @returns JSX-Element
 */
const EventCardLoading = ({
  layout = "card",
}: Pick<EventCardProps, "layout">) => {
  const classes = useCustomStyles();
  const styles = getEventCardStyles(layout);

  return (
    <Card sx={classes.card}>
      <Box
        sx={{...classes.card, ...styles.content}}
        data-testid="eventCardContent"
      >
        <Box sx={styles.media}>
          <Skeleton
            animation="wave"
            variant="rectangular"
            height="auto"
            sx={styles.image}
          />
        </Box>
        <CardHeader sx={styles.header} title={<Skeleton />} />
      </Box>
    </Card>
  );
};

export {EventCard};
export {EventCardLoading};
