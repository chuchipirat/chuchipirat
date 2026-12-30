/**
 * Abschnitt «Bevorstehend» der Startseite, samt den Texten für Leute ohne
 * anstehenden Anlass. Den laufenden Anlass zeigt `homeOngoingEvent.tsx`.
 */
import {memo, type MouseEvent} from "react";

import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";

import * as TEXT from "../../constants/text";

import {AlertMessage} from "../Shared/AlertMessage";
import {EventDomain} from "../Database/Repository/EventRepository";
import {EventCardLoading} from "../Event/Event/eventCard";
import {EventCardWithLifecycle} from "./eventCardWithLifecycle";
import {CreateEventCard} from "./createEventCard";
import {HomeSectionTitle} from "./homeSectionTitle";

/**
 * Props des Abschnitts mit den bevorstehenden Anlässen.
 *
 * @param events - Bevorstehende Anlässe.
 * @param isLoadingEvents - Zeigt einen Platzhalter statt der Karten.
 * @param error - Fehler beim Laden, erscheint als Meldung über den Karten.
 * @param hasOngoingEvent - Ob ein Anlass läuft. Dann fehlt der Text zum leeren Zustand.
 * @param hasPassedEvents - Sagt aus ob die Person Anlässe in der Vergangenheit hat.
 * @param onCardClick - Klick auf die Karte eines Anlasses.
 * @param onCreateNewEvent - Klick auf «Anlass erstellen».
 */
type HomeNextEventsProps = {
  events: EventDomain[];
  isLoadingEvents: boolean;
  error: Error | null;
  hasOngoingEvent: boolean;
  hasPassedEvents: boolean;
  onCardClick: (event: MouseEvent<HTMLButtonElement>) => void;
  onCreateNewEvent: (event: MouseEvent<HTMLButtonElement>) => void;
};

/**
 * Bevorstehende Anlässe als Karten, gefolgt von der Karte «Anlass erstellen».
 *
 * Ohne jeden Anlass ist diese Karte auch mobil gross und steht in der Mitte.
 */
export const HomeNextEvents = memo(
  ({
    events,
    isLoadingEvents,
    error,
    hasOngoingEvent,
    hasPassedEvents,
    onCardClick,
    onCreateNewEvent,
  }: HomeNextEventsProps) => {
    const hasNoCurrentEvent =
      !isLoadingEvents && !error && !hasOngoingEvent && events.length === 0;
    const hasNoEvents = hasNoCurrentEvent && !hasPassedEvents;

    const createEventCardSize = hasNoEvents
      ? {xs: 12, sm: 8, md: 6}
      : {xs: 12, sm: 6, md: 4};

    return (
      <>
        {error && (
          <AlertMessage
            error={error}
            messageTitle={TEXT.ALERT_TITLE_WAIT_A_MINUTE}
          />
        )}
        <Grid
          container
          spacing={2}
          sx={{
            justifyContent: hasNoEvents ? "center" : "flex-start",
          }}
        >
          {isLoadingEvents && (
            <Grid size={{xs: 12, sm: 6, md: 4}}>
              <EventCardLoading key={"loadingEventCard"} layout="rowOnMobile" />
            </Grid>
          )}
          {hasNoCurrentEvent && (
            <Grid size={12}>
              <Typography
                align={hasNoEvents ? "center" : "left"}
                color="textSecondary"
              >
                {hasNoEvents
                  ? TEXT.HOME_EMPTY_EVENTS
                  : TEXT.HOME_NO_CURRENT_EVENTS}
              </Typography>
            </Grid>
          )}
          {events.length > 0 && (
            <Grid size={12}>
              <HomeSectionTitle>{TEXT.HOME_UPCOMING_EVENTS}</HomeSectionTitle>
            </Grid>
          )}
          {events.map((event) => (
            <Grid size={{xs: 12, sm: 6, md: 4}} key={"eventGrid_" + event.uid}>
              <EventCardWithLifecycle
                event={event}
                onCardClick={onCardClick}
                key={"eventCard_" + event.uid}
              />
            </Grid>
          ))}
          <Grid size={createEventCardSize}>
            <CreateEventCard
              alwaysLarge={hasNoEvents}
              onClick={onCreateNewEvent}
            />
          </Grid>
        </Grid>
      </>
    );
  },
);
HomeNextEvents.displayName = "HomeNextEvents";
