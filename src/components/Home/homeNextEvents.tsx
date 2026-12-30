import {memo, type MouseEvent} from "react";

import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";

import AddIcon from "@mui/icons-material/Add";

import {useCustomStyles} from "../../constants/styles";

import * as TEXT from "../../constants/text";

import {AlertMessage} from "../Shared/AlertMessage";
import {EventDomain} from "../Database/Repository/EventRepository";
import {EventCardLoading} from "../Event/Event/eventCard";
import {EventCardWithLifecycle} from "./eventCardWithLifecycle";

/**
 * Props des Abschnitts mit den bevorstehenden Anlässen.
 *
 * @param events - Bevorstehende Anlässe.
 * @param isLoadingEvents - Zeigt einen Platzhalter statt der Karten.
 * @param error - Fehler beim Laden, erscheint als Meldung über den Karten.
 * @param hasOngoingEvent - Ob ein Anlass läuft. Dann fehlt der Text für Leute ohne Anlass.
 * @param onCardClick - Klick auf die Karte eines Anlasses.
 * @param onCreateNewEvent - Klick auf «Anlass erstellen».
 */
type HomeNextEventsProps = {
  events: EventDomain[];
  isLoadingEvents: boolean;
  error: Error | null;
  hasOngoingEvent: boolean;
  onCardClick: (event: MouseEvent<HTMLButtonElement>) => void;
  onCreateNewEvent: (event: MouseEvent<HTMLButtonElement>) => void;
};

/**
 * Bevorstehende Anlässe als Karten, gefolgt von der Karte «Anlass erstellen».
 *
 * Ohne Anlass wird die letzte Karte breiter, weil sie dann allein steht.
 */
export const HomeNextEvents = memo(
  ({
    events,
    isLoadingEvents,
    error,
    hasOngoingEvent,
    onCardClick,
    onCreateNewEvent,
  }: HomeNextEventsProps) => {
    const classes = useCustomStyles();

    const createEventCardSize =
      events.length === 0
        ? {xs: 12, sm: 8, md: 6, lg: 4}
        : {xs: 12, sm: 6, md: 4, lg: 3};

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
            justifyContent: "center",
          }}
        >
          {isLoadingEvents && (
            <Grid size={{xs: 12, sm: 6, md: 4, lg: 3}}>
              <EventCardLoading key={"loadingEventCard"} layout="rowOnMobile" />
            </Grid>
          )}
          {!isLoadingEvents &&
            !hasOngoingEvent &&
            events.length === 0 &&
            !error && (
              <Grid size={12}>
                <Typography
                  align="center"
                  color="textSecondary"
                  sx={{mb: "1rem"}}
                >
                  {TEXT.HOME_EMPTY_EVENTS}
                </Typography>
              </Grid>
            )}
          {events.map((event) => (
            <Grid
              size={{xs: 12, sm: 6, md: 4, lg: 3}}
              key={"eventGrid_" + event.uid}
            >
              <EventCardWithLifecycle
                event={event}
                onCardClick={onCardClick}
                key={"eventCard_" + event.uid}
              />
            </Grid>
          ))}
          <Grid size={createEventCardSize}>
            <Card
              sx={{
                ...classes.card,
                border: "2px dashed",
                borderColor: "divider",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                minHeight: 200,
              }}
              key={"eventCardNew"}
            >
              <CardActionArea
                onClick={onCreateNewEvent}
                sx={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                }}
              >
                <AddIcon sx={{fontSize: 48, color: "text.secondary", mb: 1}} />
                <Typography
                  sx={{
                    color: "text.secondary",
                  }}
                >
                  {TEXT.CREATE_EVENT}
                </Typography>
              </CardActionArea>
            </Card>
          </Grid>
        </Grid>
      </>
    );
  },
);
HomeNextEvents.displayName = "HomeNextEvents";
