import {memo, useCallback, useEffect, useState} from "react";

import Grid from "@mui/material/Grid";
import Divider from "@mui/material/Divider";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardMedia from "@mui/material/CardMedia";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";

import * as TEXT from "../../constants/text";

import {useCustomStyles} from "../../constants/styles";
import {useDatabase} from "../Database/DatabaseContext";
import {useNavigate} from "react-router";

import {
  EventDomain,
  getActiveDateSlice,
  getEventLifecycleStatus,
} from "../Database/Repository/EventRepository";

import {EventGroupConfiguration} from "../Event/GroupConfiguration/groupConfiguration.class";
import {MenuplanData} from "../Event/Menuplan/menuplan.types";
import {
  buildTodaysMealGroups,
  OngoingMealRecipeDisplay,
  OngoingMealTypeGroup,
} from "./todaysMealGroups";

import {formatLocalDate} from "../../utils/dateUtils";
import {RecipeType} from "../Recipe/recipe.class";
import {captureUnexpectedError} from "../../utils/errorUtils";
import {createEmptyMenuplan} from "../Event/Menuplan/menuplanService";
import {getDayOfEventLabel} from "./eventCountdown";
import {ImageRepository} from "../../constants/imageRepository";
import {generatePlanedPortionsText} from "../Event/Menuplan/menuplan.constants";

import {EVENT} from "../../constants/routes";

/**
 * Geladene Daten der Sektion eines laufenden Anlasses.
 *
 * @param menuplan - Menüplan des Anlasses.
 * @param groupConfiguration - Gruppen des Anlasses, nötig für den Text der Portionen.
 * @param mealGroups - Heute noch anstehende Mahlzeiten.
 */
type OngoingEventData = {
  menuplan: MenuplanData;
  groupConfiguration: EventGroupConfiguration;
  mealGroups: OngoingMealTypeGroup[];
};

/**
 * Props des Abschnitts «Läuft gerade».
 *
 * @param events - Alle aktuellen Anlässe. Welche davon laufen, prüft der Abschnitt selbst.
 */
type HomeOngoingEventProps = {
  events: EventDomain[];
};

/**
 * Abschnitt «Läuft gerade» — rendert für jeden aktuell laufenden Anlass eine
 * eigene Sektion mit den heute noch anstehenden Mahlzeiten. Rendert nichts,
 * wenn kein Anlass gerade läuft.
 */
export const HomeOngoingEvent = ({events}: HomeOngoingEventProps) => {
  const ongoingEvents = events.filter(
    (event) => getEventLifecycleStatus(event) === "ongoing",
  );
  // Verfolgt, welche Sektionen tatsächlich Inhalt anzeigen (jede Sektion
  // entscheidet das selbst, abhängig von ihren asynchron geladenen Daten),
  // um den abschliessenden Trenner nur bei sichtbarem Abschnitt zu zeigen.
  const [visibleEventUids, setVisibleEventUids] = useState<Set<string>>(
    new Set(),
  );

  const handleVisibilityChange = useCallback(
    (eventUid: string, visible: boolean) => {
      setVisibleEventUids((previous) => {
        if (previous.has(eventUid) === visible) return previous;
        const next = new Set(previous);
        if (visible) {
          next.add(eventUid);
        } else {
          next.delete(eventUid);
        }
        return next;
      });
    },
    [],
  );

  return (
    <>
      {ongoingEvents.map((event) => (
        <HomeOngoingEventSection
          key={event.uid}
          event={event}
          onVisibilityChange={handleVisibilityChange}
        />
      ))}
      {visibleEventUids.size > 0 && (
        <Grid size={12}>
          <Divider sx={{mb: "2rem"}} />
        </Grid>
      )}
    </>
  );
};

/**
 * Props der Sektion eines einzelnen Anlasses.
 *
 * @param event - Der laufende Anlass.
 * @param onVisibilityChange - Meldet, ob die Sektion etwas anzeigt.
 */
type HomeOngoingEventSectionProps = {
  event: EventDomain;
  onVisibilityChange: (eventUid: string, visible: boolean) => void;
};

/**
 * Läuft-gerade-Sektion für einen einzelnen laufenden Anlass — lädt dessen
 * Menuplan, Gruppenkonfiguration und Rezeptbilder unabhängig von anderen
 * laufenden Anlässen. Rendert nichts, solange geladen wird, bei Ladefehler
 * oder wenn keine noch relevanten Mahlzeiten mehr anstehen.
 */
const HomeOngoingEventSection = memo(
  ({event, onVisibilityChange}: HomeOngoingEventSectionProps) => {
    const classes = useCustomStyles();
    const database = useDatabase();
    const navigate = useNavigate();
    const [data, setData] = useState<OngoingEventData | null>(null);

    const activeSlice = getActiveDateSlice(event);

    useEffect(() => {
      let cancelled = false;
      setData(null);

      Promise.all([
        database.menuplan.getMenuplanForUi(event.uid),
        database.eventGroupConfig.getGroupConfig(event.uid),
        database.menuplan.getCutoffTimes(),
      ])
        .then(async ([menuplan, groupConfigDomain, cutoffTimes]) => {
          if (cancelled) return;
          const groupConfiguration =
            database.eventGroupConfig.groupConfigDomainToUi(
              groupConfigDomain,
              event.uid,
            );

          const todayStr = formatLocalDate(new Date());
          const recipeUidsToday = new Set<string>();
          Object.values(menuplan.meals)
            .filter((meal) => meal.date === todayStr)
            .forEach((meal) => {
              meal.menuOrder.forEach((menueUid) => {
                menuplan.menues[menueUid]?.mealRecipeOrder.forEach(
                  (mealRecipeUid) => {
                    const recipeUid =
                      menuplan.mealRecipes[mealRecipeUid]?.recipe.recipeUid;
                    if (recipeUid) recipeUidsToday.add(recipeUid);
                  },
                );
              });
            });

          const recipesByUid = await database.recipes.getRecipesByIds(
            Array.from(recipeUidsToday),
          );
          const recipePictures = new Map(
            Array.from(recipesByUid.entries()).map(([uid, recipe]) => [
              uid,
              {
                pictureSrc: recipe.pictureSrc,
                type: recipe.recipeType as RecipeType,
              },
            ]),
          );

          if (!cancelled) {
            setData({
              menuplan,
              groupConfiguration,
              mealGroups: buildTodaysMealGroups(
                menuplan,
                recipePictures,
                cutoffTimes,
              ),
            });
          }
        })
        .catch((fetchError) => {
          captureUnexpectedError(fetchError);
          if (!cancelled) {
            setData({
              menuplan: createEmptyMenuplan(),
              groupConfiguration: new EventGroupConfiguration(),
              mealGroups: [],
            });
          }
        });

      return () => {
        cancelled = true;
      };
    }, [event.uid, database]);

    const isVisible = Boolean(
      data && activeSlice && data.mealGroups.length > 0,
    );

    useEffect(() => {
      onVisibilityChange(event.uid, isVisible);
      return () => onVisibilityChange(event.uid, false);
    }, [event.uid, isVisible, onVisibilityChange]);

    if (!data || !activeSlice || data.mealGroups.length === 0) return null;

    /**
     * Öffnet die Menuplan-Seite mit automatisch geöffnetem Rezept-Drawer für
     * diese Mahlzeit-Einplanung — statt einer eigenen (halbfertig verdrahteten)
     * Rezept-Ansicht wird so exakt derselbe Drawer/Portionen-Bearbeiten-Pfad
     * wiederverwendet wie beim Klick direkt aus dem Menuplan.
     */
    const onRecipeClick = (recipe: OngoingMealRecipeDisplay) => {
      navigate(
        `${EVENT}/${event.uid}?tab=menuplan&openRecipe=${recipe.mealPlanRecipeUid}`,
      );
    };

    return (
      <Grid size={12}>
        <Typography variant="h6" component="h2" align="center">
          {TEXT.EVENT_ONGOING_TITLE}
        </Typography>
        <Typography
          variant="body2"
          align="center"
          sx={{
            color: "text.secondary",
            mb: 1.5,
          }}
        >
          {`${event.name} · ${getDayOfEventLabel(activeSlice)}`}
        </Typography>
        {data.mealGroups.map((group) => (
          <Box key={"ongoingMealType_" + group.mealTypeName} sx={{mb: 2}}>
            <Typography variant="subtitle2" align="center" sx={{mb: 1}}>
              {group.mealTypeName}
            </Typography>
            <Grid
              container
              spacing={1}
              sx={{
                justifyContent: "center",
              }}
            >
              {group.recipes.map((recipe) => (
                <Grid
                  key={"ongoingRecipe_" + recipe.mealPlanRecipeUid}
                  size={{xs: 6, sm: 4, md: 3, lg: 2}}
                >
                  <Card sx={classes.card}>
                    <CardActionArea onClick={() => onRecipeClick(recipe)}>
                      <CardMedia
                        component="img"
                        loading="lazy"
                        sx={{aspectRatio: "16 / 9", objectFit: "cover"}}
                        image={
                          recipe.pictureSrc ||
                          ImageRepository.getEnvironmentRelatedPicture()
                            .CARD_PLACEHOLDER_MEDIA
                        }
                        alt={recipe.recipeName}
                      />
                      <CardContent sx={{p: 1, "&:last-child": {pb: 1}}}>
                        <Typography
                          variant="caption"
                          sx={{
                            display: "block",
                          }}
                        >
                          {recipe.recipeName}
                          {recipe.variantName
                            ? ` [Variante: ${recipe.variantName}]`
                            : ""}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{
                            color: "text.secondary",
                            display: "block",
                          }}
                        >
                          {generatePlanedPortionsText({
                            uid: recipe.mealPlanRecipeUid,
                            portionPlan: recipe.plan,
                            groupConfiguration: data.groupConfiguration,
                          })}
                        </Typography>
                      </CardContent>
                    </CardActionArea>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Box>
        ))}
      </Grid>
    );
  },
);
HomeOngoingEventSection.displayName = "HomeOngoingEventSection";
