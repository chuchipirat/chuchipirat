/**
 * Abschnitt «Vergangene Anlässe» der Startseite. Er zeigt nur eine Auswahl, alle
 * Anlässe stehen auf der Übersicht.
 */
import {memo, type MouseEvent} from "react";

import Grid from "@mui/material/Grid";
import Button from "@mui/material/Button";

import {Link as RouterLink} from "react-router";

import * as TEXT from "../../constants/text";

import {EventDomain} from "../Database/Repository/EventRepository";
import {EventCard} from "../Event/Event/eventCard";
import {EVENTS} from "../../constants/routes";
import {getNewestPassedEvents} from "./newestPassedEvents";
import {HomeSectionTitle} from "./homeSectionTitle";

/** Anzahl vergangener Anlässe auf der Startseite. */
const PASSED_EVENTS_DISPLAY = 3;

/**
 * Props des Abschnitts mit den vergangenen Anlässen.
 *
 * @param events - Vergangene Anlässe.
 * @param onCardClick - Klick auf die Karte eines Anlasses.
 */
type HomePassedEventsProps = {
  events: EventDomain[];
  onCardClick: (event: MouseEvent<HTMLButtonElement>) => void;
};

/**
 * Die neuesten vergangenen Anlässe als Zeilen, darunter der Weg zur Übersicht mit
 * allen Anlässen. Ohne vergangene Anlässe entfällt der ganze Abschnitt.
 */
export const HomePassedEvents = memo(
  ({events, onCardClick}: HomePassedEventsProps) => {
    if (events.length === 0) return null;

    const passedEvents = getNewestPassedEvents(events, PASSED_EVENTS_DISPLAY);

    return (
      <Grid container spacing={2}>
        <Grid size={12}>
          <HomeSectionTitle>{TEXT.HOME_PAST_EVENTS}</HomeSectionTitle>
        </Grid>
        {passedEvents.map((event) => (
          <Grid size={{xs: 12, sm: 6, md: 4}} key={"passedEvent_" + event.uid}>
            <EventCard
              event={event}
              onCardClick={onCardClick}
              layout="row"
              key={"eventCard_" + event.uid}
            />
          </Grid>
        ))}
        <Grid size={12} sx={{textAlign: "center"}}>
          <Button component={RouterLink} to={EVENTS}>
            {TEXT.HOME_SHOW_ALL_EVENTS}
          </Button>
        </Grid>
      </Grid>
    );
  },
);
HomePassedEvents.displayName = "HomePassedEvents";
