import React, {Suspense, SyntheticEvent, lazy} from "react";
import {useNavigate, useLocation} from "react-router";
import * as Sentry from "@sentry/react";

import {Action} from "../../constants/actions";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import {SnackbarCloseReason} from "@mui/material/Snackbar";
import Recipe, {RecipeType} from "./recipe.class";

import {RecipeView} from "./recipe.view";
import {FallbackLoading} from "../Shared/fallbackLoading";
import {CustomSnackbar, SnackbarState} from "../Shared/customSnackbar";

import {RECIPES as ROUTE_RECIPES} from "../../constants/routes";
import {
  DialogType,
  useCustomDialog,
  SingleTextInputResult,
} from "../Shared/customDialogContext";

import {
  PROCEED as TEXT_PROCEED,
  ARE_YOU_SURE_YOU_WANT_TO_CHANGE as TEXT_ARE_YOU_SURE_YOU_WANT_TO_CHANGE,
  PUBLIC_RECIPE as TEXT_PUBLIC_RECIPE,
  RECIPE_NOT_FOUND_OR_NO_ACCESS as TEXT_RECIPE_NOT_FOUND_OR_NO_ACCESS,
} from "../../constants/text";
import {FieldValidationError} from "../Shared/fieldValidation.error.class";
import {useAuthUser} from "../Session/authUserContext";
import {useDatabase} from "../Database/DatabaseContext";
import {
  isMissingSessionError,
  isTransientNetworkError,
  toError,
} from "../../utils/errorUtils";

// Lazy Loading
const RecipeEdit = lazy(() =>
  import("./recipe.edit").then((module) => ({default: module.RecipeEdit})),
);

/* ===================================================================
// ======================== globale Funktionen =======================
// =================================================================== */
enum ReducerActions {
  RECIPE_FETCH_INIT = "RECIPE_FETCH_INIT",
  RECIPE_FETCH_SUCCESS = "RECIPE_FETCH_SUCCESS",
  RECIPE_UPDATE = "RECIPE_UPDATE",
  RECIPE_CHECK_POSITIONS = "RECIPE_CHECK_POSITIONS",
  SET_PROPS = "SET_PROPS",
  MANAGE_LOADING_SCREEN = "MANAGE_LOADING_SCREEN",
  GENERIC_ERROR = "GENERIC_ERROR",
  SNACKBAR_CLOSE = "SNACKBAR_CLOSE",
  SNACKBAR_SHOW = "SNACKBAR_SHOW",
}
export interface OnUpdateRecipeProps {
  recipe: Recipe;
  snackbar?: SnackbarState;
}

/**
 * Diskriminierte Union für alle Reducer-Actions der RecipePage.
 */
type ReducerAction =
  | {type: ReducerActions.RECIPE_FETCH_INIT}
  | {type: ReducerActions.RECIPE_FETCH_SUCCESS; payload: {recipe: Recipe}}
  | {
      type: ReducerActions.RECIPE_UPDATE;
      payload: {recipe: Recipe; snackbar?: SnackbarState};
    }
  | {type: ReducerActions.RECIPE_CHECK_POSITIONS}
  | {
      type: ReducerActions.SET_PROPS;
      payload: {
        recipe?: Recipe;
        uid?: string;
        name?: string;
        pictureSrc?: string;
      };
    }
  | {type: ReducerActions.MANAGE_LOADING_SCREEN; payload: {isLoading: boolean}}
  | {type: ReducerActions.GENERIC_ERROR; payload: Error}
  | {type: ReducerActions.SNACKBAR_CLOSE}
  | {
      type: ReducerActions.SNACKBAR_SHOW;
      payload: {severity: SnackbarState["severity"]; message: string};
    };
type State = {
  recipe: Recipe;
  isLoading: boolean;
  isLoadingPicture: boolean;
  error: Error | null;
  snackbar: SnackbarState;
};

const inititialState: State = {
  recipe: new Recipe(),
  isLoading: false,
  isLoadingPicture: false,
  error: null,
  snackbar: {open: false, severity: "success", message: ""},
};
export interface SwitchEditMode {
  ignoreState?: boolean;
}
const recipeReducer = (state: State, action: ReducerAction): State => {
  let tempSnackbar: SnackbarState;
  let tempIngredients: Recipe["ingredients"];
  let tempPreparationSteps: Recipe["preparationSteps"];
  let tempMaterials: Recipe["materials"];

  switch (action.type) {
    case ReducerActions.RECIPE_FETCH_INIT:
      return {
        ...state,
        isLoading: true,
        // _loadingRecipe: true,
      };
    case ReducerActions.RECIPE_FETCH_SUCCESS:
      // Achtung: Payload ist ein Objekt -->
      // {recipe, scaledPortions, scaledIngredients}
      return {
        ...state,
        recipe: action.payload.recipe,
        isLoading: false,
      };
    case ReducerActions.SET_PROPS:
      // Übergabeparameter setzen
      if (action.payload.recipe) {
        return {
          ...state,
          recipe: action.payload.recipe,
        };
      } else {
        return {
          ...state,
          recipe: {
            ...state.recipe,
            uid: action.payload.uid ?? state.recipe.uid,
            name: action.payload.name ?? state.recipe.name,
            pictureSrc: action.payload.pictureSrc ?? state.recipe.pictureSrc,
          },
        };
      }
    case ReducerActions.RECIPE_UPDATE:
      // Falls das Rezept von einer "Unter"-Seite angepasst wurde
      // erhalten wir hier das Update
      tempSnackbar = {...state.snackbar};
      if (action.payload.snackbar) {
        tempSnackbar = action.payload.snackbar;
      }

      return {
        ...state,
        recipe: action.payload.recipe,
        snackbar: tempSnackbar,
      };
    case ReducerActions.RECIPE_CHECK_POSITIONS:
      // Prüfen, dass sicher eine Position vorhanden ist,
      // wenn die letzte nicht leer ist, eine neue einfügen
      tempIngredients = {...state.recipe.ingredients};
      tempPreparationSteps = {...state.recipe.preparationSteps};
      tempMaterials = {...state.recipe.materials};
      tempIngredients = Recipe.createEmptyListEntryIngredients(tempIngredients);
      tempPreparationSteps =
        Recipe.createEmptyListEntryPreparationSteps(tempPreparationSteps);
      tempMaterials = Recipe.createEmptyListEntryMaterials(tempMaterials);

      return {
        ...state,
        recipe: {
          ...state.recipe,
          ingredients: tempIngredients,
          preparationSteps: tempPreparationSteps,
          materials: tempMaterials,
        },
      };
    case ReducerActions.MANAGE_LOADING_SCREEN:
      return {
        ...state,
        isLoading: action.payload.isLoading,
      };
    case ReducerActions.SNACKBAR_SHOW:
      return {
        ...state,
        snackbar: {
          severity: action.payload.severity,
          message: action.payload.message,
          open: true,
        },
      };

    case ReducerActions.SNACKBAR_CLOSE:
      return {
        ...state,
        snackbar: {
          severity: "success",
          message: "",
          open: false,
        },
      };
    case ReducerActions.GENERIC_ERROR:
      // Allgemeiner Fehler
      return {
        ...state,
        isLoading: false,
        error: action.payload,
      };
    default: {
      // Exhaustiveness-Check: action ist hier 'never'
      const exhaustiveCheck: never = action;
      Sentry.captureMessage(
        `Unbekannter ActionType: ${(exhaustiveCheck as ReducerAction).type}`,
        "error",
      );
      throw new Error();
    }
  }
};

/* ===================================================================
// =============================== Page ==============================
// =================================================================== */

/* ===================================================================
// =============================== Base ==============================
// =================================================================== */
/**
 * Hauptseite für ein einzelnes Rezept — steuert Ansichts- und Bearbeitungsmodus.
 *
 * Lädt das Rezept anhand der URL-Parameter aus der Datenbank und wechselt
 * zwischen {@link RecipeView} (Ansicht) und {@link RecipeEdit} (Bearbeitung).
 *
 * @returns Die Rezeptseite mit Ansichts-/Bearbeitungsmodus und Snackbar.
 */
export const RecipePage = () => {
  const database = useDatabase();
  const authUser = useAuthUser();
  const location = useLocation();
  const navigate = useNavigate();
  const {customDialog} = useCustomDialog();

  let action: Action;
  let recipeUid = "";
  let scaledPortions = 0;

  const [editMode, setEditMode] = React.useState(false);
  const [state, dispatch] = React.useReducer(recipeReducer, inititialState);

  if (location.state) {
    action = location?.state?.action;
    if (
      Object.prototype.hasOwnProperty.call(location.state, "scaledPortions")
    ) {
      scaledPortions = parseInt(location.state!.scaledPortions!);
    } else {
      scaledPortions = 0;
    }
  } else {
    action = Action.VIEW;
  }
  /* ------------------------------------------
  // Daten aus der DB lesen
  // ------------------------------------------ */
  React.useEffect(() => {
    if (!recipeUid) {
      const urlParameter: string[] = location.pathname.split("/");
      if (urlParameter.length === 2) {
        // Beispiel: /recipe/
        action = Action.NEW;
      } else if (urlParameter.length === 3) {
        // Rezept anhand UID laden (öffentlich oder privat)
        // Beispiel: /recipe/HWEvHBnRM56GDapkWtsd
        recipeUid = urlParameter[2];
      }
    }
    // Wen das Ereignis NEW ist, wird ein neues Rezept angelegt.
    // Ansonsten wird aus der DB das geforderte gelesen
    // let scaledIngredients: Ingredient[] = [];
    if (action === Action.NEW) {
      dispatch({
        type: ReducerActions.RECIPE_FETCH_SUCCESS,
        payload: {recipe: new Recipe()},
      });
      setEditMode(true);
    } else {
      dispatch({
        type: ReducerActions.SET_PROPS,
        payload: {
          uid: location.state?.recipeShort?.uid,
          name: location.state?.recipeShort?.name,
          pictureSrc: location.state?.recipeShort?.pictureSrc,
          recipe: location.state?.recipe,
        },
      });
      if (!location.state?.recipe) {
        dispatch({type: ReducerActions.RECIPE_FETCH_INIT});
        // Rezept und alle Kind-Datensätze parallel laden
        Promise.all([
          database.recipes.getRecipe(recipeUid),
          database.recipeIngredients.getIngredientsForRecipe(recipeUid),
          database.recipePreparationSteps.getStepsForRecipe(recipeUid),
          database.recipeMaterials.getMaterialsForRecipe(recipeUid),
          // Eigene Bewertung laden (authUser.uid = Supabase-UUID)
          authUser
            ? database.recipeRatings.getRatingForUser(recipeUid, authUser.uid)
            : Promise.resolve(null),
        ])
          .then(
            async ([header, ingredients, steps, materials, myRatingDomain]) => {
              if (!header) {
                // z.B. veralteter oder falsch kopierter Link: Hinweis, kein Bug
                throw new FieldValidationError(
                  TEXT_RECIPE_NOT_FOUND_OR_NO_ACCESS,
                );
              }
              const recipe = Recipe.fromRepositoryData(
                header,
                ingredients,
                steps,
                materials,
              );
              recipe.rating.myRating = myRatingDomain?.rating ?? 0;
              // Ersteller-Anzeigenamen nachladen (fromRepositoryData setzt fromDisplayName="")
              if (header.createdBy) {
                const creatorNameMap =
                  await database.users.findDisplayNamesByIds([
                    header.createdBy,
                  ]);
                recipe.created.fromDisplayName =
                  creatorNameMap.get(header.createdBy) ?? "";
              }
              dispatch({
                type: ReducerActions.RECIPE_FETCH_SUCCESS,
                payload: {recipe},
              });
            },
          )
          .catch((error) => {
            // Netzaussetzer (z.B. postgrest-Wrapper eines fehlgeschlagenen
            // fetch()) und abgelaufene Sitzungen nur anzeigen, nicht melden
            if (
              !(error instanceof FieldValidationError) &&
              !isTransientNetworkError(error) &&
              !isMissingSessionError(error)
            ) {
              Sentry.captureException(toError(error), {
                extra: {context: "RecipePage: Rezept laden fehlgeschlagen"},
              });
            }
            dispatch({
              type: ReducerActions.GENERIC_ERROR,
              payload: error,
            });
          });
      }
      // }
    }
  }, [action]);
  if (!authUser) {
    return null;
  }

  /* ------------------------------------------
  // Edit-Modus umschiessen
  // ------------------------------------------ */
  const switchEditMode = async (
    {ignoreState}: SwitchEditMode = {ignoreState: false},
  ) => {
    // Wenn der ignoreState true ist, wird nicht geprüft
    // ob die UID leer ist. --> dies damit nach dem speichern
    // eines neuen Rezeptes dies angezeit wird.
    // Wenn bei der Rezeptanalage abgrebrochen wird, muss
    // zurück zur Rezeptübersicht
    if (editMode == true && !state.recipe.uid && !ignoreState) {
      navigate(ROUTE_RECIPES);
      return;
    }

    // sicherstellen, dass alle Positionen, mindestens 1x vokommen
    dispatch({type: ReducerActions.RECIPE_CHECK_POSITIONS});

    // falls das Rezept öffentlich ist, kurz warnen! (unbeabsichtigte Änderungen verhinern)
    if (state.recipe.type === RecipeType.public && !editMode) {
      const userInput = (await customDialog({
        dialogType: DialogType.Confirm,
        title: TEXT_PUBLIC_RECIPE,
        text: TEXT_ARE_YOU_SURE_YOU_WANT_TO_CHANGE,
        buttonTextConfirm: TEXT_PROCEED,
      })) as SingleTextInputResult;

      if (!userInput) {
        return;
      }
    }
    setEditMode(!editMode);
  };
  /* ------------------------------------------
  // Rezept wurde angepasst
  // ------------------------------------------ */
  const onUpdateState = ({recipe, snackbar}: OnUpdateRecipeProps) => {
    dispatch({
      type: ReducerActions.RECIPE_UPDATE,
      payload: {
        recipe: recipe,
        snackbar: snackbar,
      },
    });
  };
  const onError = (error: Error) => {
    if (!isTransientNetworkError(error) && !isMissingSessionError(error)) {
      Sentry.captureException(error, {
        extra: {context: "RecipePage: Fehler in Unterkomponente"},
      });
    }
    dispatch({type: ReducerActions.GENERIC_ERROR, payload: error});
  };

  /* ------------------------------------------
  // Snackback schliessen
  // ------------------------------------------ */
  const handleSnackbarClose = (
    _event: Event | SyntheticEvent<Element, Event>,
    reason: SnackbarCloseReason,
  ) => {
    if (reason === "clickaway") {
      return;
    }
    dispatch({type: ReducerActions.SNACKBAR_CLOSE});
  };
  return (
    <Suspense fallback={<FallbackLoading />}>
      {editMode ? (
        <RecipeEdit
          dbRecipe={state.recipe}
          mealPlan={[]}
          isLoading={state.isLoading}
          isEmbedded={false}
          switchEditMode={switchEditMode}
          onUpdateRecipe={onUpdateState}
          authUser={authUser}
        />
      ) : (
        <RecipeView
          recipe={state.recipe}
          scaledPortions={scaledPortions}
          mealPlan={[]}
          isLoading={state.isLoading}
          error={state.error}
          switchEditMode={switchEditMode}
          onUpdateRecipe={onUpdateState}
          onError={onError}
          authUser={authUser}
        />
      )}
      <CustomSnackbar
        message={state.snackbar.message}
        severity={state.snackbar.severity}
        snackbarOpen={state.snackbar.open}
        handleClose={handleSnackbarClose}
      />
    </Suspense>
  );
};

/* ===================================================================
// ============================= Divider =============================
// =================================================================== */
interface RecipeDividerProps {
  style?: React.CSSProperties;
}
export const RecipeDivider = ({style}: RecipeDividerProps) => {
  return (
    <Container maxWidth="lg" style={style}>
      <Divider />
    </Container>
  );
};
