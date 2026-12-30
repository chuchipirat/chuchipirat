import {
  type MouseEvent,
  SyntheticEvent,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from "react";
import {useNavigate, useLocation} from "react-router";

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

import {useAuthUser} from "../Session/authUserContext";
import {FeedType} from "../Shared/feed.class";
import {Action} from "../../constants/actions";
import {RecipeType} from "../Recipe/recipe.class";
import {
  NavigationValuesContext,
  NavigationObject,
} from "../Navigation/navigationContext";
import {CustomSnackbar} from "../Shared/customSnackbar";
import {AlertSystemMessage} from "../Admin/SystemMessage/systemMessage";
import {useCustomStyles} from "../../constants/styles";
import {ReducerActions} from "./home.reducer";
import {HomeFeed} from "./homeFeed";
import {HomeNewestRecipes} from "./homeNewestRecipes";
import {HomeStats} from "./homeStats";
import {HomeNextEvents} from "./homeNextEvents";
import {HomePassedEvents} from "./homePassedEvents";
import {HomeOngoingEvent} from "./homeOngoingEvent";
import {useHomeData} from "./useHomeData";
import {getEventLifecycleStatus} from "../Database/Repository/EventRepository";

/**
 * Startseite nach dem Login.
 *
 * Ordnet die Abschnitte an und führt zu Anlässen, Rezepten und Profilen. Die Daten
 * lädt `useHomeData`, jeder Abschnitt liegt in einer eigenen Datei.
 */
export const HomePage = () => {
  const authUser = useAuthUser();
  const {state, dispatch} = useHomeData(authUser);

  const location = useLocation();

  const classes = useCustomStyles();
  const navigate = useNavigate();

  const navigationValuesContext = useContext(NavigationValuesContext);

  /* ------------------------------------------
  // Snackbar aus location.state (z.B. nach Anlass löschen)
  // ------------------------------------------ */
  useEffect(() => {
    if (location.state?.["snackbar"] && !state.snackbar.open) {
      dispatch({
        type: ReducerActions.SNACKBAR_SET,
        payload: location.state["snackbar"],
      });
    }
  }, [location.state, dispatch]);

  /* ------------------------------------------
  // Navigation-Handler
  // ------------------------------------------ */
  useEffect(() => {
    navigationValuesContext?.setNavigationValues({
      action: Action.NONE,
      object: NavigationObject.home,
    });
    // Nur beim Mount setzen; navigationValuesContext im Dep-Array löst eine Endlosschleife aus
  }, []);

  /* ------------------------------------------
  // Feed-Einträge ein-/ausklappen
  // ------------------------------------------ */
  const onToggleFeedExpanded = useCallback(() => {
    if (!state.showFeedExpanded) {
      trackEvent(AnalyticsEvent.HOME_FEED_SHOW_MORE);
    }
    dispatch({type: ReducerActions.TOGGLE_FEED_EXPANDED});
  }, [state.showFeedExpanded, dispatch]);

  /* ------------------------------------------
  // Objekte öffnen
  // ------------------------------------------ */
  const onEventClick = useCallback(
    (raisedEvent: MouseEvent<HTMLButtonElement>) => {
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

  const onCreateNewEvent = useCallback(() => {
    navigate(CREATE_NEW_EVENT);
  }, [navigate]);

  const onRecipeClick = useCallback(
    (clickEvent: MouseEvent<HTMLButtonElement>) => {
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

  const onFeedEntryClick = useCallback(
    (clickEvent: MouseEvent<HTMLElement>) => {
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
  const handleSnackbarClose = useCallback(
    (
      _event: globalThis.Event | SyntheticEvent<Element, globalThis.Event>,
      reason: SnackbarCloseReason,
    ) => {
      if (reason === "clickaway") return;
      dispatch({type: ReducerActions.SNACKBAR_CLOSE});
    },
    [dispatch],
  );

  const ongoingEvents = useMemo(
    () =>
      state.events.filter(
        (event) => getEventLifecycleStatus(event) === "ongoing",
      ),

    [state.events],
  );
  const upcomingEvents = useMemo(
    () =>
      state.events.filter(
        (event) => getEventLifecycleStatus(event) === "upcoming",
      ),

    [state.events],
  );

  if (!authUser) {
    return null;
  }

  return (
    <>
      <PageTitle
        title={TEXT.PAGE_TITLE_HOME(authUser.publicProfile.displayName)}
        subTitle={TEXT.PAGE_SUBTITLE_HOME}
        windowTitle={`${TEXT.APP_NAME} | Home`}
        align="left"
      />
      <Container sx={classes.container} component="main" maxWidth="xl">
        <Grid container spacing={4}>
          {state.systemMessages.map((systemMessage) => (
            <Grid size={12} key={`systemMessage_${systemMessage.uid}`}>
              <AlertSystemMessage systemMessage={systemMessage} />
            </Grid>
          ))}

          <Grid size={{xs: 12, lg: 8}}>
            <Grid container spacing={2}>
              {ongoingEvents.map((event) => (
                <Grid size={12} key={"ongoingEvent_" + event.uid}>
                  <HomeOngoingEvent event={event} onCardClick={onEventClick} />
                </Grid>
              ))}
              <Grid size={12}>
                <HomeNextEvents
                  events={upcomingEvents}
                  hasOngoingEvent={ongoingEvents.length > 0}
                  isLoadingEvents={state.isLoadingEvents}
                  hasPassedEvents={state.passedEvents.length > 0}
                  error={state.eventsError}
                  onCardClick={onEventClick}
                  onCreateNewEvent={onCreateNewEvent}
                />
              </Grid>
              <Grid size={12}>
                <HomePassedEvents
                  events={state.passedEvents}
                  onCardClick={onEventClick}
                />
              </Grid>
            </Grid>
          </Grid>
          <Grid size={{xs: 12, lg: 4}}>
            <Grid container spacing={2}>
              <Grid size={12} sx={{display: {lg: "none"}}}>
                <Divider />
              </Grid>
              <Grid size={12}>
                <HomeNewestRecipes
                  recipes={state.recipes}
                  isLoadingRecipes={state.isLoadingNewestRecipes}
                  error={state.recipesError}
                  onCardClick={onRecipeClick}
                />
              </Grid>
              <Grid size={12}>
                <HomeFeed
                  feed={state.feed}
                  isLoadingFeed={state.isLoadingFeed}
                  onListEntryClick={onFeedEntryClick}
                  showFeedExpanded={state.showFeedExpanded}
                  onToggleFeedExpanded={onToggleFeedExpanded}
                />
              </Grid>
              <Grid size={12}>
                <HomeStats
                  stats={state.stats}
                  isLoadingStats={state.isLoadingStats}
                />
              </Grid>
            </Grid>
          </Grid>
        </Grid>
      </Container>
      <CustomSnackbar
        message={state.snackbar.message}
        severity={state.snackbar.severity}
        snackbarOpen={state.snackbar.open}
        handleClose={handleSnackbarClose}
      />
    </>
  );
};
