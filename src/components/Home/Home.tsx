import React, {SyntheticEvent} from "react";
import {useNavigate, useLocation} from "react-router";
import * as Sentry from "@sentry/react";

import {trackEvent} from "../Analytics/analyticsService";
import {AnalyticsEvent} from "../Analytics/analyticsEvents";

import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import {SnackbarCloseReason} from "@mui/material/Snackbar";

import Grid from "@mui/material/Grid";

import {PageTitle} from "../Shared/pageTitle";

import * as TEXT from "../../constants/text";
import {
  EVENT,
  CREATE_NEW_EVENT,
  RECIPE,
  USER_PUBLIC_PROFILE,
} from "../../constants/routes";

import {
  getMaxDate,
  getNearestUpcomingStartDate,
} from "../Database/Repository/EventRepository";
import {
  isMissingSessionError,
  isTransientNetworkError,
  toError,
} from "../../utils/errorUtils";

import {useAuthUser} from "../Session/authUserContext";
import AuthUser from "../Session/authUser.class";
import {FeedType} from "../Shared/feed.class";
import {Action} from "../../constants/actions";
import {RecipeType} from "../Recipe/recipe.class";
import {Role} from "../../constants/roles";
import {
  FEEDS_DISPLAY as DEFAULT_VALUES_FEEDS_DISPLAY,
  RECIPE_DISPLAY as DEFAULT_RECIPE_DISPLAY,
} from "../../constants/defaultValues";
import {
  NavigationValuesContext,
  NavigationObject,
} from "../Navigation/navigationContext";
import {CustomSnackbar} from "../Shared/customSnackbar";
import {useDatabase} from "../Database/DatabaseContext";
import {AlertSystemMessage} from "../Admin/SystemMessage/systemMessage";
import {useCustomStyles} from "../../constants/styles";
import {ReducerActions, homeReducer, initialState} from "./homeReducer";
import {HomeFeed} from "./homeFeed";
import {HomeNewestRecipes} from "./homeNewestRecipes";
import {HomeStats} from "./homeStats";
import {HomeNextEvents} from "./homeNextEvents";
import {HomePassedEvents} from "./homePassedEvents";
import {HomeOngoingEvent} from "./homeOngoingEvent";

/* ===================================================================
// =============================== Page ==============================
// =================================================================== */

/**
 * Startseite nach dem Login. Lädt Events, Rezepte, Feed, Statistik
 * und Systemmeldungen parallel und zeigt sie in einem 2-Spalten-Layout an.
 */
export const HomePage = () => {
  const database = useDatabase();
  const authUser = useAuthUser();
  const location = useLocation();

  const classes = useCustomStyles();
  const navigate = useNavigate();

  const navigationValuesContext = React.useContext(NavigationValuesContext);
  const [state, dispatch] = React.useReducer(homeReducer, initialState);

  /* ------------------------------------------
  // Snackbar aus location.state (z.B. nach Anlass löschen)
  // ------------------------------------------ */
  React.useEffect(() => {
    if (location.state?.["snackbar"] && !state.snackbar.open) {
      dispatch({
        type: ReducerActions.SNACKBAR_SET,
        payload: location.state["snackbar"],
      });
    }
  }, [location.state]);

  /* ------------------------------------------
  // Navigation-Handler
  // ------------------------------------------ */
  React.useEffect(() => {
    navigationValuesContext?.setNavigationValues({
      action: Action.NONE,
      object: NavigationObject.home,
    });
    // Nur beim Mount setzen; navigationValuesContext im Dep-Array löst eine Endlosschleife aus
  }, []);

  /* ------------------------------------------
  // Daten aus der DB lesen
  // ------------------------------------------ */

  // Events: einmal laden, clientseitig in aktuell/vergangen aufteilen
  React.useEffect(() => {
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
            (a, b) =>
              (getNearestUpcomingStartDate(a, today)?.getTime() ?? Infinity) -
              (getNearestUpcomingStartDate(b, today)?.getTime() ?? Infinity),
          );
        const passed = result.filter((event) => getMaxDate(event) < today);
        dispatch({
          type: ReducerActions.EVENTS_FETCH_SUCCESS,
          payload: {actual, passed},
        });
      })
      .catch((error) => {
        // Vorübergehende Netzfehler (z.B. Mobilgerät kurz offline) sind
        // erwartbar — dem Nutzer trotzdem anzeigen, aber nicht an Sentry melden.
        if (!isTransientNetworkError(error) && !isMissingSessionError(error)) {
          Sentry.captureException(toError(error));
        }
        dispatch({
          type: ReducerActions.EVENTS_FETCH_ERROR,
          payload: toError(error),
        });
      });
  }, [authUser]);

  // Neueste publizierte Rezepte
  React.useEffect(() => {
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
        if (!isTransientNetworkError(error) && !isMissingSessionError(error)) {
          Sentry.captureException(toError(error));
        }
        dispatch({
          type: ReducerActions.NEWEST_RECIPES_FETCH_ERROR,
          payload: toError(error),
        });
      });
  }, [authUser]);

  // Feed-Einträge
  React.useEffect(() => {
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
        if (!isTransientNetworkError(error) && !isMissingSessionError(error)) {
          Sentry.captureException(toError(error));
        }
        dispatch({
          type: ReducerActions.FEED_FETCH_ERROR,
          payload: toError(error),
        });
      });
  }, [authUser]);

  // Statistik
  React.useEffect(() => {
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
        if (!isTransientNetworkError(error) && !isMissingSessionError(error)) {
          Sentry.captureException(toError(error));
        }
        dispatch({
          type: ReducerActions.STATS_FETCH_ERROR,
          payload: toError(error),
        });
      });
  }, [authUser]);

  // Systemmeldungen
  React.useEffect(() => {
    if (!authUser) return;

    database.systemMessages
      .getValidMessages()
      .then((result) => {
        const withText = result.filter((msg) => msg.text);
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
        if (!isTransientNetworkError(error) && !isMissingSessionError(error)) {
          Sentry.captureException(toError(error));
        }
      });
  }, [authUser]);

  /* ------------------------------------------
  // Vergangene Anlässe anzeigen/ausblenden
  // ------------------------------------------ */
  const onShowPassedEvents = React.useCallback(() => {
    dispatch({type: ReducerActions.TOGGLE_PASSED_EVENTS});
  }, []);

  /* ------------------------------------------
  // Feed-Einträge ein-/ausklappen
  // ------------------------------------------ */
  const onToggleFeedExpanded = React.useCallback(() => {
    if (!state.showFeedExpanded) {
      trackEvent(AnalyticsEvent.HOME_FEED_SHOW_MORE);
    }
    dispatch({type: ReducerActions.TOGGLE_FEED_EXPANDED});
  }, [state.showFeedExpanded]);

  /* ------------------------------------------
  // Objekte öffnen
  // ------------------------------------------ */
  const onEventClick = React.useCallback(
    (raisedEvent: React.MouseEvent<HTMLButtonElement>) => {
      const uid = raisedEvent.currentTarget.dataset.eventUid;
      const event =
        state.events.find((event) => event.uid === uid) ??
        state.passedEvents.find((event) => event.uid === uid);

      if (!event) return;

      navigate(`${EVENT}/${event.uid}`, {
        state: {
          action: Action.VIEW,
          event: event,
        },
      });
    },
    [state.events, state.passedEvents, navigate],
  );

  const onCreateNewEvent = React.useCallback(() => {
    navigate(`${CREATE_NEW_EVENT}`);
  }, [navigate]);

  const onRecipeClick = React.useCallback(
    (clickEvent: React.MouseEvent<HTMLButtonElement>) => {
      const recipeUid = clickEvent.currentTarget.dataset.recipeUid;
      const recipe = state.recipes.find(
        (recipe) => recipe.sourceObject.uid === recipeUid,
      );

      if (!recipe) return;

      navigate(`${RECIPE}/${recipeUid}`, {
        state: {
          action: Action.VIEW,
          recipeShort: {
            uid: recipe.sourceObject.uid,
            name: recipe.sourceObject.name,
            pictureSrc: recipe.sourceObject.pictureSrc,
          },
          recipeType: RecipeType.public,
        },
      });
    },
    [state.recipes, navigate],
  );

  const onFeedEntryClick = React.useCallback(
    (clickEvent: React.MouseEvent<HTMLElement>) => {
      const feedUid = clickEvent.currentTarget.dataset.feedUid;
      const feedEntry = state.feed.find(
        (feedEntry) => feedEntry.uid === feedUid,
      );
      if (!feedEntry) return;

      switch (feedEntry.feedType) {
        case FeedType.recipePublished:
        case FeedType.recipeRated:
        case FeedType.recipeCommented:
          navigate(`${RECIPE}/${feedEntry.sourceObject.uid}`, {
            state: {action: Action.VIEW},
          });
          break;
        default:
          navigate(`${USER_PUBLIC_PROFILE}/${feedEntry.user.uid}`, {
            state: {
              action: Action.VIEW,
              displayName: feedEntry.user.displayName,
              pictureSrc: feedEntry.user.pictureSrc,
            },
          });
      }
    },
    [state.feed, navigate],
  );

  /* ------------------------------------------
  // Snackbar schliessen
  // ------------------------------------------ */
  const handleSnackbarClose = React.useCallback(
    (
      _event: globalThis.Event | SyntheticEvent<Element, globalThis.Event>,
      reason: SnackbarCloseReason,
    ) => {
      if (reason === "clickaway") return;
      dispatch({type: ReducerActions.SNACKBAR_CLOSE});
    },
    [],
  );
  if (!authUser) {
    return null;
  }

  return (
    <React.Fragment>
      <HomeHeader authUser={authUser} />
      <Container sx={classes.container} component="main" maxWidth="xl">
        <Grid
          container
          spacing={2}
          sx={{
            justifyContent: "center",
          }}
        >
          {state.systemMessages.map((msg) => (
            <Grid size={12} key={`systemMessage_${msg.uid}`}>
              <AlertSystemMessage systemMessage={msg} />
            </Grid>
          ))}
          <HomeOngoingEvent events={state.events} />
          <Grid size={12}>
            <HomeNextEvents
              events={state.events}
              isLoadingEvents={state.isLoadingEvents}
              error={state.eventsError}
              onCardClick={onEventClick}
              onCreateNewEvent={onCreateNewEvent}
            />
          </Grid>
          <Grid size={12}>
            <HomePassedEvents
              events={state.passedEvents}
              showPassedEvents={state.showPassedEvents}
              onCardClick={onEventClick}
              onShowPassedEvents={onShowPassedEvents}
            />
          </Grid>
          <Grid size={12}>
            <Divider sx={{mb: "2rem"}} />
          </Grid>
          <Grid size={{xs: 12, sm: 4}}>
            <HomeNewestRecipes
              recipes={state.recipes}
              isLoadingRecipes={state.isLoadingNewestRecipes}
              error={state.recipesError}
              onCardClick={onRecipeClick}
            />
          </Grid>
          <Grid size={{xs: 12, sm: 4}}>
            <HomeFeed
              feed={state.feed}
              isLoadingFeed={state.isLoadingFeed}
              onListEntryClick={onFeedEntryClick}
              showFeedExpanded={state.showFeedExpanded}
              onToggleFeedExpanded={onToggleFeedExpanded}
            />
          </Grid>
          <Grid size={{xs: 12, sm: 4}}>
            <HomeStats
              stats={state.stats}
              isLoadingStats={state.isLoadingStats}
            />
          </Grid>
        </Grid>
      </Container>
      <CustomSnackbar
        message={state.snackbar.message}
        severity={state.snackbar.severity}
        snackbarOpen={state.snackbar.open}
        handleClose={handleSnackbarClose}
      />
    </React.Fragment>
  );
};

/* ===================================================================
// ============================= Header ==============================
// =================================================================== */

/**
 * Kopfbereich der Startseite mit Begrüssung und Untertitel.
 *
 * @param authUser - Der angemeldete Benutzer
 */
interface HomeHeaderProps {
  authUser: AuthUser;
}
const HomeHeader = ({authUser}: HomeHeaderProps) => {
  return (
    <PageTitle
      title={TEXT.PAGE_TITLE_HOME(authUser.publicProfile.displayName)}
      subTitle={TEXT.PAGE_SUBTITLE_HOME}
      windowTitle={`${TEXT.APP_NAME} | Home`}
    />
  );
};
