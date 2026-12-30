/**
 * Karte zuoberst auf der Startseite, solange ein Anlass läuft: Was wird heute noch
 * gekocht, und wie wird das Wetter?
 *
 * Mahlzeiten und Wetter lädt die Karte selbst, damit die Startseite nicht darauf
 * wartet.
 */
import {memo, MouseEvent} from "react";

import Grid from "@mui/material/Grid";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Typography from "@mui/material/Typography";

import ChevronRightOutlinedIcon from "@mui/icons-material/ChevronRightOutlined";

import * as TEXT from "../../constants/text";

import {useNavigate} from "react-router";

import {
  EventDomain,
  getActiveDateSlice,
} from "../Database/Repository/EventRepository";

import {OngoingMealRecipeDisplay} from "./todaysMealGroups";

import {getDayOfEventLabel} from "./eventCountdown";
import {generatePlanedPortionsText} from "../Event/Menuplan/menuplan.constants";

import {EVENT} from "../../constants/routes";
import {ImageWithPlaceholder} from "../Shared/imageWithPlaceholder";
import {useTodaysMeals} from "./useTodaysMeals";
import {useEventWeather} from "./useEventWeather";
import {EventWeather} from "../Event/Event/eventWeather";
import {EventGroupConfiguration} from "../Event/GroupConfiguration/groupConfiguration.class";

/**
 * Props der Zeile eines Rezepts.
 *
 * @param recipe - Das heute eingeplante Rezept.
 * @param groupConfiguration - Gruppen des Anlasses, nötig für den Text der Portionen.
 * @param onClick - Klick auf die Zeile.
 */
type OngoingRecipeRowProps = {
  recipe: OngoingMealRecipeDisplay;
  groupConfiguration: EventGroupConfiguration;
  onClick: () => void;
};

/**
 * Zeile eines heute eingeplanten Rezepts mit kleinem Bild, Name und Portionen.
 * Lange Namen brechen um, Bild und Pfeil behalten ihre Grösse.
 */
const OngoingRecipeRow = ({
  recipe,
  groupConfiguration,
  onClick,
}: OngoingRecipeRowProps) => {
  return (
    <CardActionArea
      onClick={onClick}
      sx={{display: "flex", alignItems: "center", gap: 1.5, py: 0.75}}
    >
      <ImageWithPlaceholder
        src={recipe.pictureSrc}
        alt={recipe.recipeName}
        sx={{width: 56, height: 56, borderRadius: 1, flexShrink: 0}}
      />
      <Box sx={{flexGrow: 1, minWidth: 0}}>
        <Typography variant="body2">
          {recipe.recipeName}
          {recipe.variantName
            ? ` [${TEXT.VARIANT}: ${recipe.variantName}]`
            : ""}
        </Typography>
        <Typography variant="caption" component="div" color="textSecondary">
          {generatePlanedPortionsText({
            uid: recipe.mealPlanRecipeUid,
            portionPlan: recipe.plan,
            groupConfiguration: groupConfiguration,
          })}
        </Typography>
      </Box>
      <ChevronRightOutlinedIcon color="action" />
    </CardActionArea>
  );
};

/**
 * Props der Karte eines laufenden Anlasses.
 *
 * @param event - Der laufende Anlass.
 * @param onCardClick - Klick auf den Kopf der Karte.
 */
type HomeOngoingEventProps = {
  event: EventDomain;
  onCardClick: (event: MouseEvent<HTMLButtonElement>) => void;
};

/**
 * Karte eines laufenden Anlasses mit Tag, heute noch anstehenden Mahlzeiten und
 * Wetter. Sie bleibt auch stehen, wenn heute nichts mehr ansteht oder die
 * Mahlzeiten nicht geladen werden konnten.
 */
export const HomeOngoingEvent = memo(
  ({event, onCardClick}: HomeOngoingEventProps) => {
    const navigate = useNavigate();
    const data = useTodaysMeals(event.uid);
    const activeSlice = getActiveDateSlice(event);
    const weatherDays = useEventWeather(event.location, activeSlice);

    if (!activeSlice) return null;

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
      <Card variant="outlined" sx={{borderColor: "primary.main"}}>
        <CardActionArea
          data-event-uid={event.uid}
          onClick={onCardClick}
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            p: 2,
          }}
        >
          <Box>
            <Typography variant="h6" component="h2">
              {event.name}
            </Typography>
            <Typography
              variant="body2"
              color="textSecondary"
            >{`${TEXT.EVENT_ONGOING_TITLE} · ${getDayOfEventLabel(activeSlice)}`}</Typography>
          </Box>
          <Box>
            <ChevronRightOutlinedIcon color="action" />
          </Box>
        </CardActionArea>
        <Box sx={{px: 2, pb: 2}}>
          {data?.mealGroups.length === 0 && (
            <Typography variant="body2" color="textSecondary">
              {TEXT.EVENT_ONGOING_NOTHING_LEFT}
            </Typography>
          )}
          {data?.mealGroups.map((group) => (
            <Box key={"ongoingMealType_" + group.mealTypeName} sx={{mb: 2}}>
              <Typography variant="subtitle2" component="h3">
                {TEXT.EVENT_ONGOING_MEAL(group.mealTypeName)}
              </Typography>
              <Grid container columnSpacing={2}>
                {group.recipes.map((recipe) => (
                  <Grid
                    key={"ongoingRecipe_" + recipe.mealPlanRecipeUid}
                    size={{xs: 12, sm: group.recipes.length === 1 ? 12 : 6}}
                  >
                    <OngoingRecipeRow
                      recipe={recipe}
                      groupConfiguration={data.groupConfiguration}
                      onClick={() => onRecipeClick(recipe)}
                    />
                  </Grid>
                ))}
              </Grid>
            </Box>
          ))}
          <EventWeather days={weatherDays} spread />
        </Box>
      </Card>
    );
  },
);
HomeOngoingEvent.displayName = "HomeOngoingEvent";
