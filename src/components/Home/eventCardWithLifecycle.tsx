/**
 * Verbindet die `EventCard` mit den Daten, die nur bevorstehende Anlässe auf der
 * Startseite brauchen: Countdown, Wetter und Stand der drei Listen.
 */
import {memo, type MouseEvent, useEffect, useState} from "react";

import {
  EventDomain,
  getNearestUpcomingDateSlice,
} from "../Database/Repository/EventRepository";
import {useDatabase} from "../Database/DatabaseContext";
import {useNavigate} from "react-router";
import {daysBetween} from "../../utils/dateUtils";
import {getCountdownLabel} from "./eventCountdown";
import {captureUnexpectedError} from "../../utils/errorUtils";
import {EventCard, EventCardReadinessItem} from "../Event/Event/eventCard";

import * as TEXT from "../../constants/text";
import {EVENT} from "../../constants/routes";
import {useEventWeather} from "./useEventWeather";

/**
 * Anzahl Tage vor Anlassbeginn, ab denen die Bereitschafts-Checkliste
 * (Rezeptliste/Einkaufsliste/Materialliste) auf der Event-Card angezeigt wird.
 */
const HOME_READINESS_THRESHOLD_DAYS = 14;

/** Bereitschafts-Status der drei generierten Listen für die nächste Zeitscheibe. */
type EventReadinessState = {
  usedRecipes: boolean;
  shoppingList: boolean;
  materialList: boolean;
};

/**
 * Props der Karte eines Anlasses.
 *
 * @param event - Der Anlass, für den die Karte gerendert wird.
 * @param onCardClick - Klick auf die Karte.
 */
type EventCardWithLifecycleProps = {
  event: EventDomain;
  onCardClick: (event: MouseEvent<HTMLButtonElement>) => void;
};

/**
 * Karte eines bevorstehenden Anlasses mit Countdown, Wettervorhersage und, kurz
 * vor Beginn, einer Checkliste der drei Listen.
 *
 * Jede Karte lädt ihre Daten selbst. So hält ein langsamer Anlass die anderen
 * nicht auf.
 */
export const EventCardWithLifecycle = memo(
  ({event, onCardClick}: EventCardWithLifecycleProps) => {
    const database = useDatabase();
    const navigate = useNavigate();
    const [readiness, setReadiness] = useState<EventReadinessState | null>(
      null,
    );

    const nearestSlice = getNearestUpcomingDateSlice(event);
    const weatherDays = useEventWeather(event.location, nearestSlice);
    const nearestStartDate = nearestSlice?.dateFrom ?? null;

    const daysUntilEvent = nearestStartDate
      ? daysBetween(new Date(), nearestStartDate)
      : null;
    const showReadinessChecklist =
      daysUntilEvent !== null &&
      daysUntilEvent <= HOME_READINESS_THRESHOLD_DAYS;

    const countdownLabel =
      daysUntilEvent !== null ? getCountdownLabel(daysUntilEvent) : null;

    /* ------------------------------------------
    // Bereitschafts-Checkliste — Rezeptliste/Einkaufsliste/Materialliste,
    // jeweils geprüft ob mind. eine Liste eine Mahlzeit der Ziel-Zeitscheibe
    // abdeckt (Listen sind nur pro Event gespeichert, nicht pro Zeitscheibe)
    // ------------------------------------------ */
    useEffect(() => {
      let cancelled = false;
      setReadiness(null);

      if (!showReadinessChecklist || !nearestSlice) return;

      Promise.all([
        database.menuplan.getMealIdsForEventInRange(
          event.uid,
          nearestSlice.dateFrom,
          nearestSlice.dateTo,
        ),
        database.usedRecipeLists.getListsForEvent(event.uid),
        database.shoppingLists.getListsForEvent(event.uid),
        database.materialLists.getListsForEvent(event.uid),
      ])
        .then(
          ([mealIdsInRange, usedRecipeLists, shoppingLists, materialLists]) => {
            if (cancelled) return;

            const touchesRange = (lists: {selectedMeals: string[]}[]) =>
              lists.some((list) =>
                list.selectedMeals.some((mealId) => mealIdsInRange.has(mealId)),
              );

            setReadiness({
              usedRecipes: touchesRange(usedRecipeLists),
              shoppingList: touchesRange(shoppingLists),
              materialList: touchesRange(materialLists),
            });
          },
        )
        .catch((fetchError) => {
          captureUnexpectedError(fetchError);
          if (!cancelled) {
            setReadiness({
              usedRecipes: false,
              shoppingList: false,
              materialList: false,
            });
          }
        });

      return () => {
        cancelled = true;
      };
    }, [event.uid, nearestSlice?.uid, showReadinessChecklist, database]);

    const readinessItems: EventCardReadinessItem[] | undefined =
      showReadinessChecklist && readiness
        ? [
            {
              label: TEXT.PLANED_RECIPES,
              ready: readiness.usedRecipes,
              onNavigate: () =>
                navigate(`${EVENT}/${event.uid}?tab=usedrecipes`),
            },
            {
              label: TEXT.SHOPPING_LIST,
              ready: readiness.shoppingList,
              onNavigate: () =>
                navigate(`${EVENT}/${event.uid}?tab=shoppinglist`),
            },
            {
              label: TEXT.MATERIAL_LIST,
              ready: readiness.materialList,
              onNavigate: () =>
                navigate(`${EVENT}/${event.uid}?tab=materiallist`),
            },
          ]
        : undefined;

    return (
      <EventCard
        event={event}
        onCardClick={onCardClick}
        countdown={countdownLabel ? {label: countdownLabel} : undefined}
        weatherDays={weatherDays}
        readiness={readinessItems}
        layout="rowOnMobile"
      />
    );
  },
);
EventCardWithLifecycle.displayName = "EventCardWithLifecycle";
