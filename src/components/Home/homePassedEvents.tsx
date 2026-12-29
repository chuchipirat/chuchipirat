import {memo, type MouseEvent} from "react";

import Grid from "@mui/material/Grid";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

import {useCustomStyles} from "../../constants/styles";
import * as TEXT from "../../constants/text";

import {EventDomain} from "../Database/Repository/EventRepository";
import {EventCard} from "../Event/Event/eventCard";

/**
 * Props des Abschnitts mit den vergangenen Anlässen.
 *
 * @param events - Vergangene Anlässe.
 * @param onCardClick - Klick auf die Karte eines Anlasses.
 * @param showPassedEvents - Ob die Karten sichtbar sind.
 * @param onShowPassedEvents - Klick auf den Knopf zum Aufklappen.
 */
type HomePassedEventsProps = {
  events: EventDomain[];
  onCardClick: (event: MouseEvent<HTMLButtonElement>) => void;
  showPassedEvents: boolean;
  onShowPassedEvents: () => void;
};

/**
 * Vergangene Anlässe. Zuerst ist nur ein Knopf mit der Anzahl sichtbar, danach
 * ersetzen ihn der Titel und die Karten.
 */
export const HomePassedEvents = memo(
  ({
    events,
    onCardClick,
    showPassedEvents,
    onShowPassedEvents,
  }: HomePassedEventsProps) => {
    const classes = useCustomStyles();

    return (
      <Grid
        container
        spacing={2}
        sx={{
          justifyContent: "flex-start",
        }}
      >
        {!showPassedEvents ? (
          <Grid size={12} sx={classes.centerCenter}>
            <Button
              color="primary"
              sx={classes.button}
              onClick={onShowPassedEvents}
            >
              {TEXT.EVENT_SHOW_PAST_EVENTS(events.length)}
            </Button>
          </Grid>
        ) : (
          <Grid size={12} sx={classes.centerCenter}>
            <Typography
              variant="h5"
              align="center"
              color="textSecondary"
              sx={{mt: "1rem"}}
            >
              {TEXT.EVENT_PAST_EVENTS}
            </Typography>
          </Grid>
        )}
        {showPassedEvents &&
          events.map((event) => (
            <Grid
              size={{xs: 12, sm: 6, md: 4, lg: 3}}
              key={"eventGrid_" + event.uid}
            >
              <EventCard
                event={event}
                onCardClick={onCardClick}
                key={"eventCard_" + event.uid}
              />
            </Grid>
          ))}
      </Grid>
    );
  },
);
HomePassedEvents.displayName = "HomePassedEvents";
