import type {JSX, MouseEvent} from "react";
import {useCustomStyles} from "../../constants/styles";

import Typography from "@mui/material/Typography";
import Card from "@mui/material/Card";
import CardHeader from "@mui/material/CardHeader";
import CardContent from "@mui/material/CardContent";
import CardActions from "@mui/material/CardActions";
import Tooltip from "@mui/material/Tooltip";
import Grid from "@mui/material/Grid";
import CardActionArea from "@mui/material/CardActionArea";
import Fab from "@mui/material/Fab";
import Rating from "@mui/material/Rating";
import Skeleton from "@mui/material/Skeleton";
import Box from "@mui/material/Box";
import InfoIcon from "@mui/icons-material/Info";
import AddIcon from "@mui/icons-material/Add";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutlined";

import {RecipeShort} from "./recipe.types";
import * as TEXT from "../../constants/text";

import {Utils} from "../Shared/utils.class";
import {
  Diet,
  DietProperties,
  SELECTABLE_ALLERGENS,
} from "../Product/product.types";
import {RecipeType} from "./recipe.class";
import {ImageWithPlaceholder} from "../Shared/imageWithPlaceholder";

// ===================================================================== */
/**
 * Eigenschaften von {@link RecipeCard}.
 *
 * @param recipe Kurzinformationen zum Rezept.
 * @param onCardClick Wird beim Klick auf die Karte aufgerufen.
 * @param ribbon Band in der Ecke der Karte.
 * @param fabButtonIcon Symbol des runden Knopfs, sonst ein Plus.
 * @param onFabButtonClick Wird beim Klick auf den runden Knopf aufgerufen. Fehlt es, fehlt der Knopf.
 */
type RecipeCardProps = {
  recipe: RecipeShort;
  onCardClick: (event: MouseEvent<HTMLButtonElement>) => void;
  ribbon?: CardRibbonProps;
  fabButtonIcon?: JSX.Element;
  onFabButtonClick?: (event: MouseEvent<HTMLButtonElement>) => void;
};
// ===================================================================== */
/**
 * Rezept-Karte zur Anzeige eines Kurz-Rezepts mit Bild, Titel, Bewertungen
 * und optionalem Ribbon sowie FAB-Button. Wird im Rezeptübersichtsraster verwendet.
 * Das Bild vergrössert sich beim Überfahren der Karte per CSS.
 *
 * @param props - Eigenschaften gemäss RecipeCardProps.
 * @returns JSX-Element der Rezeptkarte.
 */
export const RecipeCard = ({
  recipe,
  onCardClick,
  ribbon,
  fabButtonIcon,
  onFabButtonClick: onFabButtonClickSuper,
}: RecipeCardProps) => {
  const classes = useCustomStyles();

  const createInfoLine = (dietProperties: DietProperties) => {
    let infoLine = "";

    if (dietProperties.diet != Diet.Meat) {
      infoLine = addTextEntry(infoLine, TEXT.DIET_TYPES[dietProperties.diet]);
    }

    SELECTABLE_ALLERGENS.filter(
      (allergen) => !dietProperties.allergens.includes(allergen),
    ).forEach((allergen) => {
      infoLine = addTextEntry(infoLine, TEXT.ALLERGENS_FREE_TYPES[allergen]);
    });

    return infoLine;
  };
  const addTextEntry = (existingText: string, textToAdd: string) => {
    return existingText ? existingText + ", " + textToAdd : textToAdd;
  };
  /* ------------------------------------------
  // Fab-Button Handling
  // ------------------------------------------ */
  const onFabButtonClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (!onFabButtonClickSuper) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    onFabButtonClickSuper(event);
  };
  const infoLine = createInfoLine(recipe.dietProperties);

  return (
    <Card
      sx={{
        ...classes.card,
        "&:hover .MuiCardMedia-root": {transform: "scale(1.05)"},
      }}
    >
      <CardActionArea
        id={"recipeCardActionArea_" + recipe.uid}
        onClick={onCardClick}
        sx={{height: "100%"}}
      >
        <Box component="div" sx={classes.card}>
          <div style={{overflow: "hidden"}}>
            {ribbon && (
              <CardRibbon
                cssProperty={ribbon.cssProperty}
                icon={ribbon.icon}
                tooltip={ribbon.tooltip}
              />
            )}
            <ImageWithPlaceholder
              sx={{
                aspectRatio: "16 / 9",
                transition: "transform 0.5s ease",
              }}
              src={recipe.pictureSrc}
              alt={recipe.name}
              title={recipe.name}
            />
          </div>
          <CardHeader
            title={
              <span>
                {recipe.name}
                <span>
                  <Typography variant="subtitle1" color="textSecondary">
                    {recipe.type === RecipeType.variant
                      ? ` [${TEXT.VARIANT}: ${recipe.variantName}]`
                      : ``}
                  </Typography>
                </span>
              </span>
            }
            subheader={
              <Typography variant="body2" color="textSecondary">
                {Utils.isUrl(recipe.source)
                  ? Utils.getDomain(recipe.source)
                  : recipe.source}
              </Typography>
            }
          />
          <CardContent sx={classes.cardContent}>
            {infoLine ? (
              <Grid container spacing={1}>
                <Grid size={2}>
                  <InfoIcon fontSize="small" color="action" />
                </Grid>
                <Grid size={10}>
                  <Typography>{infoLine}</Typography>
                </Grid>
              </Grid>
            ) : (
              <div />
            )}
          </CardContent>

          {/* <CardActions> */}
          <CardActions
            sx={{
              ...classes.cardActions,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Box sx={{display: "flex", alignItems: "center", gap: 1}}>
              <Box sx={{display: "flex", alignItems: "center"}}>
                <Rating value={recipe.rating.avgRating} size="small" readOnly />
                <Typography
                  variant="body2"
                  color="textSecondary"
                  sx={{marginLeft: "0.5rem"}}
                >
                  {`${recipe.rating.noRatings} ${
                    recipe.rating.noRatings === 1 ? TEXT.VOTE : TEXT.VOTES
                  }`}
                </Typography>
              </Box>
              {(recipe.noComments ?? 0) > 0 && (
                <Box sx={{display: "flex", alignItems: "center", gap: 0.5}}>
                  <ChatBubbleOutlineIcon fontSize="small" color="action" />
                  <Typography variant="body2" color="textSecondary">
                    {recipe.noComments}
                  </Typography>
                </Box>
              )}
            </Box>
            {onFabButtonClickSuper ? (
              <Fab
                id={"recipeCardFab_" + recipe.uid}
                size="small"
                color="primary"
                aria-label="add"
                onMouseDown={(event) => event.stopPropagation()}
                onClick={onFabButtonClick}
              >
                {fabButtonIcon ? fabButtonIcon : <AddIcon />}
              </Fab>
            ) : null}
          </CardActions>
        </Box>
      </CardActionArea>
    </Card>
  );
};
/* ===================================================================
// =====================Rezept Karte am laden ========================
// =================================================================== */
const RecipeCardLoading = () => {
  const classes = useCustomStyles();

  return (
    <Card sx={classes.card}>
      {/* Card Media */}
      <Skeleton animation="wave" variant="rectangular" sx={classes.cardMedia} />
      <CardContent sx={classes.cardContent}>
        <Typography gutterBottom={true} variant="h5" component="h2">
          <Skeleton />
        </Typography>
      </CardContent>
    </Card>
  );
};
/* ===================================================================
// ===================== Ribbon auf der Karte ========================
// =================================================================== */
/**
 * Eigenschaften für Card-Ribbon
 * @param cssProperty - CSS Eigenschaften
 * @param icon - MUI-Icon, dass auf dem Ribon angezeigt wird
 * @param tooltip - Text, der als Tooltip angezeigt wird.
 */
export type CardRibbonProps = {
  cssProperty: string;
  icon: JSX.Element;
  tooltip?: string;
};
/**
 * Ribon auf der Karte
 * @param Object - Siehe CardRibbonProps
 * @returns JSX-Element des Bands.
 */
export const CardRibbon = ({cssProperty, icon, tooltip}: CardRibbonProps) => {
  return (
    <div className={cssProperty}>
      {tooltip ? (
        <Tooltip title={tooltip} arrow>
          {icon}
        </Tooltip>
      ) : (
        icon
      )}
    </div>
  );
};

export {RecipeCardLoading};
