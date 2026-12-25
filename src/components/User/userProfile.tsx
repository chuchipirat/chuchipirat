import * as Sentry from "@sentry/react";
import React from "react";

import {useNavigate} from "react-router";

import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Backdrop from "@mui/material/Backdrop";
import CircularProgress from "@mui/material/CircularProgress";
import Card from "@mui/material/Card";
import CardMedia from "@mui/material/CardMedia";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Fab from "@mui/material/Fab";
import LinearProgress from "@mui/material/LinearProgress";
import List from "@mui/material/List";
import Box from "@mui/material/Box";
import {useTheme} from "@mui/material/styles";

import LocalActivityIcon from "@mui/icons-material/LocalActivity";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import DeleteIcon from "@mui/icons-material/Delete";
import FileDownloadIcon from "@mui/icons-material/FileDownload";

import {PASSWORD_CHANGE as ROUTE_PASSWORD_CHANGE} from "../../constants/routes";
import {
  USER_PROFILE_SUCCESSFULLY_UPDATED as TEXT_USER_PROFILE_SUCCESSFULLY_UPDATED,
  PICTURE_HAS_BEEN_DELETED as TEXT_PICTURE_HAS_BEEN_DELETED,
  ALERT_TITLE_WAIT_A_MINUTE as TEXT_ALERT_TITLE_WAIT_A_MINUTE,
  FOUND_TREASURES as TEXT_FOUND_TREASURES,
  HELLO_NAME as TEXT_HELLO_NAME,
  SHOW_US_WHO_YOU_ARE as TEXT_SHOW_US_WHO_YOU_ARE,
  EDIT as TEXT_EDIT,
  SAVE as TEXT_SAVE,
  CHANGE_MAIL_PASSWORD as TEXT_CHANGE_MAIL_PASSWORD,
  FIRSTNAME as TEXT_FIRSTNAME,
  LASTNAME as TEXT_LASTNAME,
  MOTTO as TEXT_MOTTO,
  EMAIL as TEXT_EMAIL,
  NO_LOGINS as TEXT_NO_LOGINS,
  NEWSLETTER_RECEIVE as TEXT_NEWSLETTER_RECEIVE,
  INTRODUCE_YOURSELF as TEXT_INTRODUCE_YOURSELF,
  DISPLAYNAME as TEXT_DISPLAYNAME,
  ON_BOARD_SINCE as TEXT_ON_BOARD_SINCE,
  CONFIRM_DELETE_PICTURE as TEXT_CONFIRM_DELETE_PICTURE,
  DELETE_PICTURE as TEXT_DELETE_PICTURE,
  DELETE as TEXT_DELETE,
  IMAGE_FORMAT_NOT_SUPPORTED as TEXT_IMAGE_FORMAT_NOT_SUPPORTED,
  IMAGE_TOO_LARGE as TEXT_IMAGE_TOO_LARGE,
} from "../../constants/text";
import {ImageRepository} from "../../constants/imageRepository";

import {useCustomStyles} from "../../constants/styles";
import {User, UserFullProfile} from "./user.class";
import {getImageUrl, ImageSize} from "../Shared/imageUrl";

import {PageTitle} from "../Shared/pageTitle";
import {ButtonRow} from "../Shared/buttonRow";
import {AchievedRewardsList} from "./publicProfile";
import {CustomSnackbar, SnackbarState} from "../Shared/customSnackbar";

import {AlertMessage} from "../Shared/AlertMessage";

import {UserPublicProfile} from "./user.public.profile.class";
import AuthUser from "../Session/authUser.class";
import {FormListItem} from "../Shared/formListItem";
import {DialogType, useCustomDialog} from "../Shared/customDialogContext";
import {useAuthUser} from "../Session/authUserContext";
import {useDatabase} from "../Database/DatabaseContext";
import {FeedType} from "../Shared/feed.class";
import {postActivityFeed} from "../Shared/feedActivity";
import {LocalStorageKey} from "../../constants/localStorage";
import {
  DonationDomain,
  COUNTABLE_DONATION_STATUSES,
} from "../Donate/donation.types";
import {DonationReceiptPdf} from "../Donate/DonationReceiptPdf";
import {generateAndDownloadPdf} from "../Shared/pdfUtils";
import {
  isMissingSessionError,
  isTransientNetworkError,
  toError,
} from "../../utils/errorUtils";
import {UserPaymentDetailsCard} from "./userPaymentDetailsCard";

import IconButton from "@mui/material/IconButton";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tooltip from "@mui/material/Tooltip";
/* ===================================================================
// ======================== globale Funktionen =======================
// =================================================================== */
enum ReducerActions {
  USER_PROFILE_FETCH_INIT,
  USER_PROFILE_FETCH_SUCCESS,
  USER_PROFILE_VALUE_CHANGE,
  USER_PROFILE_ON_SAVE,
  USER_PICTURE_UPLOAD_START,
  USER_PICTURE_UPLOAD_SUCCESS,
  USER_PICTURE_DELETED,
  SET_IS_LOADING,
  SNACKBAR_SHOW,
  SNACKBAR_CLOSE,
  GENERIC_ERROR,
}

type State = {
  userProfile: UserFullProfile;
  localPicture: File | null;
  /** Lokale Object URL für sofortige Anzeige während des Uploads */
  previewPictureUrl: string;
  isLoading: boolean;
  isLoadingPicture: boolean;
  error: Error | null;
  snackbar: SnackbarState;
};

/**
 * Diskriminierte Union für alle Reducer-Aktionen.
 * Jede Aktion hat einen eigenen Payload-Typ (oder keinen).
 */
type DispatchAction =
  | {type: ReducerActions.USER_PROFILE_FETCH_INIT; payload: AuthUser}
  | {type: ReducerActions.USER_PROFILE_FETCH_SUCCESS; payload: UserFullProfile}
  | {
      type: ReducerActions.USER_PROFILE_VALUE_CHANGE;
      payload: {field: string; value: string | boolean};
    }
  | {type: ReducerActions.USER_PROFILE_ON_SAVE}
  | {type: ReducerActions.USER_PICTURE_UPLOAD_START; payload: string}
  | {type: ReducerActions.USER_PICTURE_UPLOAD_SUCCESS; payload: string}
  | {type: ReducerActions.USER_PICTURE_DELETED}
  | {type: ReducerActions.SET_IS_LOADING; payload: boolean}
  | {
      type: ReducerActions.SNACKBAR_SHOW;
      payload: {severity: SnackbarState["severity"]; message: string};
    }
  | {type: ReducerActions.SNACKBAR_CLOSE}
  | {type: ReducerActions.GENERIC_ERROR; payload: Error};

const initialState: State = {
  userProfile: {...new User(), ...new UserPublicProfile()},
  localPicture: null,
  previewPictureUrl: "",
  isLoading: false,
  isLoadingPicture: false,
  error: null,
  snackbar: {open: false, severity: "info", message: ""},
};

const userProfileReducer = (state: State, action: DispatchAction): State => {
  switch (action.type) {
    case ReducerActions.USER_PROFILE_FETCH_INIT: {
      // Ladeanzeige mit Daten aus AuthUser vorbelegen
      const authUser = action.payload;
      return {
        ...state,
        userProfile: {
          ...state.userProfile,
          displayName: authUser.publicProfile.displayName,
          firstName: authUser.firstName,
          lastName: authUser.lastName,
          email: authUser.email,
          motto: authUser.publicProfile.motto,
          pictureSrc: authUser.publicProfile.pictureSrc,
        },
        isLoading: true,
      };
    }
    case ReducerActions.USER_PROFILE_FETCH_SUCCESS:
      // Profil setzen
      return {
        ...state,
        userProfile: action.payload,
        isLoading: false,
      };
    case ReducerActions.USER_PROFILE_VALUE_CHANGE:
      // Feldwert geändert
      return {
        ...state,
        userProfile: {
          ...state.userProfile,
          [action.payload.field]: action.payload.value,
        },
      };
    case ReducerActions.USER_PROFILE_ON_SAVE:
      // Daten gespeichern
      return {
        ...state,
        isLoading: false,
        snackbar: {
          severity: "success",
          message: TEXT_USER_PROFILE_SUCCESSFULLY_UPDATED,
          open: true,
        },
      };
    case ReducerActions.USER_PICTURE_UPLOAD_START:
      // Upload gestartet – Preview-URL setzen und Ladebalken anzeigen
      return {
        ...state,
        previewPictureUrl: action.payload,
        isLoadingPicture: true,
      };
    case ReducerActions.USER_PICTURE_UPLOAD_SUCCESS:
      // Upload abgeschlossen – Storage-URL in Profil übernehmen, Preview leeren
      return {
        ...state,
        userProfile: {
          ...state.userProfile,
          pictureSrc: action.payload,
        },
        localPicture: null,
        previewPictureUrl: "",
        isLoadingPicture: false,
      };
    case ReducerActions.USER_PICTURE_DELETED:
      return {
        ...state,
        localPicture: null,
        userProfile: {
          ...state.userProfile,
          pictureSrc: "",
        },
        snackbar: {
          severity: "info",
          message: TEXT_PICTURE_HAS_BEEN_DELETED,
          open: true,
        },
      };
    case ReducerActions.SET_IS_LOADING:
      return {
        ...state,
        isLoading: action.payload,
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
      // Snackbar schliessen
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
        isLoadingPicture: false,
        error: action.payload,
      };
    default:
      throw new Error(
        `Unbekannter ActionType: ${(action as {type: unknown}).type}`,
      );
  }
};

/* ===================================================================
// =============================== Page ==============================
// =================================================================== */

/* ===================================================================
// =============================== Base ==============================
// =================================================================== */
/**
 * Benutzerprofilseite — zeigt und bearbeitet das eigene Profil.
 *
 * Umfasst Profilbild-Upload/-Löschung, persönliche Daten, öffentliches
 * Profil (Anzeigename, Motto) und Statistiken. Unterstützt einen
 * Bearbeitungsmodus, der inline-Änderungen erlaubt.
 */
const UserProfilePage = () => {
  const database = useDatabase();
  const authUser = useAuthUser();
  const classes = useCustomStyles();
  const navigate = useNavigate();
  const {customDialog} = useCustomDialog();

  const [state, dispatch] = React.useReducer(userProfileReducer, initialState);

  const [editMode, setEditMode] = React.useState(false);
  const [donations, setDonations] = React.useState<DonationDomain[]>([]);
  /* ------------------------------------------
  // Daten aus DB lesen
  // ------------------------------------------ */
  React.useEffect(() => {
    if (!authUser) {
      return;
    }
    dispatch({type: ReducerActions.USER_PROFILE_FETCH_INIT, payload: authUser});
    User.getFullProfile({
      database: database,
      uid: authUser.uid,
    })
      .then((result) => {
        dispatch({
          type: ReducerActions.USER_PROFILE_FETCH_SUCCESS,
          payload: result,
        });
      })
      .catch((error) => {
        // Vorübergehende Netzfehler und abgelaufene Sitzungen sind erwartbar
        // (z.B. Tab im Hintergrund, Laptop im Standby) — dem Nutzer trotzdem
        // anzeigen, aber nicht an Sentry melden.
        if (!isTransientNetworkError(error) && !isMissingSessionError(error)) {
          Sentry.captureException(toError(error));
        }
        dispatch({
          type: ReducerActions.GENERIC_ERROR,
          payload: toError(error),
        });
      });
  }, [authUser?.uid]);
  /* ------------------------------------------
  // Spenden laden
  // ------------------------------------------ */
  React.useEffect(() => {
    if (!authUser) return;
    database.donations
      .getMyDonations(authUser)
      .then((result) =>
        setDonations(
          result.filter((donation) =>
            COUNTABLE_DONATION_STATUSES.includes(donation.status),
          ),
        ),
      )
      .catch((error) => {
        if (!isTransientNetworkError(error) && !isMissingSessionError(error)) {
          Sentry.captureException(toError(error));
        }
      });
  }, [authUser?.uid]);
  /* ------------------------------------------
  // Änderungsmodus aktivieren
  // ------------------------------------------ */
  const onEditClick = () => {
    setEditMode(!editMode);
  };
  /* ------------------------------------------
  // Werte speichern
  // ------------------------------------------ */
  const onSaveClick = () => {
    // Prüfung ob auch alles in Ordung ist.
    try {
      User.checkUserProfileData(state.userProfile);
    } catch (error) {
      Sentry.captureException(error);
      dispatch({type: ReducerActions.GENERIC_ERROR, payload: error as Error});
      return;
    }

    dispatch({type: ReducerActions.SET_IS_LOADING, payload: true});

    User.saveFullProfile({
      database: database,
      userProfile: state.userProfile,
      localPicture: state.localPicture,
      authUser: authUser!,
    })
      .then(() => {
        dispatch({type: ReducerActions.USER_PROFILE_ON_SAVE});

        // Den Auth-User zwingen das ganze neu zu lesen
        localStorage.removeItem(LocalStorageKey.AUTH_USER);
      })
      .catch((error) => {
        dispatch({
          type: ReducerActions.GENERIC_ERROR,
          payload: error,
        });
      });
  };
  /* ------------------------------------------
  // Feldwert ändern -- onChange
  // ------------------------------------------ */
  const onChangeField = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      dispatch({
        type: ReducerActions.USER_PROFILE_VALUE_CHANGE,
        payload: {field: event.target.name, value: event.target.value},
      });
    },
    [],
  );
  /* ------------------------------------------
  // Newsletter-Präferenz ändern -- onChange
  // ------------------------------------------ */
  const onNewsletterReceiveChange = React.useCallback(
    (receivesNewsletter: boolean) => {
      dispatch({
        type: ReducerActions.USER_PROFILE_VALUE_CHANGE,
        payload: {field: "newsletterOptOut", value: !receivesNewsletter},
      });
    },
    [],
  );
  /* ------------------------------------------
  // Passwort ändern
  // ------------------------------------------ */
  const onPasswordChangeClick = () => {
    navigate(ROUTE_PASSWORD_CHANGE);
  };
  /* ------------------------------------------
  // Bild in Supabase Storage hochladen
  // ------------------------------------------ */
  /** Erlaubte MIME-Typen für Profilbilder. */
  const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
  /** Maximale Dateigrösse für Profilbilder (10 MB). */
  const MAX_FILE_SIZE = 10 * 1024 * 1024;

  const onPictureUpload = React.useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFile = event.target.files?.[0];
      if (!selectedFile) return;

      // MIME-Typ und Dateigrösse validieren
      if (!ALLOWED_MIME_TYPES.includes(selectedFile.type)) {
        dispatch({
          type: ReducerActions.GENERIC_ERROR,
          payload: new Error(TEXT_IMAGE_FORMAT_NOT_SUPPORTED),
        });
        return;
      }
      if (selectedFile.size > MAX_FILE_SIZE) {
        dispatch({
          type: ReducerActions.GENERIC_ERROR,
          payload: new Error(TEXT_IMAGE_TOO_LARGE),
        });
        return;
      }

      // Sofort eine lokale Preview anzeigen
      const previewUrl = URL.createObjectURL(selectedFile);
      dispatch({
        type: ReducerActions.USER_PICTURE_UPLOAD_START,
        payload: previewUrl,
      });

      try {
        // Bild sofort in Supabase Storage hochladen (upsert überschreibt alte Datei)
        const publicUrl = await User.uploadPicture({
          database,
          file: selectedFile,
          authUser: authUser!,
        });
        dispatch({
          type: ReducerActions.USER_PICTURE_UPLOAD_SUCCESS,
          payload: publicUrl,
        });

        // Feed-Eintrag: Profilbild geändert
        postActivityFeed({
          database,
          feed: {
            feedType: FeedType.profilePictureChanged,
            sourceObjectType: "user",
            sourceObjectUid: authUser!.uid,
          },
          authUser: authUser!,
          context: "Profilbild geändert",
        });
      } catch (error) {
        dispatch({type: ReducerActions.GENERIC_ERROR, payload: error as Error});
      } finally {
        URL.revokeObjectURL(previewUrl);
      }
    },
    [authUser, database],
  );
  /* ------------------------------------------
  // Bild löschen
  // ------------------------------------------ */
  const onPictureDelete = React.useCallback(async () => {
    const isConfirmed = await customDialog({
      dialogType: DialogType.Confirm,
      destructive: true,
      text: TEXT_CONFIRM_DELETE_PICTURE,
      title: TEXT_DELETE_PICTURE,
      buttonTextConfirm: TEXT_DELETE,
    });

    if (!isConfirmed) {
      return;
    }

    User.deletePicture({
      database: database,
      authUser: authUser!,
    })
      .then(() => dispatch({type: ReducerActions.USER_PICTURE_DELETED}))
      .catch((error) => {
        dispatch({
          type: ReducerActions.GENERIC_ERROR,
          payload: error,
        });
      });
  }, [authUser, database, customDialog]);
  /* ------------------------------------------
  // Zahlungsangaben Snackbar Handler
  // ------------------------------------------ */
  const handlePaymentDetailsSuccess = React.useCallback((message: string) => {
    dispatch({
      type: ReducerActions.SNACKBAR_SHOW,
      payload: {severity: "success", message},
    });
  }, []);
  const handlePaymentDetailsError = React.useCallback((error: Error) => {
    dispatch({type: ReducerActions.GENERIC_ERROR, payload: error});
  }, []);

  /* ------------------------------------------
  // Snackback schliessen
  // ------------------------------------------ */
  const handleSnackbarClose = React.useCallback(
    (_event: Event | React.SyntheticEvent, reason?: string) => {
      if (reason === "clickaway") return;
      dispatch({type: ReducerActions.SNACKBAR_CLOSE});
    },
    [],
  );

  const handleDonationReceiptError = React.useCallback((error: Error) => {
    dispatch({type: ReducerActions.GENERIC_ERROR, payload: error});
  }, []);
  /* ------------------------------------------
  // ================= AUSGABE ================
  // ------------------------------------------ */
  return (
    <React.Fragment>
      {/*===== HEADER ===== */}
      {authUser?.uid && (
        <PageHeader
          authUser={authUser}
          editMode={editMode}
          onEditClick={onEditClick}
          onSaveClick={onSaveClick}
          onPasswordChangeClick={onPasswordChangeClick}
        />
      )}

      {/* ===== BODY ===== */}
      <Container sx={classes.container} component="main" maxWidth="sm">
        <Backdrop sx={classes.backdrop} open={state.isLoading}>
          <CircularProgress color="inherit" />
        </Backdrop>
        <Stack spacing={2}>
          {state.error && (
            <AlertMessage
              error={state.error}
              messageTitle={TEXT_ALERT_TITLE_WAIT_A_MINUTE}
            />
          )}

          {state.userProfile?.uid && (
            <React.Fragment>
              <ProfileCard
                userProfile={state.userProfile}
                previewPictureUrl={state.previewPictureUrl}
                editMode={editMode}
                isLoadingPicture={state.isLoadingPicture}
                onFieldChange={onChangeField}
                onUpload={onPictureUpload}
                onDelete={onPictureDelete}
                onNewsletterReceiveChange={onNewsletterReceiveChange}
              />
              <PublicProfileCard
                userProfile={state.userProfile}
                editMode={editMode}
                onFieldChange={onChangeField}
              />
              <AchievedRewardsCard publicProfile={state.userProfile} />
              <UserPaymentDetailsCard
                firstName={state.userProfile.firstName}
                lastName={state.userProfile.lastName}
                onSuccess={handlePaymentDetailsSuccess}
                onError={handlePaymentDetailsError}
              />
              {donations.length > 0 && (
                <DonationsCard
                  donations={donations}
                  authUser={authUser!}
                  onError={handleDonationReceiptError}
                />
              )}
            </React.Fragment>
          )}
        </Stack>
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
// ============================ Seiten Kopf ==========================
// =================================================================== */
interface PageHeaderProps {
  authUser: AuthUser;
  editMode: boolean;
  onEditClick: () => void;
  onSaveClick: () => void;
  onPasswordChangeClick: () => void;
}
/**
 * Seitenkopf mit Begrüssung, Bearbeiten-/Speichern-/Passwort-Buttons.
 *
 * @param authUser - Der angemeldete Benutzer.
 * @param editMode - Ob der Bearbeitungsmodus aktiv ist.
 * @param onEditClick - Callback für den Bearbeiten-Button.
 * @param onSaveClick - Callback für den Speichern-Button.
 * @param onPasswordChangeClick - Callback für den Passwort-Button.
 */
const PageHeader = React.memo(
  ({
    authUser,
    editMode,
    onEditClick,
    onSaveClick,
    onPasswordChangeClick,
  }: PageHeaderProps) => {
    return (
      <React.Fragment>
        <PageTitle
          title={TEXT_HELLO_NAME(authUser.publicProfile.displayName)}
          subTitle={TEXT_SHOW_US_WHO_YOU_ARE}
        />
        <ButtonRow
          key="buttons_header"
          buttons={[
            {
              id: "edit",
              hero: true,
              visible: true,
              label: TEXT_EDIT,
              variant: "contained",
              color: "primary",
              onClick: onEditClick,
            },
            {
              id: "save",
              hero: true,
              label: TEXT_SAVE,
              variant: "contained",
              color: "primary",
              onClick: onSaveClick,
              visible: editMode,
            },
            {
              id: "pw_change",
              hero: true,
              visible: true,
              label: TEXT_CHANGE_MAIL_PASSWORD,
              variant: "outlined",
              color: "primary",
              onClick: onPasswordChangeClick,
            },
          ]}
        />
      </React.Fragment>
    );
  },
);
PageHeader.displayName = "PageHeader";
/* ===================================================================
// ============================ Person Card  =========================
// =================================================================== */
interface ProfileCardProps {
  userProfile: UserFullProfile;
  previewPictureUrl: string;
  isLoadingPicture: boolean;
  editMode: boolean;
  onFieldChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onDelete: () => void;
  onNewsletterReceiveChange: (receivesNewsletter: boolean) => void;
}
/**
 * Karte mit persönlichen Profildaten (Name, E-Mail, Logins) und Profilbild.
 *
 * @param userProfile - Das vollständige Benutzerprofil.
 * @param previewPictureUrl - Lokale Vorschau-URL während des Bild-Uploads.
 * @param isLoadingPicture - Ob gerade ein Bild hochgeladen wird.
 * @param editMode - Ob der Bearbeitungsmodus aktiv ist.
 * @param onFieldChange - Callback für Feldänderungen.
 * @param onUpload - Callback für den Bild-Upload.
 * @param onDelete - Callback für das Löschen des Profilbilds.
 * @param onNewsletterReceiveChange - Callback für die Newsletter-Präferenz.
 */
const ProfileCard = React.memo(
  ({
    userProfile,
    previewPictureUrl,
    isLoadingPicture,
    editMode,
    onFieldChange,
    onUpload,
    onDelete,
    onNewsletterReceiveChange,
  }: ProfileCardProps) => {
    const classes = useCustomStyles();
    const theme = useTheme();

    return (
      <Card sx={classes.card}>
        <Box component={"div"} style={{position: "relative"}}>
          <CardMedia
            sx={classes.cardMedia}
            image={
              previewPictureUrl
                ? previewPictureUrl
                : userProfile.pictureSrc
                  ? getImageUrl(userProfile.pictureSrc, ImageSize.PROFILE_CARD)
                  : ImageRepository.getEnvironmentRelatedPicture()
                      .CARD_PLACEHOLDER_MEDIA
            }
            title={
              userProfile.firstName && userProfile.lastName
                ? userProfile.firstName + " " + userProfile.lastName
                : userProfile.displayName
            }
          />
          <Box
            component={"div"}
            sx={classes.textOnCardMediaImage}
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "nowrap",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Typography sx={classes.userProfileCardNameOnImage} variant="h2">
              {userProfile.firstName && userProfile.lastName
                ? userProfile.firstName + " " + userProfile.lastName
                : userProfile.displayName}
            </Typography>
            {editMode && (
              <Box
                component={"div"}
                style={{
                  display: "flex",
                  alignContent: "center",
                  gap: theme.spacing(2),
                  marginRight: theme.spacing(2),
                }}
              >
                <input
                  accept="image/*"
                  style={classes.imageButtonInput}
                  id="icon-button-file"
                  type="file"
                  onChange={onUpload}
                />
                <label htmlFor="icon-button-file">
                  <Fab component="span" color="primary" size="small">
                    <PhotoCameraIcon />
                  </Fab>
                </label>
                {userProfile.pictureSrc && (
                  <Fab component="span" size="small" onClick={onDelete}>
                    <DeleteIcon />
                  </Fab>
                )}
              </Box>
            )}
          </Box>
        </Box>
        {isLoadingPicture && <LinearProgress />}
        <CardContent sx={classes.cardContent}>
          <List>
            <FormListItem
              id={"firstName"}
              key={"firstName"}
              value={userProfile.firstName}
              label={TEXT_FIRSTNAME}
              editMode={editMode}
              onChange={onFieldChange}
              maxLength={100}
            />
            <FormListItem
              id={"lastName"}
              key={"lastName"}
              value={userProfile.lastName}
              label={TEXT_LASTNAME}
              editMode={editMode}
              onChange={onFieldChange}
              maxLength={100}
            />
            <FormListItem
              id={"email"}
              key={"email"}
              value={userProfile.email}
              label={TEXT_EMAIL}
              disabled={true}
              editMode={editMode}
              onChange={onFieldChange}
            />
            <FormListItem
              id={"noLogins"}
              key={"noLogins"}
              value={userProfile.noLogins}
              label={TEXT_NO_LOGINS}
              disabled={true}
            />
            <FormListItem
              id={"newsletterOptOut"}
              key={"newsletterOptOut"}
              type="switch"
              checked={!userProfile.newsletterOptOut}
              onChange={(event) =>
                onNewsletterReceiveChange(event.target.checked)
              }
              label={TEXT_NEWSLETTER_RECEIVE}
              disabled={!editMode}
            />
          </List>
        </CardContent>
      </Card>
    );
  },
);
ProfileCard.displayName = "ProfileCard";
/* ===================================================================
// ======================== Public Profile Card  =====================
// =================================================================== */
interface PublicProfileCardProps {
  userProfile: UserFullProfile;
  editMode: boolean;
  onFieldChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}
/**
 * Karte mit öffentlichem Profil (Anzeigename, Motto, Mitglied seit).
 *
 * @param userProfile - Das vollständige Benutzerprofil.
 * @param editMode - Ob der Bearbeitungsmodus aktiv ist.
 * @param onFieldChange - Callback für Feldänderungen.
 */
const PublicProfileCard = React.memo(
  ({userProfile, editMode, onFieldChange}: PublicProfileCardProps) => {
    const classes = useCustomStyles();

    return (
      <Card sx={classes.card}>
        <CardContent sx={classes.cardContent}>
          <Typography gutterBottom={true} variant="h5" component="h2">
            {TEXT_INTRODUCE_YOURSELF}
          </Typography>
          <List>
            <FormListItem
              id={"displayName"}
              key={"displayName"}
              value={userProfile.displayName}
              label={TEXT_DISPLAYNAME}
              icon={<AssignmentIndIcon fontSize="small" />}
              required={true}
              editMode={editMode}
              onChange={onFieldChange}
              maxLength={100}
            />
            <FormListItem
              id={"motto"}
              key={"motto"}
              value={userProfile.motto}
              label={TEXT_MOTTO}
              icon={<LocalActivityIcon fontSize="small" />}
              editMode={editMode}
              onChange={onFieldChange}
              maxLength={500}
            />
            <FormListItem
              id={"memberSince"}
              key={"memberSince"}
              value={
                userProfile.memberSince instanceof Date
                  ? userProfile.memberSince.toLocaleString("de-CH", {
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                    })
                  : ""
              }
              label={TEXT_ON_BOARD_SINCE}
              icon={<HowToRegIcon fontSize="small" />}
            />
          </List>
        </CardContent>
      </Card>
    );
  },
);
PublicProfileCard.displayName = "PublicProfileCard";
/* ===================================================================
// ========================= Gefundene Schätze =======================
// =================================================================== */
interface AchievedRewardsCardProps {
  publicProfile: UserFullProfile;
}
/**
 * Karte mit den erreichten Belohnungen/Statistiken des Benutzers.
 *
 * @param publicProfile - Das öffentliche Benutzerprofil mit Statistiken.
 */
const AchievedRewardsCard = React.memo(
  ({publicProfile}: AchievedRewardsCardProps) => {
    const classes = useCustomStyles();
    return (
      <Card>
        <CardContent sx={classes.cardContent}>
          <Typography gutterBottom={true} variant="h5" component="h2">
            {TEXT_FOUND_TREASURES}
          </Typography>
          <AchievedRewardsList userProfile={publicProfile} />
        </CardContent>
      </Card>
    );
  },
);
AchievedRewardsCard.displayName = "AchievedRewardsCard";

/* ===================================================================
// ========================= Meine Spenden ==========================
// =================================================================== */
interface DonationsCardProps {
  donations: DonationDomain[];
  authUser: AuthUser;
  onError: (error: Error) => void;
}
/**
 * Karte mit der Spendenhistorie des Benutzers.
 * Zeigt alle bestätigten Spenden mit Datum, Betrag, Anlass und
 * Download-Button für die Spendenquittung.
 *
 * @param donations - Liste der bestätigten Spenden des Benutzers.
 * @param authUser - Der angemeldete Benutzer (für PDF-Generierung).
 * @param onError - Callback bei Fehlern während der PDF-Generierung.
 */
const DonationsCard = React.memo(
  ({donations, authUser, onError}: DonationsCardProps) => {
    const classes = useCustomStyles();

    const handleDownloadReceipt = async (donation: DonationDomain) => {
      try {
        await generateAndDownloadPdf(
          <DonationReceiptPdf donation={donation} authUser={authUser} />,
          `Spendenquittung${donation.eventName ? ` ${donation.eventName}` : ""}.pdf`,
          (error) => onError?.(error),
          {donationId: donation.id},
        );
      } catch (error) {
        Sentry.captureException(error);
        onError?.(error as Error);
      }
    };

    return (
      <Card>
        <CardContent sx={classes.cardContent}>
          <Typography gutterBottom variant="h5" component="h2">
            Meine Spenden
          </Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Datum</TableCell>
                  <TableCell align="right">Betrag</TableCell>
                  <TableCell>Anlass</TableCell>
                  <TableCell align="center">Quittung</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {donations.map((donation) => (
                  <TableRow key={donation.id}>
                    <TableCell>
                      {donation.paidAt?.toLocaleDateString("de-CH", {
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                      }) ?? "—"}
                    </TableCell>
                    <TableCell align="right">
                      CHF {(donation.amountInCents / 100).toFixed(2)}
                    </TableCell>
                    <TableCell>{donation.eventName || "—"}</TableCell>
                    <TableCell align="center">
                      <Tooltip title="Quittung herunterladen">
                        <IconButton
                          size="small"
                          onClick={() => handleDownloadReceipt(donation)}
                        >
                          <FileDownloadIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    );
  },
);
DonationsCard.displayName = "DonationsCard";

export {UserProfilePage};
