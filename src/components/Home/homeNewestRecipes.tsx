import {memo, type MouseEvent} from "react";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import Card from "@mui/material/Card";
import CardHeader from "@mui/material/CardHeader";
import CardActionArea from "@mui/material/CardActionArea";
import Box from "@mui/material/Box";

import * as TEXT from "../../constants/text";
import {useCustomStyles} from "../../constants/styles";

import {FeedDomain} from "../Database/Repository/FeedRepository";

import {AlertMessage} from "../Shared/AlertMessage";
import {RecipeCardLoading} from "../Recipe/recipeCard";
import {RECIPE_DISPLAY as DEFAULT_RECIPE_DISPLAY} from "../../constants/defaultValues";
import {ImageRepository} from "../../constants/imageRepository";

/**
 * Props des Abschnitts mit den neuesten Rezepten.
 *
 * @param recipes - Feed-Einträge der zuletzt veröffentlichten Rezepte.
 * @param isLoadingRecipes - Zeigt Platzhalter statt der Rezepte.
 * @param error - Fehler beim Laden, erscheint als Meldung über den Rezepten.
 * @param onCardClick - Klick auf eine Karte. Die UID des Rezepts steht im Attribut `data-recipe-uid`.
 */
type HomeNewestRecipesProps = {
  recipes: FeedDomain[];
  isLoadingRecipes: boolean;
  error: Error | null;
  onCardClick: (event: MouseEvent<HTMLButtonElement>) => void;
};

/**
 * Abschnitt «Die neusten Rezepte» mit einer Karte pro Rezept.
 *
 * Das Bild vergrössert sich beim Überfahren der Karte per CSS. Der Selektor sucht
 * die Klasse `MuiCardMedia-root`, darum trägt die `Box` mit dem Bild diesen Namen.
 */
export const HomeNewestRecipes = memo(
  ({recipes, isLoadingRecipes, error, onCardClick}: HomeNewestRecipesProps) => {
    const classes = useCustomStyles();

    return (
      <Grid
        container
        spacing={2}
        sx={{
          justifyContent: "center",
        }}
      >
        <Grid size={12} key={"recipeTitle"}>
          <Typography
            align="center"
            gutterBottom={true}
            variant="h5"
            component="h2"
          >
            {TEXT.NEWEST_RECIPES}
          </Typography>
        </Grid>
        {error && (
          <Grid size={12}>
            <AlertMessage
              error={error}
              messageTitle={TEXT.ALERT_TITLE_WAIT_A_MINUTE}
            />
          </Grid>
        )}
        {isLoadingRecipes &&
          [...Array(DEFAULT_RECIPE_DISPLAY).keys()].map((index) => (
            <Grid size={{xs: 6, lg: 12}} key={"emptyRecipeGrid_" + index}>
              <RecipeCardLoading key={"emptyRecipeCard_" + index} />
            </Grid>
          ))}
        {!isLoadingRecipes && recipes.length === 0 && !error && (
          <Grid size={12}>
            <Typography align="center" color="textSecondary">
              {TEXT.HOME_EMPTY_RECIPES}
            </Typography>
          </Grid>
        )}
        {recipes.map((recipe) => (
          <Grid size={{xs: 12, md: 6}} key={"recipeGrid_" + recipe.uid}>
            <Card sx={classes.card} key={"recipeCard_" + recipe.uid}>
              <CardActionArea
                data-recipe-uid={recipe.sourceObject.uid}
                onClick={onCardClick}
                sx={{
                  height: "100%",
                  "&:hover .MuiCardMedia-root": {
                    transform: "scale(1.05)",
                  },
                }}
              >
                <Box component={"div"} sx={classes.card}>
                  <Box sx={{overflow: "hidden"}}>
                    <Box
                      className="MuiCardMedia-root"
                      sx={{
                        ...classes.cardMedia,
                        backgroundImage: `url(${
                          recipe.sourceObject.pictureSrc
                            ? recipe.sourceObject.pictureSrc
                            : ImageRepository.getEnvironmentRelatedPicture()
                                .CARD_PLACEHOLDER_MEDIA
                        })`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                        transition: "transform 0.5s ease",
                      }}
                      title={recipe.sourceObject.name}
                    />
                  </Box>
                  <CardHeader title={recipe.sourceObject.name} />
                </Box>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>
    );
  },
);
HomeNewestRecipes.displayName = "HomeNewestRecipes";
