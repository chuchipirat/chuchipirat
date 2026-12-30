/**
 * Daten der Startseite. Hier steht alles, was `Home.tsx` beim Öffnen lädt; Wetter,
 * Mahlzeiten und Stand der Listen laden die Karten selbst.
 */
import {Dispatch, useEffect, useReducer} from "react";

import AuthUser from "../Session/authUser.class";
import {useDatabase} from "../Database/DatabaseContext";
import {captureUnexpectedError, toError} from "../../utils/errorUtils";
import {
  DispatchAction,
  homeReducer,
  initialState,
  ReducerActions,
  State,
} from "./home.reducer";
import {
  getMaxDate,
  getNearestUpcomingStartDate,
} from "../Database/Repository/EventRepository";
import {Role} from "../../constants/roles";
import {FeedType} from "../Shared/feed.class";

import {
  FEEDS_DISPLAY as DEFAULT_VALUES_FEEDS_DISPLAY,
  RECIPE_DISPLAY as DEFAULT_RECIPE_DISPLAY,
} from "../../constants/defaultValues";

/**
 * Lädt die Daten der Startseite: Anlässe, neueste Rezepte, Feed, Statistik und
 * Systemmeldungen.
 *
 * Alle Abfragen laufen gleichzeitig und unabhängig. Schlägt eine fehl, zeigen die
 * anderen Abschnitte ihre Daten trotzdem.
 *
 * @param authUser - Der angemeldete Benutzer. Bei `null` wird nichts geladen.
 * @returns Der Zustand der Startseite und `dispatch` für die Aktionen der Seite.
 * @example
 * const {state, dispatch} = useHomeData(authUser);
 */
export const useHomeData = (
  authUser: AuthUser | null,
): {state: State; dispatch: Dispatch<DispatchAction>} => {
  const database = useDatabase();
  const [state, dispatch] = useReducer(homeReducer, initialState);

  /* ------------------------------------------
  // Daten aus der DB lesen
  // ------------------------------------------ */

  // Events: einmal laden, clientseitig in aktuell/vergangen aufteilen
  useEffect(() => {
    if (!authUser) return;
    dispatch({type: ReducerActions.EVENTS_FETCH_INIT});

    database.events
      .getAllEventsForUser(authUser.uid)
      .then((result) => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const actual = result
          .filter((event) => getMaxDate(event) >= today)
          .sort(
            (eventA, eventB) =>
              (getNearestUpcomingStartDate(eventA, today)?.getTime() ??
                Infinity) -
              (getNearestUpcomingStartDate(eventB, today)?.getTime() ??
                Infinity),
          );
        const passed = result.filter((event) => getMaxDate(event) < today);
        dispatch({
          type: ReducerActions.EVENTS_FETCH_SUCCESS,
          payload: {actual, passed},
        });
      })
      .catch((error) => {
        captureUnexpectedError(error);
        dispatch({
          type: ReducerActions.EVENTS_FETCH_ERROR,
          payload: toError(error),
        });
      });
  }, [authUser]);

  // Neueste publizierte Rezepte
  useEffect(() => {
    if (!authUser) return;
    dispatch({type: ReducerActions.NEWEST_RECIPES_FETCH_INIT});

    database.feeds
      .getNewestFeeds(
        DEFAULT_RECIPE_DISPLAY,
        Role.basic,
        FeedType.recipePublished,
      )
      .then((result) => {
        dispatch({
          type: ReducerActions.NEWEST_RECIPES_FETCH_SUCCESS,
          payload: result,
        });
      })
      .catch((error) => {
        captureUnexpectedError(error);
        dispatch({
          type: ReducerActions.NEWEST_RECIPES_FETCH_ERROR,
          payload: toError(error),
        });
      });
  }, [authUser]);

  // Feed-Einträge
  useEffect(() => {
    if (!authUser) return;
    dispatch({type: ReducerActions.FEED_FETCH_INIT});

    database.feeds
      .getNewestFeeds(DEFAULT_VALUES_FEEDS_DISPLAY, Role.basic)
      .then((result) => {
        dispatch({
          type: ReducerActions.FEED_FETCH_SUCCESS,
          payload: result,
        });
      })
      .catch((error) => {
        captureUnexpectedError(error);
        dispatch({
          type: ReducerActions.FEED_FETCH_ERROR,
          payload: toError(error),
        });
      });
  }, [authUser]);

  // Statistik
  useEffect(() => {
    if (!authUser) return;
    dispatch({type: ReducerActions.STATS_FETCH_INIT});

    database.stats
      .getStats()
      .then((result) => {
        dispatch({
          type: ReducerActions.STATS_FETCH_SUCCESS,
          payload: result,
        });
      })
      .catch((error) => {
        captureUnexpectedError(error);
        dispatch({
          type: ReducerActions.STATS_FETCH_ERROR,
          payload: toError(error),
        });
      });
  }, [authUser]);

  // Systemmeldungen
  useEffect(() => {
    if (!authUser) return;

    database.systemMessages
      .getValidMessages()
      .then((result) => {
        const withText = result.filter((message) => message.text);
        if (withText.length > 0) {
          dispatch({
            type: ReducerActions.SYSTEM_MESSAGE_FETCH_SUCCESS,
            payload: withText,
          });
        }
      })
      .catch((error) => {
        // Systemmeldungen sind rein informativ (Banner) — kein Fehlerzustand
        // in der UI, daher wie ein Hintergrund-Poll behandelt: transiente
        // Netzfehler verschlucken, echte Fehler melden.
        captureUnexpectedError(error);
      });
  }, [authUser]);

  return {state, dispatch};
};
