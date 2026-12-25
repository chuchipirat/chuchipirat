import React from "react";
import {trackEvent, getAnalyticsRole} from "../Analytics/analyticsService";
import {AnalyticsEvent} from "../Analytics/analyticsEvents";

import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Checkbox from "@mui/material/Checkbox";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import FormControl from "@mui/material/FormControl";
import FormLabel from "@mui/material/FormLabel";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormHelperText from "@mui/material/FormHelperText";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogActions from "@mui/material/DialogActions";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import {useTheme} from "@mui/material/styles";

import {Material, MaterialType} from "./material.types";
import {useDatabase} from "../Database/DatabaseContext";

import * as TEXT from "../../constants/text";
import {isUniqueViolationError} from "../../utils/errorUtils";
import {AlertMessage} from "../Shared/AlertMessage";

import * as Sentry from "@sentry/react";
import AuthUser from "../Session/authUser.class";
import {
  CreationDecision,
  CreationItemType,
  CreationOrigin,
} from "../Product/CreationLog/creationLog.types";
import {toLoggedHint} from "../Product/CreationLog/toLoggedHint";
import {NameHintKind} from "../Product/Matching/nameHint.types";
import {Product} from "../Product/product.types";
import {useCreationNameCheck} from "../Product/NameCheck/useCreationNameCheck";
import {useDeactivationRequest} from "../Product/Deactivation/useDeactivationRequest";
import {DialogDeactivateItem} from "../Product/Deactivation/dialogDeactivateItem";
import {SharedNameCheck} from "../Product/NameCheck/nameCheck.types";
import {useCustomStyles} from "../../constants/styles";
import LockOutlined from "@mui/icons-material/LockOutlined";
import {CreateButtonState} from "../Product/NameCheck/nameHintDisplay";
import {
  ItemDeactivation,
  MatchCandidate,
} from "../Product/Matching/productMatching.types";
import {NameHints} from "../Product/NameCheck/nameHints";

/* ===================================================================
// ======================== globale Funktionen =======================
// =================================================================== */
export const MATERIAL_POP_UP_VALUES_INITIAL_STATE = {
  uid: "",
  name: "",
  type: MaterialType.none,
  usable: true,
  // `undefined` = beim Bearbeiten nicht angefasst (DB behält Grund und Ersatz)
  deactivation: undefined as ItemDeactivation | null | undefined,
  clear: false,
};

export enum MaterialDialog {
  CREATE = "create",
  EDIT = "edit",
}

/** ID des Sperrgrunds; der gesperrte Button verweist per `aria-describedby` darauf. */
const BLOCKED_REASON_ID = "dialogMaterialBlockedReason";

/* ===================================================================
// ===================== Pop Up Material hinzufügen ==================
// =================================================================== */

/**
 * Props für den DialogMaterial.
 */
interface DialogMaterialProps {
  /** Anlegen oder Bearbeiten. */
  dialogType: MaterialDialog;
  /** Vorausgefüllter Name (beim Anlegen die Eingabe aus dem Suchfeld). */
  materialName: Material["name"];
  /** UID des bearbeiteten Materials, beim Anlegen leer. */
  materialUid: Material["uid"];
  /** Vorausgewählter Materialtyp. */
  materialType: Material["type"];
  /** Vorausgefüllter Status «nutzbar». */
  materialUsable: Material["usable"];
  /** Alle bekannten Materialien: für die Namensprüfung und «Verwenden». */
  materials: Material[];
  /** Bekannte Produkte für die Namensprüfung; fehlen sie, lädt der Dialog sie. */
  products?: Product[];
  /** Prüfung der Seite; ohne bereitet der Dialog beim Öffnen eine eigene vor. */
  sharedNameCheck?: SharedNameCheck;
  /** Von wo aus der Dialog geöffnet wurde (für das Anlegen-Protokoll). */
  origin: CreationOrigin;
  /** Gibt an, ob der Dialog geöffnet ist. */
  dialogOpen: boolean;
  /** Callback mit dem angelegten bzw. geänderten Material. */
  handleOk: (material: Material) => void;
  /** Callback beim Schliessen ohne Ergebnis. */
  handleClose: () => void;
  /** Callback, wenn statt eines neuen ein bestehendes Material verwendet wird. */
  handleChooseExisting: (material: Material) => void;
  /** Angemeldete Person, wird beim Anlegen als Ersteller gespeichert. */
  authUser: AuthUser;
}

/**
 * Dialog zum Erstellen und Bearbeiten eines Materials.
 * Im CREATE-Modus wird das Material via Supabase (useDatabase()) angelegt.
 * Im EDIT-Modus werden die geänderten Werte per handleOk-Callback zurückgegeben.
 *
 * Beim Anlegen wird der Name geprüft: Hinweise unter dem Namensfeld, bei
 * gleichem Namen ist «Erstellen» gesperrt. Beim Bearbeiten sperrt nur der
 * gleiche Name eines anderen Materials «Speichern», ohne «Verwenden». Solange die Prüfung vorbereitet
 * wird, verhindert die exakte Prüfung beim Klick doppelte Namen.
 *
 * @param props - DialogMaterialProps
 * @returns JSX-Element des Dialogs
 */
const DialogMaterial = ({
  dialogType,
  materialName = "",
  materialUid = "",
  materials,
  products,
  sharedNameCheck,
  materialType = MaterialType.none,
  materialUsable,
  origin,
  dialogOpen,
  handleOk,
  handleClose,
  handleChooseExisting,
  authUser,
}: DialogMaterialProps) => {
  const theme = useTheme();
  const database = useDatabase();
  const classes = useCustomStyles();

  const [materialPopUpValues, setMaterialPopUpValues] = React.useState(
    MATERIAL_POP_UP_VALUES_INITIAL_STATE,
  );
  // Abwählen von «Nutzbar» fragt erst nach dem Grund
  const deactivationRequest = useDeactivationRequest<
    typeof materialPopUpValues
  >(setMaterialPopUpValues);

  // Speichern scheiterte nicht am Namen (meist Verbindung): Meldung über den
  // Buttons, damit die Person nicht vor einem stummen Dialog sitzt
  const [createFailed, setCreateFailed] = React.useState(false);
  const [validation, setValidation] = React.useState({
    name: {hasError: false, errorText: ""},
    type: {hasError: false, errorText: ""},
  });

  const isCreating = dialogType === MaterialDialog.CREATE;

  const {
    hints,
    buttonState,
    isBlocked,
    isPreparing,
    recordHint,
    finishAttempt,
  } = useCreationNameCheck({
    itemType: CreationItemType.MATERIAL,
    origin,
    target: "material",
    products,
    materials,
    sharedNameCheck,
    name: materialPopUpValues.name,
    openingName: materialName,
    dialogOpen,
    isCreating,
    excludeUid: materialUid,
  });

  // Formularfelder beim Öffnen des Dialogs initialisieren
  React.useEffect(() => {
    if (!dialogOpen) return;

    setMaterialPopUpValues({
      ...MATERIAL_POP_UP_VALUES_INITIAL_STATE,
      uid: materialUid,
      name: materialName?.trim() ?? "",
      type: materialType,
      usable: materialUsable,
    });
    // Validierungsfehler zurücksetzen
    setValidation({
      name: {hasError: false, errorText: ""},
      type: {hasError: false, errorText: ""},
    });
  }, [dialogOpen]);

  /* ------------------------------------------
  // Change Ereignis Felder
  // ------------------------------------------ */
  /**
   * Verarbeitet Änderungen am Name-Textfeld.
   *
   * @param event - Change-Event des Eingabefelds
   */
  const onChangeField = (event: React.ChangeEvent<HTMLInputElement>) => {
    setMaterialPopUpValues({
      ...materialPopUpValues,
      name: event.target.value,
      clear: false,
    });
  };

  /**
   * Verarbeitet Änderungen am Materialtyp-RadioButton.
   *
   * @param event - Change-Event des Radio-Inputs
   */
  const onChangeRadioButton = (event: React.ChangeEvent<HTMLInputElement>) => {
    setMaterialPopUpValues({
      ...materialPopUpValues,
      type: parseInt((event.target as HTMLInputElement).value) as MaterialType,
      clear: false,
    });
  };

  /* ------------------------------------------
  // Helfer Überprüfung
  // ------------------------------------------ */
  /**
   * Beschriftung des Hauptbuttons. Gesperrt bleibt es «Erstellen», damit der
   * Button nicht nach einer Alternative klingt, die es nicht gibt.
   *
   * @returns «Speichern» beim Bearbeiten, sonst «Trotzdem erstellen» oder «Erstellen».
   */
  const createButtonLabel = () => {
    if (dialogType === MaterialDialog.EDIT) return TEXT.BUTTON_SAVE;

    return buttonState === CreateButtonState.CREATE_ANYWAY
      ? TEXT.NAME_CHECK_CREATE_ANYWAY
      : TEXT.CREATE;
  };

  /**
   * Grund unter dem gesperrten Hauptbutton, je nach Modus: beim Anlegen
   * «erstellen», beim Umbenennen «speichern».
   *
   * @returns Satz nach dem Muster «Du kannst …, sobald …».
   */
  const blockedReason = (): string => {
    return dialogType === MaterialDialog.CREATE
      ? TEXT.NAME_CHECK_BLOCKED_REASON("material")
      : TEXT.NAME_CHECK_BLOCKED_REASON_EDIT("material");
  };

  /* ------------------------------------------
  // PopUp Abbrechen
  // ------------------------------------------ */
  const onCancelClick = () => {
    setMaterialPopUpValues({
      ...MATERIAL_POP_UP_VALUES_INITIAL_STATE,
    });
    setCreateFailed(false);
    finishAttempt({decision: CreationDecision.CANCELLED});
    handleClose();
  };

  /* ------------------------------------------
  // PopUp Ok - schliessen
  // ------------------------------------------ */
  const onOkClick = () => {
    setCreateFailed(false);
    // Prüfung Typ und Name gesetzt
    const tempValidation = {...validation};

    !materialPopUpValues.name
      ? (tempValidation.name = {
          hasError: true,
          errorText: TEXT.FORM_GIVE_MATERIAL,
        })
      : (tempValidation.name = {hasError: false, errorText: ""});

    materialPopUpValues.type === MaterialType.none
      ? (tempValidation.type = {
          hasError: true,
          errorText: TEXT.FORM_GIVE_MATERIAL_TYPE,
        })
      : (tempValidation.type = {hasError: false, errorText: ""});

    const existingMaterial = materials.find(
      (material) =>
        material.uid !== materialPopUpValues.uid &&
        material.name.toLowerCase() ===
          materialPopUpValues.name.toLowerCase().trim(),
    );

    if (
      // Gleicher Name eines anderen Materials; das Material selbst ist oben
      // ausgeschlossen, darum gilt das auch beim Umbenennen
      existingMaterial !== undefined
    ) {
      tempValidation.name = {
        hasError: true,
        errorText: TEXT.ERROR_MATERIAL_WITH_THIS_NAME_ALREADY_EXISTS,
      };
      recordHint(
        toLoggedHint(
          NameHintKind.EXACT_PRODUCT,
          [existingMaterial],
          "material",
        ),
      );
    }

    if (tempValidation.name.hasError || tempValidation.type.hasError) {
      setValidation(tempValidation);
      setMaterialPopUpValues({...materialPopUpValues});
    } else {
      switch (dialogType) {
        case MaterialDialog.CREATE:
          // Neues Material in Supabase anlegen
          database.materials
            .insertMaterial(
              {
                name: materialPopUpValues.name,
                type: materialPopUpValues.type,
                usable: true,
                qaChecked: false,
                qaCheckedAt: null,
              },
              authUser,
            )
            .then((domain) => {
              trackEvent(AnalyticsEvent.MATERIAL_CREATED, {
                role: getAnalyticsRole(authUser),
              });
              finishAttempt({
                decision: CreationDecision.CREATED,
                finalName: materialPopUpValues.name,
                resultMaterialId: domain.uid,
                resultName: domain.name,
              });
              handleOk({
                uid: domain.uid,
                name: domain.name,
                type: domain.type,
                usable: domain.usable,
                qaChecked: domain.qaChecked,
                qaCheckedAt: domain.qaCheckedAt,
              });
              setMaterialPopUpValues({
                ...MATERIAL_POP_UP_VALUES_INITIAL_STATE,
                clear: true,
              });
            })
            .catch((error) => {
              if (isUniqueViolationError(error)) {
                // Gleicher Name, inzwischen von jemand anderem angelegt
                setValidation((current) => ({
                  ...current,
                  name: {
                    hasError: true,
                    errorText: TEXT.ITEM_NAME_TAKEN_MEANWHILE("material"),
                  },
                }));
                return;
              }
              setCreateFailed(true);
              Sentry.captureException(error, {
                extra: {context: "Material erstellen"},
              });
            });
          break;
        case MaterialDialog.EDIT: {
          // QA-Felder vom Original-Material übernehmen (Dialog ändert diese nicht)
          const originalMaterial = materials.find(
            (candidate) => candidate.uid === materialPopUpValues.uid,
          );
          handleOk({
            uid: materialPopUpValues.uid,
            name: materialPopUpValues.name,
            type: materialPopUpValues.type,
            usable: materialPopUpValues.usable,
            deactivation: materialPopUpValues.deactivation,
            qaChecked: originalMaterial?.qaChecked ?? false,
            qaCheckedAt: originalMaterial?.qaCheckedAt ?? null,
          });
          setMaterialPopUpValues({
            ...MATERIAL_POP_UP_VALUES_INITIAL_STATE,
            clear: true,
          });
        }
      }
    }
  };

  /* ------------------------------------------
  // Dialog schliessen (Backdrop / ESC)
  // ------------------------------------------ */
  const onClose = (_event: object, reason: string) => {
    if (reason === "backdropClick") return;
    // ESC zählt als Abbruch und wird in onCancelClick protokolliert.
    onCancelClick();
  };
  /* ------------------------------------------
    // Umgang mit Empfehlungen (NameHints)
    // ------------------------------------------ */
  /**
   * Übernimmt ein bestehendes Material statt ein neues anzulegen.
   *
   * Sucht das Material in `materials`, weil der Aufrufer das ganze Material
   * braucht, der Vorschlag aber nur ID und Name hat.
   *
   * @param candidate Vorschlag aus den Hinweisen.
   */
  const onUseSuggestion = (candidate: MatchCandidate) => {
    const existingMaterial = materials.find(
      (material) => material.uid === candidate.uid,
    );
    if (!existingMaterial) return;

    finishAttempt({
      decision: CreationDecision.SUGGESTION_TAKEN,
      resultMaterialId: existingMaterial.uid,
      resultName: existingMaterial.name,
    });

    handleChooseExisting(existingMaterial);
    setMaterialPopUpValues({...MATERIAL_POP_UP_VALUES_INITIAL_STATE});
  };

  /**
   * Setzt das Namensfeld, zum Beispiel auf den Namen ohne Zubereitung.
   *
   * @param name Neuer Name.
   */
  const onReplaceName = (name: string) => {
    setMaterialPopUpValues({
      ...materialPopUpValues,
      name,
    });
  };

  return (
    <Dialog
      open={dialogOpen}
      onClose={onClose}
      aria-labelledby="dialogMaterial"
    >
      <DialogTitle id="dialogMaterial">
        {dialogType === MaterialDialog.CREATE
          ? TEXT.DIALOG_TITLE_MATERIAL_ADD
          : TEXT.DIALOG_TITLE_MATERIAL_EDIT}
      </DialogTitle>

      <DialogContent dividers>
        <DialogContentText sx={{marginBottom: theme.spacing(2)}}>
          {dialogType === MaterialDialog.CREATE && TEXT.DIALOG_TEXT_MATERIAL}
        </DialogContentText>
        <Stack spacing={2}>
          <TextField
            autoComplete="off"
            error={validation.name.hasError}
            margin="dense"
            id="name"
            name="name"
            value={materialPopUpValues.name}
            required
            fullWidth
            onChange={onChangeField}
            label={TEXT.MATERIAL}
            type="text"
            helperText={validation.name.errorText}
            autoFocus
          />
          <NameHints
            hints={hints}
            target="material"
            enteredName={materialPopUpValues.name}
            isPreparing={isPreparing}
            onUseSuggestion={isCreating ? onUseSuggestion : undefined}
            onReplaceName={onReplaceName}
          />

          <FormControl component="fieldset" error={validation.type.hasError}>
            <FormLabel component="legend">{TEXT.MATERIAL_TYPE}</FormLabel>
            <RadioGroup
              aria-label="materialtyp"
              name="materialtype"
              id="materialtype"
              value={materialPopUpValues.type}
              onChange={onChangeRadioButton}
              row
            >
              <FormControlLabel
                value={MaterialType.consumable}
                control={<Radio required />}
                label={TEXT.MATERIAL_TYPE_CONSUMABLE}
                id="materialtype"
              />
              <FormControlLabel
                value={MaterialType.usage}
                control={<Radio required />}
                label={TEXT.MATERIAL_TYPE_USAGE}
                id="materialtype"
              />
            </RadioGroup>
            <FormHelperText>{validation.type.errorText}</FormHelperText>
          </FormControl>
          <FormHelperText>
            {TEXT.DIALOG_EXPLANATION_MATERIAL_TYPE_CONSUMABLE}
          </FormHelperText>
          <FormHelperText>
            {TEXT.DIALOG_EXPLANATION_MATERIAL_TYPE_USAGE}
          </FormHelperText>
          {dialogType === MaterialDialog.EDIT && (
            <FormControlLabel
              control={
                <Checkbox
                  checked={materialPopUpValues.usable}
                  onChange={(event) =>
                    deactivationRequest.toggleUsable(
                      materialPopUpValues,
                      event.target.checked,
                    )
                  }
                  name="usable"
                />
              }
              label={TEXT.USABLE}
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={classes.nameCheckDialogActions}>
        {createFailed && (
          <Box sx={classes.nameCheckBlockedReason}>
            <AlertMessage body={TEXT.ITEM_CREATE_FAILED("material")} />
          </Box>
        )}
        {isBlocked && (
          <Typography
            id={BLOCKED_REASON_ID}
            variant="body2"
            sx={classes.nameCheckBlockedReason}
          >
            {blockedReason()}
          </Typography>
        )}
        <Button onClick={onCancelClick} color="primary" variant="outlined">
          {TEXT.BUTTON_CANCEL}
        </Button>
        <Button
          onClick={onOkClick}
          color="primary"
          variant="contained"
          disabled={isBlocked}
          aria-describedby={isBlocked ? BLOCKED_REASON_ID : undefined}
          startIcon={isBlocked ? <LockOutlined /> : null}
        >
          {createButtonLabel()}
        </Button>
      </DialogActions>
      <DialogDeactivateItem
        open={deactivationRequest.pendingItem !== null}
        itemUid={materialPopUpValues.uid}
        itemName={materialPopUpValues.name}
        target="material"
        replacementOptions={materials}
        onConfirm={deactivationRequest.confirm}
        onCancel={deactivationRequest.cancel}
      />
    </Dialog>
  );
};

export {DialogMaterial};
