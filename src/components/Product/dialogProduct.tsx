import React, {useEffect, useState} from "react";
import {trackEvent, getAnalyticsRole} from "../Analytics/analyticsService";
import {AnalyticsEvent} from "../Analytics/analyticsEvents";

import Grid from "@mui/material/Grid";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogActions from "@mui/material/DialogActions";
import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import FormGroup from "@mui/material/FormGroup";
import RadioGroup from "@mui/material/RadioGroup";
import Radio from "@mui/material/Radio";
import Typography from "@mui/material/Typography";

import * as Sentry from "@sentry/react";

import {Product, Allergen, Diet} from "./product.types";
import {AlertMessage} from "../Shared/AlertMessage";
import {
  GIVE_PRODUCT as TEXT_GIVE_PRODUCT,
  GIVE_DEPARTMENT as TEXT_GIVE_DEPARTMENT,
  ERROR_PRODUCT_WITH_THIS_NAME_ALREADY_EXISTS as TEXT_ERROR_PRODUCT_WITH_THIS_NAME_ALREADY_EXISTS,
  PRODUCT_ADD as TEXT_PRODUCT_ADD,
  PRODUCT_EDIT as TEXT_PRODUCT_EDIT,
  PRODUCT as TEXT_PRODUCT,
  ATTENTION as TEXT_ATTENTION,
  WARNING_PRODUCT_1 as TEXT_WARNING_PRODUCT_1,
  WARNING_PRODUCT_2 as TEXT_WARNING_PRODUCT_2,
  WARNING_PRODUCT_3 as TEXT_WARNING_PRODUCT_3,
  SHOPPING_UNIT_INFO as TEXT_SHOPPING_UNIT_INFO,
  USABLE as TEXT_USABLE,
  INTOLERANCES as TEXT_INTOLERANCES,
  HAS_LACTOSE as TEXT_HAS_LACTOSE,
  HAS_GLUTEN as TEXT_HAS_GLUTEN,
  PRODUCT_PROPERTY as TEXT_PRODUCT_PROPERTY,
  IS_MEAT as TEXT_IS_MEAT,
  IS_VEGETARIAN as TEXT_IS_VEGETARIAN,
  IS_VEGAN as TEXT_IS_VEGAN,
  DIALOG_INFO_DIET_PROPERTIES as TEXT_INFO_DIET_PROPERTIES,
  CANCEL as TEXT_CANCEL,
  OK as TEXT_OK,
  CREATE as TEXT_CREATE,
  NAME_CHECK_CREATE_ANYWAY as TEXT_NAME_CHECK_CREATE_ANYWAY,
  NAME_CHECK_BLOCKED_REASON as TEXT_NAME_CHECK_BLOCKED_REASON,
  NAME_CHECK_BLOCKED_REASON_EDIT as TEXT_NAME_CHECK_BLOCKED_REASON_EDIT,
  ITEM_NAME_TAKEN_MEANWHILE as TEXT_ITEM_NAME_TAKEN_MEANWHILE,
} from "../../constants/text";
import {isUniqueViolationError} from "../../utils/errorUtils";
import Department from "../Department/department.class";
import {Unit, UnitDimension} from "../Unit/unit.class";
import AuthUser from "../Session/authUser.class";
import {UnitAutocomplete} from "../Unit/unitAutocomplete";

import {DepartmentAutocomplete} from "../Department/departmentAutocomplete";
import {useDatabase} from "../Database/DatabaseContext";
import {
  CreationDecision,
  CreationItemType,
  CreationOrigin,
} from "./CreationLog/creationLog.types";
import {toLoggedHint} from "./CreationLog/toLoggedHint";
import {NameHintKind} from "./Matching/nameHint.types";
import {Material} from "../Material/material.types";
import {
  ItemDeactivation,
  MatchCandidate,
  NameProperty,
} from "./Matching/productMatching.types";
import {NameHints} from "./NameCheck/nameHints";
import {CreateButtonState} from "./NameCheck/nameHintDisplay";
import {useCustomStyles} from "../../constants/styles";
import LockOutlined from "@mui/icons-material/LockOutlined";
import {useCreationNameCheck} from "./NameCheck/useCreationNameCheck";
import {useDeactivationRequest} from "./Deactivation/useDeactivationRequest";
import {DialogDeactivateItem} from "./Deactivation/dialogDeactivateItem";
import {SharedNameCheck} from "./NameCheck/nameCheck.types";
import {resolvePropertyConflict} from "./NameCheck/propertyConflict";

/* ===================================================================
// ======================== globale Funktionen =======================
// =================================================================== */
/**
 * Initialzustand für das Produkt-Formular im Dialog.
 */
export const PRODUCT_POP_UP_VALUES_INITIAL_STATE = {
  uid: "",
  name: "",
  shoppingUnit: new Unit({key: "", name: ""}),
  department: new Department(),
  dietProperties: {
    allergens: [] as Allergen[],
    diet: Diet.Meat,
  },
  usable: true,
  // `undefined` = beim Bearbeiten nicht angefasst (DB behält Grund und Ersatz)
  deactivation: undefined as ItemDeactivation | null | undefined,
  showNameWarning: false,
};

/**
 * Typ des Produkt-Dialogs.
 */
export enum ProductDialog {
  CREATE = "create",
  EDIT = "edit",
}

/** ID des Sperrgrunds; der gesperrte Button verweist per `aria-describedby` darauf. */
const BLOCKED_REASON_ID = "dialogProductBlockedReason";

/* ===================================================================
// ===================== Pop Up Produkt hinzufügen ===================
// =================================================================== */

/**
 * Props für den Produkt-Dialog.
 *
 * @param dialogType - Art des Dialogs (CREATE oder EDIT)
 * @param productName - Vorausgefüllter Produktname
 * @param productUid - UID des zu bearbeitenden Produkts (nur EDIT)
 * @param productDietProperties - Vorausgefüllte Diät-Eigenschaften
 * @param productUsable - Vorausgefüllter Usable-Status
 * @param products - Alle bekannten Produkte (für die Namensprüfung)
 * @param materials - Materialien: für die Prüfung «gibt es als Material»; ohne Angabe lädt die Prüfung sie selbst
 * @param sharedNameCheck - Prüfung der Seite; ohne bereitet der Dialog beim Öffnen eine eigene vor
 * @param origin - Von wo aus der Dialog geöffnet wurde (für das Anlegen-Protokoll)
 * @param dialogOpen - Gibt an, ob der Dialog geöffnet ist
 * @param handleOk - Callback bei Bestätigung
 * @param handleClose - Callback beim Schliessen
 * @param handleChooseExisting - Callback bei Auswahl eines ähnlichen Produkts
 * @param selectedDepartment - Vorausgewählte Abteilung
 * @param selectedUnit - Vorausgewählte Einheit
 * @param usable - Vorausgefüllter Usable-Status (Alias)
 * @param departments - Verfügbare Abteilungen
 * @param units - Verfügbare Einheiten
 * @param authUser - Angemeldeter Benutzer
 */
interface DialogProductProps {
  dialogType: ProductDialog;
  productName: Product["name"];
  productUid: Product["uid"];
  productDietProperties: Product["dietProperties"];
  productUsable?: Product["usable"];
  products: Product[];
  materials?: Material[];
  sharedNameCheck?: SharedNameCheck;
  origin: CreationOrigin;
  dialogOpen: boolean;
  handleOk: (product: Product) => void;
  handleClose: () => void;
  handleChooseExisting: (product: Product) => void;
  selectedDepartment?: Department;
  selectedUnit?: Unit;
  usable?: boolean;
  departments: Department[];
  units: Unit[];
  authUser: AuthUser;
}

/**
 * Dialog zum Erstellen und Bearbeiten von Produkten.
 * Im CREATE-Modus wird das Produkt per Supabase eingefügt und das
 * resultierende Domain-Objekt über handleOk zurückgegeben.
 * Im EDIT-Modus werden die Änderungen an den Aufrufer zurückgegeben.
 *
 * Beim Erstellen prüft der Dialog den Namen bei jeder Eingabe und zeigt die
 * Hinweise unter dem Feld; bei gleichem Namen ist «Erstellen» gesperrt. Das
 * Protokoll erhält die Hinweise beim Öffnen und beim Abschluss. Widerspricht
 * eine Eigenschaft im Namen der gewählten Produkteigenschaft, lässt sich das
 * in der Karte mit einem Klick lösen. Beim Bearbeiten sperrt nur der gleiche
 * Name eines anderen Produkts «OK», ohne «Verwenden» und ohne Protokoll.
 */
const DialogProduct = ({
  dialogType,
  productName = "",
  productUid = "",
  productDietProperties,
  products = [],
  materials,
  sharedNameCheck,
  origin,
  dialogOpen,
  handleOk,
  handleClose,
  handleChooseExisting,
  selectedDepartment = {} as Department,
  selectedUnit = {key: "", name: "", dimension: UnitDimension.dimensionless},
  usable = true,
  departments = [],
  units = [],
  authUser,
}: DialogProductProps) => {
  const database = useDatabase();
  const classes = useCustomStyles();

  const [productPopUpValues, setProductPopUpValues] = useState(
    PRODUCT_POP_UP_VALUES_INITIAL_STATE,
  );
  // Abwählen von «Nutzbar» fragt erst nach dem Grund
  const deactivationRequest = useDeactivationRequest<typeof productPopUpValues>(
    setProductPopUpValues,
  );

  const [validation, setValidation] = useState({
    name: {hasError: false, errorText: ""},
    department: {hasError: false, errorText: ""},
  });

  const isCreating = dialogType === ProductDialog.CREATE;

  const {
    hints,
    buttonState,
    isBlocked,
    isPreparing,
    recordHint,
    finishAttempt,
  } = useCreationNameCheck({
    itemType: CreationItemType.PRODUCT,
    origin,
    target: "product",
    products,
    materials,
    sharedNameCheck,
    name: productPopUpValues.name,
    openingName: productName,
    dialogOpen,
    isCreating,
    excludeUid: productUid,
  });

  /* ------------------------------------------
  // Formular bei Dialog-Öffnung initialisieren
  // ------------------------------------------ */
  useEffect(() => {
    if (!dialogOpen) {
      return;
    }

    setProductPopUpValues({
      ...PRODUCT_POP_UP_VALUES_INITIAL_STATE,
      uid: productUid,
      name: productName.trim(),
      department: selectedDepartment,
      shoppingUnit: selectedUnit,
      dietProperties: {
        allergens: productDietProperties?.allergens ?? [],
        diet: productDietProperties?.diet ?? Diet.Meat,
      },
      usable: usable ?? true,
    });
    // Abhängigkeiten bewusst auf dialogOpen beschränkt: das Formular wird nur
    // beim Öffnen/Schliessen des Dialogs neu initialisiert, nicht bei Prop-Änderungen.
  }, [dialogOpen]);

  /* ------------------------------------------
  // Helfer Überprüfung
  // ------------------------------------------ */
  /**
   * Beschriftung des Hauptbuttons. Gesperrt bleibt es «Erstellen», damit der
   * Button nicht nach einer Alternative klingt, die es nicht gibt.
   *
   * @returns «OK» beim Bearbeiten, sonst «Trotzdem erstellen» oder «Erstellen».
   */
  const createButtonLabel = () => {
    if (dialogType === ProductDialog.EDIT) return TEXT_OK;

    return buttonState === CreateButtonState.CREATE_ANYWAY
      ? TEXT_NAME_CHECK_CREATE_ANYWAY
      : TEXT_CREATE;
  };
  /**
   * Grund unter dem gesperrten Hauptbutton, je nach Modus: beim Anlegen
   * «erstellen», beim Umbenennen «speichern».
   *
   * @returns Satz nach dem Muster «Du kannst …, sobald …».
   */
  const blockedReason = (): string => {
    return dialogType === ProductDialog.CREATE
      ? TEXT_NAME_CHECK_BLOCKED_REASON("product")
      : TEXT_NAME_CHECK_BLOCKED_REASON_EDIT("product");
  };
  /* ------------------------------------------
  // Change Ereignis Felder
  // ------------------------------------------ */
  const onChangeField = (
    event: React.ChangeEvent<HTMLInputElement>,
    newValue: string | Product | Department | Unit | boolean | null = null,
    action?: string,
    objectId?: string,
  ) => {
    let value: string | Product | Department | Unit | boolean | null;
    let field: string;

    if (event.target.id) {
      field = event.target.id.split("-")[0];
    } else {
      objectId ? (field = objectId) : (field = "");
    }

    switch (field) {
      case "unit_shoppingUnit":
        if (action !== "clear") {
          value = newValue;
        } else {
          value = "";
        }
        field = "shoppingUnit";
        break;
      case "department":
        if (action !== "clear") {
          value = newValue;
        } else {
          value = "";
        }
        break;
      case "name":
        value = event.target.value;
        break;
      case "usable":
        value = event.target.checked;
        break;
      default:
        return;
    }

    setProductPopUpValues({
      ...productPopUpValues,
      [field]: value,
      // Warnung anzeigen, falls der Name geändert wird
      showNameWarning: field === "name",
    });
  };

  const onChangeDietCheckbox = (event: React.ChangeEvent<HTMLInputElement>) => {
    let updatedAllergens = [...productPopUpValues.dietProperties.allergens];

    switch (event.target.id) {
      case "dietProperties.allergens.containsLactose":
        updatedAllergens = event.target.checked
          ? [...updatedAllergens, Allergen.Lactose]
          : updatedAllergens.filter(
              (allergen) => allergen !== Allergen.Lactose,
            );
        break;
      case "dietProperties.allergens.containsGluten":
        updatedAllergens = event.target.checked
          ? [...updatedAllergens, Allergen.Gluten]
          : updatedAllergens.filter((allergen) => allergen !== Allergen.Gluten);
        break;
    }

    setProductPopUpValues({
      ...productPopUpValues,
      dietProperties: {
        ...productPopUpValues.dietProperties,
        allergens: updatedAllergens,
      },
    });
  };

  const onChangeDietRadioButton = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setProductPopUpValues({
      ...productPopUpValues,
      dietProperties: {
        ...productPopUpValues.dietProperties,
        diet: parseInt(event.target.value, 10),
      },
    });
  };

  /* ------------------------------------------
  // PopUp Abbrechen
  // ------------------------------------------ */
  const onCancelClick = () => {
    setProductPopUpValues({
      ...PRODUCT_POP_UP_VALUES_INITIAL_STATE,
    });

    finishAttempt({decision: CreationDecision.CANCELLED});
    handleClose();
  };

  /* ------------------------------------------
  // PopUp Ok - schliessen
  // ------------------------------------------ */
  const onOkClick = () => {
    // Prüfung Abteilung und Name gesetzt
    let hasError = false;
    if (!productPopUpValues.name) {
      setValidation({
        ...validation,
        name: {hasError: true, errorText: TEXT_GIVE_PRODUCT},
      });
      hasError = true;
    }
    if (
      !productPopUpValues.department ||
      !Object.prototype.hasOwnProperty.call(
        productPopUpValues.department,
        "name",
      )
    ) {
      setValidation({
        ...validation,
        department: {
          hasError: true,
          errorText: TEXT_GIVE_DEPARTMENT,
        },
      });
      hasError = true;
    }

    const existingProduct = products.find(
      (product) =>
        product.uid !== productPopUpValues.uid &&
        product.name.toLowerCase() ===
          productPopUpValues.name.toLowerCase().trim(),
    );

    if (
      // Gleicher Name eines anderen Produkts; das Produkt selbst ist oben
      // ausgeschlossen, darum gilt das auch beim Umbenennen
      existingProduct !== undefined
    ) {
      recordHint(
        toLoggedHint(NameHintKind.EXACT_PRODUCT, [existingProduct], "product"),
      );
      // Ein Produkt mit diesem Namen besteht schon. --> Abbruch
      setValidation({
        ...validation,
        name: {
          hasError: true,
          errorText: TEXT_ERROR_PRODUCT_WITH_THIS_NAME_ALREADY_EXISTS,
        },
      });
      hasError = true;
    }
    if (hasError) {
      return;
    }
    switch (dialogType) {
      case ProductDialog.CREATE:
        // Neues Produkt in Supabase einfügen
        database.products
          .insertProduct(
            {
              name: productPopUpValues.name,
              department: {
                uid: productPopUpValues?.department?.uid ?? "",
                name: productPopUpValues?.department?.name ?? "",
              },
              shoppingUnit: productPopUpValues?.shoppingUnit?.key ?? "",
              dietProperties: productPopUpValues.dietProperties,
              usable: true,
              qaChecked: false,
              qaCheckedAt: null,
            },
            authUser,
          )
          .then((result) => {
            // ProductDomain → Product konvertieren fuer den Aufrufer
            const createdProduct: Product = {
              uid: result.uid,
              name: result.name,
              department: {
                uid: result.department?.uid ?? "",
                name: result.department?.name ?? "",
              },
              shoppingUnit: result.shoppingUnit,
              dietProperties: result.dietProperties,
              usable: result.usable,
              qaChecked: false,
              qaCheckedAt: null,
            };
            trackEvent(AnalyticsEvent.PRODUCT_CREATED, {
              role: getAnalyticsRole(authUser),
            });

            finishAttempt({
              decision: CreationDecision.CREATED,
              finalName: productPopUpValues.name,
              resultProductId: result.uid,
              resultName: result.name,
            });

            handleOk(createdProduct);
            setProductPopUpValues({...PRODUCT_POP_UP_VALUES_INITIAL_STATE});
          })
          .catch((error) => {
            if (isUniqueViolationError(error)) {
              // Gleicher Name, inzwischen von jemand anderem angelegt: Die
              // geladene Liste kennt ihn noch nicht, erst die DB lehnt ab
              setValidation((current) => ({
                ...current,
                name: {
                  hasError: true,
                  errorText: TEXT_ITEM_NAME_TAKEN_MEANWHILE("product"),
                },
              }));
              return;
            }
            Sentry.captureException(error, {
              extra: {context: "Produkt anlegen"},
            });
          });
        break;
      case ProductDialog.EDIT: {
        // PopUp Werte aufbereiten fuer aufrufende Komponente
        const editedProduct: Product = {
          uid: productPopUpValues.uid,
          name: productPopUpValues.name,
          department: productPopUpValues.department,
          shoppingUnit: productPopUpValues.shoppingUnit.key,
          usable: productPopUpValues.usable,
          deactivation: productPopUpValues.deactivation,
          dietProperties: {
            diet: productPopUpValues.dietProperties.diet,
            allergens: productPopUpValues.dietProperties.allergens.filter(
              (allergen) =>
                allergen === Allergen.Lactose || allergen === Allergen.Gluten,
            ),
          },
          qaChecked: false,
          qaCheckedAt: null,
        };
        handleOk(editedProduct);
        setProductPopUpValues({...PRODUCT_POP_UP_VALUES_INITIAL_STATE});
        break;
      }
    }
  };

  /* ------------------------------------------
  // Dialog schliessen (via Backdrop/Escape abfangen)
  // ------------------------------------------ */
  const onClose = (_event: object, reason: string) => {
    // Nur Backdrop-Klick blockieren; ESC schliesst den Dialog
    if (reason === "backdropClick") {
      return;
    }
    finishAttempt({decision: CreationDecision.CANCELLED});
    handleClose();
  };

  /* ------------------------------------------
  // Umgang mit Empfehlungen (NameHints)
  // ------------------------------------------ */
  /**
   * Übernimmt ein bestehendes Produkt statt ein neues anzulegen.
   *
   * Sucht das Produkt in `products`, weil der Aufrufer das ganze Produkt
   * (Abteilung, Einheit) braucht, der Vorschlag aber nur ID und Name hat.
   *
   * @param candidate Vorschlag aus den Hinweisen.
   */
  const onUseSuggestion = (candidate: MatchCandidate) => {
    const product = products.find(
      (existingProduct) => existingProduct.uid === candidate.uid,
    );
    if (!product) return;

    finishAttempt({
      decision: CreationDecision.SUGGESTION_TAKEN,
      resultProductId: product.uid,
      resultName: product.name,
    });

    handleChooseExisting(product);
    setProductPopUpValues({...PRODUCT_POP_UP_VALUES_INITIAL_STATE});
  };

  /**
   * Setzt das Namensfeld, z.B. auf den Namen ohne Zubereitung.
   *
   * @param name Neuer Name.
   */
  const onReplaceName = (name: string) => {
    setProductPopUpValues({
      ...productPopUpValues,
      name,
    });
  };

  /**
   * Passt die Produkteigenschaft an die Eigenschaft im Namen an, zum Beispiel
   * «ist Fleisch» → «Vegan» bei «Tofu, vegan». Danach findet die Karte keinen
   * Widerspruch mehr und zeigt wieder den gewöhnlichen Satz.
   *
   * @param property Eigenschaft aus dem Namen.
   */
  const onResolveProperty = (property: NameProperty) => {
    setProductPopUpValues({
      ...productPopUpValues,
      dietProperties: resolvePropertyConflict(
        property,
        productPopUpValues.dietProperties,
      ),
    });
  };

  return (
    <Dialog
      open={dialogOpen}
      onClose={onClose}
      aria-labelledby="dialogAddProduct"
      maxWidth="sm"
    >
      <DialogTitle id="dialogAddProduct">
        {dialogType === ProductDialog.CREATE
          ? TEXT_PRODUCT_ADD
          : TEXT_PRODUCT_EDIT}
      </DialogTitle>

      <DialogContent dividers>
        <DialogContentText>
          {dialogType === ProductDialog.CREATE && TEXT_PRODUCT}
        </DialogContentText>
        {dialogType === ProductDialog.EDIT &&
          productPopUpValues.showNameWarning && (
            <AlertMessage
              severity="warning"
              messageTitle={TEXT_ATTENTION}
              body={
                <React.Fragment>
                  {TEXT_WARNING_PRODUCT_1}
                  <strong>{TEXT_WARNING_PRODUCT_2}</strong>
                  {TEXT_WARNING_PRODUCT_3}
                </React.Fragment>
              }
            />
          )}
        <Grid container spacing={2}>
          <Grid size={12}>
            <TextField
              error={validation.name.hasError}
              margin="dense"
              id="name"
              name="name"
              value={productPopUpValues.name}
              required
              fullWidth
              onChange={onChangeField}
              label={TEXT_PRODUCT}
              type="text"
              helperText={validation.name.errorText}
              autoFocus
            />
            <NameHints
              hints={hints}
              target="product"
              enteredName={productPopUpValues.name}
              isPreparing={isPreparing}
              dietProperties={productPopUpValues.dietProperties}
              onUseSuggestion={isCreating ? onUseSuggestion : undefined}
              onReplaceName={onReplaceName}
              onResolveProperty={onResolveProperty}
            />
          </Grid>
          <Grid size={12}>
            <FormControl fullWidth>
              <DepartmentAutocomplete
                department={productPopUpValues.department}
                departments={departments}
                disabled={false}
                onChange={onChangeField}
              />
            </FormControl>
          </Grid>
          <Grid size={dialogType === ProductDialog.EDIT ? 6 : 12}>
            <FormControl fullWidth>
              <UnitAutocomplete
                componentKey={"shoppingUnit"}
                unitKey={productPopUpValues.shoppingUnit.key}
                units={units}
                onChange={onChangeField}
              />
              <FormHelperText>{TEXT_SHOPPING_UNIT_INFO}</FormHelperText>
            </FormControl>
          </Grid>
          {dialogType === ProductDialog.EDIT && (
            <Grid size={6}>
              <FormControlLabel
                control={
                  <Checkbox
                    id="usable"
                    checked={productPopUpValues.usable}
                    onChange={(event) =>
                      deactivationRequest.toggleUsable(
                        productPopUpValues,
                        event.target.checked,
                      )
                    }
                    name="usable"
                  />
                }
                label={TEXT_USABLE}
              />
            </Grid>
          )}
          <Grid size={{xs: 12, sm: 6}}>
            <FormControl fullWidth>
              <FormLabel component="legend">{TEXT_INTOLERANCES}</FormLabel>
              <FormGroup>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={productPopUpValues.dietProperties?.allergens?.includes(
                        Allergen.Lactose,
                      )}
                      onChange={onChangeDietCheckbox}
                      name="dietProperties.allergens.containsLactose"
                      id="dietProperties.allergens.containsLactose"
                    />
                  }
                  label={TEXT_HAS_LACTOSE}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={productPopUpValues.dietProperties?.allergens?.includes(
                        Allergen.Gluten,
                      )}
                      onChange={onChangeDietCheckbox}
                      name="dietProperties.allergens.containsGluten"
                      id="dietProperties.allergens.containsGluten"
                    />
                  }
                  label={TEXT_HAS_GLUTEN}
                />
              </FormGroup>
            </FormControl>
          </Grid>
          <Grid size={{xs: 12, sm: 6}}>
            <FormControl fullWidth>
              <FormGroup>
                <FormLabel component="legend">
                  {TEXT_PRODUCT_PROPERTY}
                </FormLabel>
                <RadioGroup
                  aria-label="Diät"
                  name={"radioGroup_Diet"}
                  key={"radioGroup_Diet"}
                  value={productPopUpValues.dietProperties.diet}
                  onChange={onChangeDietRadioButton}
                >
                  <FormControlLabel
                    value={Diet.Meat}
                    control={<Radio size="small" />}
                    label={TEXT_IS_MEAT}
                  />
                  <FormControlLabel
                    value={Diet.Vegetarian}
                    control={<Radio size="small" />}
                    label={TEXT_IS_VEGETARIAN}
                  />
                  <FormControlLabel
                    value={Diet.Vegan}
                    control={<Radio size="small" />}
                    label={TEXT_IS_VEGAN}
                  />
                </RadioGroup>
              </FormGroup>
            </FormControl>
          </Grid>
          {dialogType === ProductDialog.CREATE && (
            <Grid size={12}>
              <FormHelperText>{TEXT_INFO_DIET_PROPERTIES}</FormHelperText>
            </Grid>
          )}
        </Grid>
      </DialogContent>
      <DialogActions sx={classes.nameCheckDialogActions}>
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
          {TEXT_CANCEL}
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
        itemUid={productPopUpValues.uid}
        itemName={productPopUpValues.name}
        target="product"
        replacementOptions={products}
        onConfirm={deactivationRequest.confirm}
        onCancel={deactivationRequest.cancel}
      />
    </Dialog>
  );
};

export {DialogProduct};
