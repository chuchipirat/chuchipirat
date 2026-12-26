/**
 * DataIntegrityPage — Admin-Seite für Datenintegritätsprüfungen.
 *
 * Zeigt eine Liste von Prüfungen, die einzeln oder alle zusammen
 * ausgeführt werden können. Ergebnisse werden als lesbare Liste angezeigt
 * mit optionalen Detail-Dialogen und Cleanup-Aktionen.
 */
import React, {useCallback, useReducer, useState} from "react";
import {useNavigate} from "react-router";
import * as Sentry from "@sentry/react";

import Container from "@mui/material/Container";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import Alert from "@mui/material/Alert";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import IconButton from "@mui/material/IconButton";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import CircularProgress from "@mui/material/CircularProgress";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import Divider from "@mui/material/Divider";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PlaylistPlayIcon from "@mui/icons-material/PlaylistPlay";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import InfoIcon from "@mui/icons-material/Info";
import DeleteIcon from "@mui/icons-material/Delete";
import DeleteSweepIcon from "@mui/icons-material/DeleteSweep";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

import {
  DATA_INTEGRITY as TEXT_DATA_INTEGRITY,
  DATA_INTEGRITY_DESCRIPTION as TEXT_DATA_INTEGRITY_DESCRIPTION,
  UID as TEXT_UID,
  CLOSE as TEXT_CLOSE,
  DISPLAYNAME as TEXT_DISPLAYNAME,
  EMAIL as TEXT_EMAIL,
  MEMBER_SINCE as TEXT_MEMBER_SINCE,
  ERROR_GENERIC as TEXT_ERROR_GENERIC,
  DATA_INTEGRITY_EVENTS_WITHOUT_COOKS as TEXT_EVENTS_WITHOUT_COOKS,
  DATA_INTEGRITY_EVENTS_WITHOUT_COOKS_DESCRIPTION as TEXT_EVENTS_WITHOUT_COOKS_DESCRIPTION,
  DATA_INTEGRITY_NOT_DELETED as TEXT_NOT_DELETED,
  DATA_INTEGRITY_RECIPE_INGREDIENTS_WITHOUT_PRODUCT as TEXT_RECIPE_INGREDIENTS_WITHOUT_PRODUCT,
  DATA_INTEGRITY_RECIPE_INGREDIENTS_WITHOUT_PRODUCT_DESCRIPTION as TEXT_RECIPE_INGREDIENTS_WITHOUT_PRODUCT_DESCRIPTION,
  DATA_INTEGRITY_RECIPE_MATERIALS_WITHOUT_MATERIAL as TEXT_RECIPE_MATERIALS_WITHOUT_MATERIAL,
  DATA_INTEGRITY_RECIPE_MATERIALS_WITHOUT_MATERIAL_DESCRIPTION as TEXT_RECIPE_MATERIALS_WITHOUT_MATERIAL_DESCRIPTION,
  DATA_INTEGRITY_OPEN_RECIPE as TEXT_OPEN_RECIPE,
} from "../../../constants/text";
import {RECIPE as ROUTE_RECIPE} from "../../../constants/routes";
import {Action} from "../../../constants/actions";

import {PageTitle} from "../../Shared/pageTitle";
import {FormListItem} from "../../Shared/formListItem";
import {SYSTEM_BREADCRUMB} from "../system";
import {useCustomStyles} from "../../../constants/styles";
import {supabase} from "../../Database/supabaseClient";
import {useDatabase} from "../../Database/DatabaseContext";
import {useAuthUser} from "../../Session/authUserContext";
import {
  RecipeRepository,
  RecipeDomain,
  RecipeShortDomain,
} from "../../Database/Repository/RecipeRepository";
import {
  UserRepository,
  UserDomain,
} from "../../Database/Repository/UserRepository";
import {DialogRecipeAdminDetail} from "../Overview/overviewRecipes";
import {RecipeDrawer} from "../../Recipe/RecipeDrawer";
import Recipe from "../../Recipe/recipe.class";
import {ImageRepository} from "../../../constants/imageRepository";
import {getImageUrl, ImageSize} from "../../Shared/imageUrl";
import {
  Anomaly,
  BulkDeleteMode,
  EVENT_CLEANUP_OPTIONS,
  SingleDeleteMode,
  buildCleanupParams,
  buildSingleDeleteMessage,
  describeBrokenRecipeAnomaly,
  getBulkDeletableAnomalies,
} from "./dataIntegrityUtils";

/* ===================================================================
// ======================== Prüfungs-Definition ======================
// =================================================================== */

/** Definition einer einzelnen Integritätsprüfung. */
type IntegrityCheck = {
  /** Eindeutiger Schlüssel. */
  key: string;
  /** Anzeigename (Deutsch). */
  label: string;
  /** Beschreibung was geprüft wird. */
  description: string;
  /** Name der Postgres-Funktion. */
  rpcName: string;
  /** Feld im Anomalie-Objekt, das als ID dient (z.B. "product_id"). */
  idField?: string;
  /** Feld im Anomalie-Objekt, das als Anzeigename dient (z.B. "product_name"). */
  nameField?: string;
  /** Name der Cleanup-RPC. Wenn gesetzt, werden Lösch-Aktionen aktiviert. */
  cleanupRpcName?: string;
  /** Wenn gesetzt, wird ein Info-Icon für Detail-Dialoge angezeigt. */
  detailType?: "recipe" | "user";
  /** Zusatzzeile pro Eintrag (z.B. Inhalt eines Anlasses). */
  describeAnomaly?: (anomaly: Anomaly) => string;
  /** Wenn gesetzt, erfasst «Alle löschen» nur einen Teil der Einträge. */
  bulkDelete?: BulkDeleteMode;
  /** Zusatzparameter und Hinweis beim Löschen eines einzelnen Eintrags. */
  singleDelete?: SingleDeleteMode;
  /** Wenn gesetzt, öffnet ein Icon den Eintrag in der App (`<route>/<id>`). */
  openInApp?: {route: string; tooltip: string};
};

/** Alle verfügbaren Prüfungen. */
const CHECKS: IntegrityCheck[] = [
  {
    key: "orphanedRecipes",
    label: "Verwaiste Rezepte",
    description: "Rezepte, deren Ersteller nicht mehr existiert",
    rpcName: "check_orphaned_recipes",
    idField: "recipe_id",
    nameField: "recipe_name",
  },
  {
    key: "orphanedEventCooks",
    label: "Verwaiste Event-Köche",
    description: "Koch-Einträge ohne zugehöriges Event",
    rpcName: "check_orphaned_event_cooks",
    idField: "cook_id",
    nameField: "event_id",
  },
  {
    key: "eventsWithoutDates",
    label: "Events ohne Zeitscheiben",
    description: "Anlässe ohne definierte Zeiträume",
    rpcName: "check_events_without_dates",
    idField: "event_id",
    nameField: "event_name",
    cleanupRpcName: "cleanup_events_without_dates",
    ...EVENT_CLEANUP_OPTIONS,
  },
  {
    key: "eventsWithoutCooks",
    label: TEXT_EVENTS_WITHOUT_COOKS,
    description: TEXT_EVENTS_WITHOUT_COOKS_DESCRIPTION,
    rpcName: "check_events_without_cooks",
    idField: "event_id",
    nameField: "event_name",
    cleanupRpcName: "cleanup_events_without_cooks",
    ...EVENT_CLEANUP_OPTIONS,
  },
  {
    key: "unusedProducts",
    label: "Unbenutzte Produkte",
    description:
      "Produkte ohne Rezept-, Einkaufslisten-, Menüplan- oder Umrechnungs-Referenz",
    rpcName: "check_unused_products",
    idField: "product_id",
    nameField: "product_name",
    cleanupRpcName: "cleanup_unused_products",
  },
  {
    key: "unusedMaterials",
    label: "Unbenutzte Materialien",
    description:
      "Materialien ohne Rezept-, Materiallisten- oder Menüplan-Referenz",
    rpcName: "check_unused_materials",
    idField: "material_id",
    nameField: "material_name",
    cleanupRpcName: "cleanup_unused_materials",
  },
  {
    key: "recipesWithoutEvents",
    label: "Rezepte ohne Event",
    description:
      "Öffentliche Rezepte, die in keinem Event-Menü verwendet werden",
    rpcName: "check_recipes_without_events",
    idField: "recipe_id",
    nameField: "recipe_name",
    cleanupRpcName: "cleanup_recipes_without_events",
    detailType: "recipe",
  },
  {
    key: "recipeIngredientsWithoutProduct",
    label: TEXT_RECIPE_INGREDIENTS_WITHOUT_PRODUCT,
    description: TEXT_RECIPE_INGREDIENTS_WITHOUT_PRODUCT_DESCRIPTION,
    rpcName: "check_recipe_ingredients_without_product",
    idField: "recipe_id",
    nameField: "recipe_name",
    describeAnomaly: (anomaly) =>
      describeBrokenRecipeAnomaly(anomaly, "ingredient"),
    // Bewusst kein detailType "recipe": Der Detail-Dialog ist nur lesend und
    // sein Löschen-Knopf gehört zur Prüfung «Rezepte ohne Event».
    openInApp: {route: ROUTE_RECIPE, tooltip: TEXT_OPEN_RECIPE},
  },
  {
    key: "recipeMaterialsWithoutMaterial",
    label: TEXT_RECIPE_MATERIALS_WITHOUT_MATERIAL,
    description: TEXT_RECIPE_MATERIALS_WITHOUT_MATERIAL_DESCRIPTION,
    rpcName: "check_recipe_materials_without_material",
    idField: "recipe_id",
    nameField: "recipe_name",
    describeAnomaly: (anomaly) =>
      describeBrokenRecipeAnomaly(anomaly, "material"),
    openInApp: {route: ROUTE_RECIPE, tooltip: TEXT_OPEN_RECIPE},
  },
  {
    key: "usersWithoutEvents",
    label: "Benutzer ohne Event",
    description: "Benutzer, die in keinem Event als Koch eingetragen sind",
    rpcName: "check_users_without_events",
    idField: "user_id",
    nameField: "display_name",
    detailType: "user",
  },
  {
    key: "duplicateEmails",
    label: "Doppelte E-Mail-Adressen",
    description: "Benutzer mit identischer E-Mail (case-insensitive)",
    rpcName: "check_duplicate_emails",
    idField: "email",
    nameField: "email",
  },
  {
    key: "authUsersSync",
    label: "Auth/Users Sync",
    description: "public.users ohne passenden auth.users-Eintrag",
    rpcName: "check_auth_users_sync",
    idField: "user_id",
    nameField: "display_name",
  },
];

/* ===================================================================
// ======================== Sammel-Löschen ============================
// =================================================================== */

type BulkDeleteControlsProps = {
  check: IntegrityCheck;
  anomalies: Anomaly[];
  isRunning: boolean;
  onConfirm: (check: IntegrityCheck, count: number) => void;
};

/**
 * «Alle löschen»-Button einer Prüfung. Hat die Prüfung eine Sammel-Regel
 * (z.B. nur leere Anlässe), zählt und löscht der Button nur die passenden
 * Einträge und weist auf die übersprungenen hin.
 *
 * @param check Prüfung mit Cleanup-RPC.
 * @param anomalies Alle gemeldeten Auffälligkeiten der Prüfung.
 * @param isRunning `true`, solange ein Cleanup läuft.
 * @param onConfirm Öffnet den Bestätigungsdialog mit der Anzahl löschbarer Einträge.
 */
const BulkDeleteControls = ({
  check,
  anomalies,
  isRunning,
  onConfirm,
}: BulkDeleteControlsProps) => {
  const deletableCount = getBulkDeletableAnomalies(
    anomalies,
    check.bulkDelete,
  ).length;
  const skippedCount = anomalies.length - deletableCount;

  return (
    <>
      <Divider sx={{my: 1}} />
      <Button
        variant="outlined"
        color="error"
        size="small"
        startIcon={
          isRunning ? <CircularProgress size={16} /> : <DeleteSweepIcon />
        }
        disabled={isRunning || deletableCount === 0}
        onClick={() => onConfirm(check, deletableCount)}
      >
        {check.bulkDelete
          ? check.bulkDelete.buttonLabel(deletableCount)
          : `Alle ${deletableCount} löschen`}
      </Button>
      {check.bulkDelete && skippedCount > 0 && (
        <Typography
          variant="caption"
          sx={{
            color: "text.secondary",
            display: "block",
          }}
        >
          {check.bulkDelete.skippedHint(skippedCount)}
        </Typography>
      )}
    </>
  );
};

/* ===================================================================
// ======================== State / Reducer ===========================
// =================================================================== */

/** Ergebnis einer einzelnen Prüfung. */
type CheckResult = {
  status: "idle" | "running" | "done" | "error";
  anomalies: Record<string, unknown>[];
  error?: string;
  /** Cleanup-Status pro Prüfung. */
  cleanupStatus?: "idle" | "running" | "done" | "error";
  cleanupError?: string;
};

type State = {
  results: Record<string, CheckResult>;
  isRunningAll: boolean;
};

enum ReducerActions {
  CHECK_START = "CHECK_START",
  CHECK_SUCCESS = "CHECK_SUCCESS",
  CHECK_ERROR = "CHECK_ERROR",
  RUN_ALL_START = "RUN_ALL_START",
  RUN_ALL_DONE = "RUN_ALL_DONE",
  CLEANUP_START = "CLEANUP_START",
  CLEANUP_SUCCESS = "CLEANUP_SUCCESS",
  CLEANUP_ERROR = "CLEANUP_ERROR",
  REMOVE_ANOMALY = "REMOVE_ANOMALY",
}

/** Diskriminierte Union für typsichere Reducer-Aktionen. */
type DispatchAction =
  | {type: ReducerActions.CHECK_START; payload: string}
  | {
      type: ReducerActions.CHECK_SUCCESS;
      payload: {key: string; anomalies: Record<string, unknown>[]};
    }
  | {type: ReducerActions.CHECK_ERROR; payload: {key: string; error: string}}
  | {type: ReducerActions.RUN_ALL_START}
  | {type: ReducerActions.RUN_ALL_DONE}
  | {type: ReducerActions.CLEANUP_START; payload: string}
  | {type: ReducerActions.CLEANUP_SUCCESS; payload: string}
  | {type: ReducerActions.CLEANUP_ERROR; payload: {key: string; error: string}}
  | {
      type: ReducerActions.REMOVE_ANOMALY;
      payload: {key: string; idField: string; idValue: string};
    };

const initialResults: Record<string, CheckResult> = {};
CHECKS.forEach((check) => {
  initialResults[check.key] = {status: "idle", anomalies: []};
});

const initialState: State = {
  results: initialResults,
  isRunningAll: false,
};

/**
 * Reducer für die Datenintegritätsseite.
 *
 * @param state Aktueller State.
 * @param action Typsichere Reducer-Aktion.
 * @returns Neuer State.
 */
const integrityReducer = (state: State, action: DispatchAction): State => {
  switch (action.type) {
    case ReducerActions.CHECK_START:
      return {
        ...state,
        results: {
          ...state.results,
          [action.payload]: {status: "running", anomalies: []},
        },
      };
    case ReducerActions.CHECK_SUCCESS:
      return {
        ...state,
        results: {
          ...state.results,
          [action.payload.key]: {
            status: "done",
            anomalies: action.payload.anomalies,
          },
        },
      };
    case ReducerActions.CHECK_ERROR:
      return {
        ...state,
        results: {
          ...state.results,
          [action.payload.key]: {
            status: "error",
            anomalies: [],
            error: action.payload.error,
          },
        },
      };
    case ReducerActions.RUN_ALL_START:
      return {...state, isRunningAll: true};
    case ReducerActions.RUN_ALL_DONE:
      return {...state, isRunningAll: false};
    case ReducerActions.CLEANUP_START:
      return {
        ...state,
        results: {
          ...state.results,
          [action.payload]: {
            ...state.results[action.payload],
            cleanupStatus: "running",
            // Ein früherer Fehler gilt für den neuen Versuch nicht mehr
            cleanupError: undefined,
          },
        },
      };
    case ReducerActions.CLEANUP_SUCCESS:
      return {
        ...state,
        results: {
          ...state.results,
          [action.payload]: {
            ...state.results[action.payload],
            cleanupStatus: "done",
          },
        },
      };
    case ReducerActions.CLEANUP_ERROR:
      return {
        ...state,
        results: {
          ...state.results,
          [action.payload.key]: {
            ...state.results[action.payload.key],
            cleanupStatus: "error",
            cleanupError: action.payload.error,
          },
        },
      };
    case ReducerActions.REMOVE_ANOMALY: {
      const {key, idField, idValue} = action.payload;
      const current = state.results[key];
      return {
        ...state,
        results: {
          ...state.results,
          [key]: {
            ...current,
            anomalies: current.anomalies.filter(
              (anomaly) => String(anomaly[idField]) !== idValue,
            ),
            cleanupError: undefined,
          },
        },
      };
    }
    default:
      throw new Error("Unbekannter ActionType");
  }
};

/* ===================================================================
// ======================== Detail-Dialoge ===========================
// =================================================================== */

/** State für den Rezept-Detail-Dialog. */
type RecipeDetailState = {
  open: boolean;
  loading: boolean;
  domain: RecipeShortDomain | null;
  error?: string;
};

/** State für den Benutzer-Detail-Dialog. */
type UserDetailState = {
  open: boolean;
  loading: boolean;
  user: UserDomain | null;
  error?: string;
};

/**
 * Konvertiert ein RecipeDomain in ein RecipeShortDomain für den Detail-Dialog.
 *
 * @param recipe - Vollständiges Rezept-Domain-Objekt
 * @returns Kurz-Domain für DialogRecipeAdminDetail
 */
const toShortDomain = (recipe: RecipeDomain): RecipeShortDomain => ({
  uid: recipe.uid,
  name: recipe.name,
  source: recipe.source,
  pictureSrc: recipe.pictureSrc,
  tags: recipe.tags,
  menuTypes: recipe.menuTypes,
  dietProperties: recipe.dietProperties,
  outdoorKitchenSuitable: recipe.outdoorKitchenSuitable,
  avgRating: recipe.avgRating,
  noRatings: recipe.noRatings,
  noComments: recipe.noComments ?? 0,
  recipeType: recipe.recipeType,
  variantName: recipe.variantProperties?.variantName ?? null,
  createdAt: recipe.createdAt,
  createdBy: recipe.createdBy,
});

/**
 * Detail-Dialog für einen Benutzer.
 * Verwendet das gleiche Layout wie DialogUser in overviewUsers:
 * Bild-Header mit Namenüberlagerung, FormListItem-Liste für Profildaten.
 *
 * @param state Aktueller Dialog-State.
 * @param onClose Callback zum Schliessen.
 */
const UserDetailDialog = ({
  state,
  onClose,
}: {
  state: UserDetailState;
  onClose: () => void;
}) => {
  const classes = useCustomStyles();
  const user = state.user;

  const imageSrc = user?.pictureSrc
    ? getImageUrl(user.pictureSrc, ImageSize.PROFILE_CARD)
    : ImageRepository.getEnvironmentRelatedPicture().CARD_PLACEHOLDER_MEDIA;

  return (
    <Dialog open={state.open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle
        sx={classes.dialogHeaderWithPicture}
        style={{
          backgroundImage: `url(${imageSrc})`,
          backgroundPosition: "center",
          backgroundSize: "cover",
          backgroundRepeat: "no-repeat",
        }}
      >
        <Typography
          variant="h4"
          component="h1"
          sx={classes.dialogHeaderWithPictureTitle}
          style={{paddingLeft: "2ex"}}
        >
          {user?.displayName ?? "Benutzer-Details"}
        </Typography>
      </DialogTitle>

      <DialogContent dividers sx={{p: 0}}>
        {state.loading && (
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              py: 4,
            }}
          >
            <CircularProgress />
          </Box>
        )}
        {state.error && (
          <Alert severity="error" sx={{m: 2}}>
            {state.error}
          </Alert>
        )}
        {user && !state.loading && (
          <List>
            <FormListItem
              id="displayName"
              value={user.displayName}
              label={TEXT_DISPLAYNAME}
            />
            <FormListItem id="email" value={user.email} label={TEXT_EMAIL} />
            <FormListItem
              id="roles"
              value={user.roles.join(", ") || "–"}
              label="Rollen"
            />
            <FormListItem
              id="memberSince"
              value={user.createdAt ?? "–"}
              label={TEXT_MEMBER_SINCE}
            />
            <FormListItem
              id="uid"
              value={user.uid}
              label={TEXT_UID}
              displayAsCode
              withDivider={false}
            />
          </List>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} color="inherit">
          {TEXT_CLOSE}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

/* ===================================================================
// ======================== Bestätigungs-Dialog ======================
// =================================================================== */

/** State für den Bestätigungs-Dialog. */
type ConfirmDialogState = {
  open: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
};

const CONFIRM_DIALOG_INITIAL: ConfirmDialogState = {
  open: false,
  title: "",
  message: "",
  onConfirm: () => {},
};

/* ===================================================================
// =============================== Page ==============================
// =================================================================== */

/**
 * Admin-Seite für Datenintegritätsprüfungen.
 * Zeigt alle verfügbaren Prüfungen und deren Ergebnisse mit
 * Cleanup-Aktionen und Detail-Dialogen.
 */
const DataIntegrityPage = () => {
  const classes = useCustomStyles();
  const database = useDatabase();
  const authUser = useAuthUser();
  const navigate = useNavigate();
  const [state, dispatch] = useReducer(integrityReducer, initialState);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>(
    CONFIRM_DIALOG_INITIAL,
  );

  // Detail-Dialog States
  const [recipeDetail, setRecipeDetail] = useState<RecipeDetailState>({
    open: false,
    loading: false,
    domain: null,
  });

  // RecipeDrawer State
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [drawerRecipe, setDrawerRecipe] = useState<Recipe>(new Recipe());
  const [userDetail, setUserDetail] = useState<UserDetailState>({
    open: false,
    loading: false,
    user: null,
  });

  /** Einzelne Prüfung ausführen. */
  const runCheck = useCallback(async (check: IntegrityCheck) => {
    dispatch({type: ReducerActions.CHECK_START, payload: check.key});
    try {
      const {data, error} = await supabase.rpc(check.rpcName);
      if (error) throw new Error(error.message);
      dispatch({
        type: ReducerActions.CHECK_SUCCESS,
        payload: {
          key: check.key,
          anomalies: (data as Record<string, unknown>[]) ?? [],
        },
      });
    } catch (error) {
      Sentry.captureException(error);
      dispatch({
        type: ReducerActions.CHECK_ERROR,
        payload: {
          key: check.key,
          error: TEXT_ERROR_GENERIC,
        },
      });
    }
  }, []);

  /** Alle Prüfungen nacheinander ausführen. */
  const runAllChecks = useCallback(async () => {
    dispatch({type: ReducerActions.RUN_ALL_START});
    for (const check of CHECKS) {
      await runCheck(check);
    }
    dispatch({type: ReducerActions.RUN_ALL_DONE});
  }, [runCheck]);

  /**
   * Einzelnes Element über Cleanup-RPC löschen.
   * Entfernt das Element aus der Anomalie-Liste nach Erfolg.
   */
  const deleteSingleItem = useCallback(
    async (check: IntegrityCheck, itemId: string) => {
      if (!check.cleanupRpcName || !check.idField) return;
      try {
        const {data, error} = await supabase.rpc(
          check.cleanupRpcName,
          buildCleanupParams(
            check.idField,
            [itemId],
            check.singleDelete?.params,
          ),
        );
        if (error) throw new Error(error.message);
        // Die RPC prüft das Kriterium erneut und meldet die Anzahl gelöschter
        // Einträge. 0 = der Eintrag hat sich inzwischen verändert (z.B. hat
        // der Anlass eine Zeitscheibe bekommen): nicht als gelöscht anzeigen.
        if (data === 0) {
          // Erst neu prüfen (das setzt den Prüfungsstatus zurück), dann melden
          await runCheck(check);
          dispatch({
            type: ReducerActions.CLEANUP_ERROR,
            payload: {key: check.key, error: TEXT_NOT_DELETED},
          });
          return;
        }
        dispatch({
          type: ReducerActions.REMOVE_ANOMALY,
          payload: {key: check.key, idField: check.idField, idValue: itemId},
        });
      } catch (error) {
        Sentry.captureException(error);
        // Fehlermeldung im Cleanup-Status anzeigen
        dispatch({
          type: ReducerActions.CLEANUP_ERROR,
          payload: {
            key: check.key,
            error: TEXT_ERROR_GENERIC,
          },
        });
      }
    },
    [runCheck],
  );

  /**
   * Alle Anomalien einer Prüfung über Cleanup-RPC löschen.
   * Führt danach die Prüfung erneut aus, um die Ergebnisse zu aktualisieren.
   */
  const cleanupAll = useCallback(
    async (check: IntegrityCheck) => {
      if (!check.cleanupRpcName || !check.idField) return;
      // Bei Prüfungen mit Sammel-Regel (z.B. nur leere Anlässe) nur diese senden
      const anomalies = getBulkDeletableAnomalies(
        state.results[check.key]?.anomalies ?? [],
        check.bulkDelete,
      );
      if (anomalies.length === 0) return;

      dispatch({type: ReducerActions.CLEANUP_START, payload: check.key});
      try {
        const ids = anomalies.map((anomaly) => String(anomaly[check.idField!]));
        const {error} = await supabase.rpc(
          check.cleanupRpcName,
          buildCleanupParams(check.idField, ids),
        );
        if (error) throw new Error(error.message);
        dispatch({type: ReducerActions.CLEANUP_SUCCESS, payload: check.key});
        // Prüfung erneut ausführen, um aktualisierte Ergebnisse zu holen
        await runCheck(check);
      } catch (error) {
        Sentry.captureException(error);
        dispatch({
          type: ReducerActions.CLEANUP_ERROR,
          payload: {
            key: check.key,
            error: TEXT_ERROR_GENERIC,
          },
        });
      }
    },
    [state.results, runCheck],
  );

  /** Rezept-Detail-Dialog öffnen und Daten laden. */
  const openRecipeDetail = useCallback(async (recipeId: string) => {
    setRecipeDetail({open: true, loading: true, domain: null});
    try {
      const repo = new RecipeRepository();
      const recipe = await repo.getRecipe(recipeId, true);
      if (!recipe) throw new Error(`Rezept ${recipeId} nicht gefunden.`);
      setRecipeDetail({
        open: true,
        loading: false,
        domain: toShortDomain(recipe),
      });
    } catch (error) {
      Sentry.captureException(error);
      setRecipeDetail({
        open: true,
        loading: false,
        domain: null,
        error: TEXT_ERROR_GENERIC,
      });
    }
  }, []);

  /** Benutzer-Detail-Dialog öffnen und Daten laden. */
  const openUserDetail = useCallback(async (userId: string) => {
    setUserDetail({open: true, loading: true, user: null});
    try {
      const repo = new UserRepository();
      const user = await repo.findById(userId, true);
      if (!user) throw new Error(`Benutzer ${userId} nicht gefunden.`);
      setUserDetail({open: true, loading: false, user});
    } catch (error) {
      Sentry.captureException(error);
      setUserDetail({
        open: true,
        loading: false,
        user: null,
        error: TEXT_ERROR_GENERIC,
      });
    }
  }, []);

  /** Bestätigungs-Dialog für Einzellöschung öffnen. */
  const confirmDeleteSingle = useCallback(
    (
      check: IntegrityCheck,
      itemId: string,
      itemName: string,
      description?: string,
    ) => {
      setConfirmDialog({
        open: true,
        title: "Eintrag löschen",
        message: buildSingleDeleteMessage(
          itemName,
          itemId,
          description,
          check.singleDelete?.warning,
        ),
        onConfirm: () => {
          setConfirmDialog(CONFIRM_DIALOG_INITIAL);
          deleteSingleItem(check, itemId);
        },
      });
    },
    [deleteSingleItem],
  );

  /** Bestätigungs-Dialog für «Alle löschen» öffnen. */
  const confirmCleanupAll = useCallback(
    (check: IntegrityCheck, count: number) => {
      setConfirmDialog({
        open: true,
        title: "Alle löschen",
        message:
          check.bulkDelete?.confirmMessage(count) ??
          `Sollen wirklich alle ${count} Einträge gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden.`,
        onConfirm: () => {
          setConfirmDialog(CONFIRM_DIALOG_INITIAL);
          cleanupAll(check);
        },
      });
    },
    [cleanupAll],
  );

  /** Rezept aus dem Detail-Dialog heraus löschen. */
  const deleteRecipeFromDialog = useCallback(
    (recipeId: string) => {
      setRecipeDetail((prev) => ({...prev, open: false}));
      // Prüfung finden, die recipesWithoutEvents entspricht
      const check = CHECKS.find(
        (checkItem) => checkItem.key === "recipesWithoutEvents",
      );
      if (check) {
        deleteSingleItem(check, recipeId);
      }
    },
    [deleteSingleItem],
  );

  /**
   * Lädt das vollständige Rezept und öffnet es im RecipeDrawer.
   * Gleiche Logik wie in overviewRecipes — fromRepositoryData benötigt
   * Zutaten, Schritte und Materialien separat.
   *
   * @param domain - Kurz-Rezeptdaten des ausgewählten Rezepts
   */
  const onOpenInDrawer = useCallback(
    async (domain: RecipeShortDomain) => {
      setRecipeDetail((prev) => ({...prev, open: false}));
      try {
        const [header, ingredients, steps, materials] = await Promise.all([
          database.recipes.getRecipe(domain.uid),
          database.recipeIngredients.getIngredientsForRecipe(domain.uid),
          database.recipePreparationSteps.getStepsForRecipe(domain.uid),
          database.recipeMaterials.getMaterialsForRecipe(domain.uid),
        ]);

        if (!header) {
          throw new Error(`Rezept ${domain.uid} nicht gefunden.`);
        }

        const recipe = Recipe.fromRepositoryData(
          header,
          ingredients,
          steps,
          materials,
        );
        setDrawerRecipe(recipe);
        setDrawerOpen(true);
      } catch (error) {
        Sentry.captureException(error);
      }
    },
    [database],
  );

  return (
    <>
      <PageTitle
        title={TEXT_DATA_INTEGRITY}
        subTitle={TEXT_DATA_INTEGRITY_DESCRIPTION}
        breadcrumbs={[SYSTEM_BREADCRUMB]}
      />
      <Container sx={classes.container} component="main" maxWidth="md">
        <Stack spacing={2}>
          <Button
            variant="contained"
            startIcon={<PlaylistPlayIcon />}
            onClick={runAllChecks}
            disabled={state.isRunningAll}
          >
            Alle Prüfungen ausführen
          </Button>

          {state.isRunningAll && <LinearProgress />}

          {CHECKS.map((check) => {
            const result = state.results[check.key];
            return (
              <Card sx={classes.card} key={check.key}>
                <CardHeader
                  title={check.label}
                  subheader={check.description}
                  action={
                    <IconButton
                      aria-label={`${check.label} ausführen`}
                      onClick={() => runCheck(check)}
                      disabled={result.status === "running"}
                    >
                      <PlayArrowIcon />
                    </IconButton>
                  }
                />
                <CardContent>
                  {result.status === "running" && <LinearProgress />}
                  {result.status === "done" && (
                    <>
                      <Chip
                        icon={
                          result.anomalies.length === 0 ? (
                            <CheckCircleIcon />
                          ) : (
                            <WarningIcon />
                          )
                        }
                        label={
                          result.anomalies.length === 0
                            ? "Keine Anomalien"
                            : `${result.anomalies.length} Anomalie(n) gefunden`
                        }
                        color={
                          result.anomalies.length === 0 ? "success" : "warning"
                        }
                        size="small"
                        sx={{mb: 1}}
                      />
                      {result.anomalies.length > 0 && (
                        <>
                          <List dense>
                            {result.anomalies
                              .slice(0, 50)
                              .map((anomaly, index) => {
                                const itemId = check.idField
                                  ? String(anomaly[check.idField])
                                  : String(index);
                                const itemName = check.nameField
                                  ? String(anomaly[check.nameField])
                                  : JSON.stringify(anomaly, null, 0);
                                const itemDescription =
                                  check.describeAnomaly?.(anomaly);

                                return (
                                  <ListItem
                                    key={itemId}
                                    secondaryAction={
                                      <Stack direction="row" spacing={0.5}>
                                        {check.openInApp && (
                                          <Tooltip
                                            title={check.openInApp.tooltip}
                                          >
                                            <IconButton
                                              edge="end"
                                              size="small"
                                              onClick={() =>
                                                navigate(
                                                  `${check.openInApp!.route}/${itemId}`,
                                                  {
                                                    state: {
                                                      action: Action.VIEW,
                                                    },
                                                  },
                                                )
                                              }
                                            >
                                              <OpenInNewIcon fontSize="small" />
                                            </IconButton>
                                          </Tooltip>
                                        )}
                                        {check.detailType && (
                                          <Tooltip title="Details anzeigen">
                                            <IconButton
                                              edge="end"
                                              size="small"
                                              onClick={() => {
                                                if (
                                                  check.detailType === "recipe"
                                                ) {
                                                  openRecipeDetail(itemId);
                                                } else if (
                                                  check.detailType === "user"
                                                ) {
                                                  openUserDetail(itemId);
                                                }
                                              }}
                                            >
                                              <InfoIcon fontSize="small" />
                                            </IconButton>
                                          </Tooltip>
                                        )}
                                        {check.cleanupRpcName && (
                                          <Tooltip title="Löschen">
                                            <IconButton
                                              edge="end"
                                              size="small"
                                              onClick={() =>
                                                confirmDeleteSingle(
                                                  check,
                                                  itemId,
                                                  itemName,
                                                  itemDescription,
                                                )
                                              }
                                            >
                                              <DeleteIcon fontSize="small" />
                                            </IconButton>
                                          </Tooltip>
                                        )}
                                      </Stack>
                                    }
                                  >
                                    <ListItemText
                                      primary={itemName}
                                      secondary={
                                        itemDescription ? (
                                          <>
                                            <Typography
                                              component="span"
                                              variant="caption"
                                              sx={{
                                                color: "text.secondary",
                                                display: "block",
                                              }}
                                            >
                                              {itemDescription}
                                            </Typography>
                                            {check.idField && itemId}
                                          </>
                                        ) : check.idField ? (
                                          itemId
                                        ) : undefined
                                      }
                                      slotProps={{
                                        primary: {sx: {fontSize: "0.875rem"}},
                                        secondary: {
                                          sx: {
                                            fontFamily: "monospace",
                                            fontSize: "0.75rem",
                                          },
                                        },
                                      }}
                                    />
                                  </ListItem>
                                );
                              })}
                            {result.anomalies.length > 50 && (
                              <Typography
                                variant="body2"
                                color="textSecondary"
                                sx={{pl: 2}}
                              >
                                ... und {result.anomalies.length - 50} weitere
                              </Typography>
                            )}
                          </List>
                          {check.cleanupRpcName && (
                            <BulkDeleteControls
                              check={check}
                              anomalies={result.anomalies}
                              isRunning={result.cleanupStatus === "running"}
                              onConfirm={confirmCleanupAll}
                            />
                          )}
                        </>
                      )}
                      {result.cleanupError && (
                        <Alert severity="error" sx={{mt: 1}}>
                          {result.cleanupError}
                        </Alert>
                      )}
                    </>
                  )}
                  {result.status === "error" && (
                    <Alert severity="error">{result.error}</Alert>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      </Container>

      {/* Rezept-Detail-Dialog (wiederverwendet aus overviewRecipes) */}
      <DialogRecipeAdminDetail
        open={
          recipeDetail.open &&
          !recipeDetail.loading &&
          recipeDetail.domain !== null
        }
        recipe={recipeDetail.domain}
        creatorName={undefined}
        onClose={() => setRecipeDetail((prev) => ({...prev, open: false}))}
        onOpenInDrawer={onOpenInDrawer}
        extraActions={
          recipeDetail.domain && (
            <Button
              color="error"
              onClick={() => deleteRecipeFromDialog(recipeDetail.domain!.uid)}
              startIcon={<DeleteIcon />}
            >
              Löschen
            </Button>
          )
        }
      />

      {/* Lade-Dialog während Rezeptdaten geladen werden */}
      <Dialog open={recipeDetail.open && recipeDetail.loading} maxWidth="xs">
        <DialogContent>
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              py: 4,
            }}
          >
            <CircularProgress />
          </Box>
        </DialogContent>
      </Dialog>

      {/* Fehler-Dialog wenn Rezept nicht geladen werden konnte */}
      {recipeDetail.open && recipeDetail.error && (
        <Dialog
          open
          onClose={() => setRecipeDetail((prev) => ({...prev, open: false}))}
          maxWidth="sm"
          fullWidth
        >
          <DialogContent>
            <Alert severity="error">{recipeDetail.error}</Alert>
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() =>
                setRecipeDetail((prev) => ({...prev, open: false}))
              }
              color="inherit"
            >
              {TEXT_CLOSE}
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* Rezept-Drawer */}
      {authUser && (
        <RecipeDrawer
          drawerSettings={{open: drawerOpen, isLoadingData: false}}
          recipe={drawerRecipe}
          mealPlan={[]}
          scaledPortions={0}
          editMode={false}
          disableFunctionality={true}
          authUser={authUser}
          onClose={() => setDrawerOpen(false)}
        />
      )}

      {/* Benutzer-Detail-Dialog */}
      <UserDetailDialog
        state={userDetail}
        onClose={() => setUserDetail((prev) => ({...prev, open: false}))}
      />

      {/* Bestätigungs-Dialog */}
      <Dialog
        open={confirmDialog.open}
        onClose={() => setConfirmDialog(CONFIRM_DIALOG_INITIAL)}
      >
        <DialogTitle>{confirmDialog.title}</DialogTitle>
        <DialogContent>
          <Typography>{confirmDialog.message}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDialog(CONFIRM_DIALOG_INITIAL)}>
            Abbrechen
          </Button>
          <Button color="error" onClick={confirmDialog.onConfirm}>
            Löschen
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default DataIntegrityPage;
