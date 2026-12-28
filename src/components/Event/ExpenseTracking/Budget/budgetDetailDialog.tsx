import React, {useState, useEffect} from "react";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import {ResponsiveDialog} from "../../../Shared/dialogs/responsiveDialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import RadioGroup from "@mui/material/RadioGroup";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import MenuItem from "@mui/material/MenuItem";
import FormLabel from "@mui/material/FormLabel";
import ButtonBase from "@mui/material/ButtonBase";
import * as TEXT from "../../../../constants/text";

import {BudgetDomain, BudgetIcon, BudgetType} from "./budget.types";
import {BUDGET_ICON_MAP} from "./budgetIcons";
import {useCustomStyles} from "../../../../constants/styles";
import {
  AVAILABLE_CURRENCIES,
  DEFAULT_CURRENCY,
  parseAmountToCents,
} from "../../../Shared/utils/currencyUtils";

import DeleteIcon from "@mui/icons-material/Delete";
import {useDiscardGuard} from "../../../../hooks/useDiscardGuard";

/**
 * Eingabezustand des Budget-Dialogs. Der Betrag bleibt als Text, damit
 * unvollständige Eingaben («8.», «») im Feld stehen bleiben können; die
 * Umrechnung in Rappen erfolgt erst beim Speichern.
 *
 * @param name - Name des Budgets.
 * @param budgetType - Fixbetrag oder Betrag pro Person und Tag.
 * @param amount - Betrag als Text (Rate bei «pro Person und Tag», sonst Total).
 * @param currency - ISO-Währungscode.
 * @param icon - Gewähltes Icon; `null`, solange noch keines gewählt wurde.
 */
export type BudgetDetailDialogState = {
  name: string;
  budgetType: BudgetType;
  amount: string;
  currency: string;
  icon: BudgetIcon | null;
};
/** Leeres Formular für ein neues Budget. */
const INITIAL_FORM_STATE: BudgetDetailDialogState = {
  name: "",
  budgetType: BudgetType.FIXED_AMOUNT,
  amount: "",
  currency: DEFAULT_CURRENCY,
  icon: null,
};

/**
 * Wandelt ein Budget in den Eingabezustand des Formulars um.
 *
 * @param budget Bestehendes Budget; `null` ergibt ein leeres Formular.
 * @returns Vorbelegter oder leerer Eingabezustand.
 */
const budgetToFormState = (
  budget: BudgetDomain | null,
): BudgetDetailDialogState =>
  budget
    ? {
        name: budget.name,
        budgetType: budget.budgetType,
        amount: budget.amountInCents
          ? (budget.amountInCents / 100).toFixed(2)
          : "",
        currency: budget.currency,
        icon: budget.icon,
      }
    : INITIAL_FORM_STATE;

/**
 * Vergleicht das Formular mit seinen Startwerten, Feld für Feld. Neue Felder
 * sind so automatisch dabei.
 *
 * @param formState Aktuelle Eingaben.
 * @param initialFormState Werte beim Öffnen.
 * @returns `true`, wenn sich mindestens ein Feld unterscheidet.
 */
const hasFormChanged = (
  formState: BudgetDetailDialogState,
  initialFormState: BudgetDetailDialogState,
): boolean => {
  const fields = Object.keys(
    initialFormState,
  ) as (keyof BudgetDetailDialogState)[];
  return fields.some((key) => formState[key] !== initialFormState[key]);
};

/**
 * Props des Budget-Dialogs.
 *
 * @param open - Ob der Dialog sichtbar ist.
 * @param budget - Zu bearbeitendes Budget; `null` = neues Budget anlegen.
 * @param onClose - Wird beim Schliessen aufgerufen.
 * @param onCreate - Wird beim Speichern eines neuen Budgets aufgerufen.
 * @param onEdit - Wird beim Speichern eines bestehenden Budgets aufgerufen.
 * @param onDelete - Wird beim Klick auf «Löschen» aufgerufen (nur im Bearbeiten-Modus).
 */
type BudgetDetailDialogProps = {
  open: boolean;
  budget: BudgetDomain | null;
  onClose: () => void;
  onCreate: (budget: BudgetDetailDialogState) => void;
  onEdit: (
    budgetId: BudgetDomain["id"],
    budget: BudgetDetailDialogState,
  ) => void;
  onDelete: (budget: BudgetDomain) => void;
};

/**
 * Dialog zum Anlegen und Bearbeiten eines Budgets. Ist `budget` gesetzt,
 * werden die Felder vorbelegt und «Löschen» angeboten; sonst ist es ein leeres
 * Anlegen-Formular. Die eigentliche Speicher-/Löschlogik liegt beim Aufrufer
 * (über `onCreate`/`onEdit`/`onDelete`), der Dialog kennt weder Datenbank noch
 * Rückfrage.
 *
 * @param props - Siehe {@link BudgetDetailDialogProps}.
 */
export const BudgetDetailDialog: React.FC<BudgetDetailDialogProps> = ({
  open,
  budget,
  onClose,
  onCreate,
  onEdit,
  onDelete,
}) => {
  const classes = useCustomStyles();
  const [touched, setTouched] = useState(false);
  const [formState, setFormState] = useState<BudgetDetailDialogState>(
    budgetToFormState(budget),
  );

  /* ------------------------------------------
  // Formular beim Öffnen neu befüllen: `useState` liest den Startwert nur
  // beim ersten Rendern, der Dialog bleibt aber dauerhaft gemountet. Ohne
  // diesen Effekt blieben Werte eines früheren Budgets stehen.
  // ------------------------------------------ */
  useEffect(() => {
    if (!open) return;
    setFormState(budgetToFormState(budget));
    setTouched(false);
  }, [open, budget]);
  /* ------------------------------------------
  // Dialog-Handler
  // ------------------------------------------ */
  const handleClose = () => {
    setTouched(false);
    onClose();
  };

  const hasUnsavedChanges = hasFormChanged(
    formState,
    budgetToFormState(budget),
  );
  const {requestClose} = useDiscardGuard({
    hasUnsavedChanges,
    onClose: handleClose,
  });

  /** Validiert die Eingaben und meldet sie je nach Modus an `onEdit`/`onCreate`. */
  const handleSave = () => {
    setTouched(true);
    if (!isValid || formState.icon == null || amountInCents == null) {
      return;
    }

    if (budget?.id) {
      onEdit(budget.id, formState);
    } else {
      onCreate(formState);
    }
    handleClose();
  };

  /** Meldet das Löschen an den Aufrufer, der die Rückfrage übernimmt. */
  const handleDelete = () => {
    if (!budget) return;
    onDelete(budget);
    handleClose();
  };

  const updateField = <K extends keyof BudgetDetailDialogState>(
    field: K,
    value: BudgetDetailDialogState[K],
  ) => {
    setFormState((prev) => ({...prev, [field]: value}));
  };
  /* ------------------------------------------
  // UI Berechnungen
  // ------------------------------------------ */
  const amountInCents = parseAmountToCents(formState.amount);
  const isValid =
    formState.name.trim().length > 0 &&
    amountInCents != null &&
    amountInCents > 0 &&
    formState.icon != null;

  return (
    <ResponsiveDialog
      open={open}
      onClose={requestClose}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>{budget ? TEXT.BUDGET : TEXT.NEW_BUDGET}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          label={TEXT.BUDGET_NAME}
          value={formState.name}
          onChange={(event) => updateField("name", event.target.value)}
          error={touched && formState.name.trim().length === 0}
          helperText={
            touched && formState.name.trim().length === 0
              ? TEXT.PLEASE_PROVIDE_NAME
              : undefined
          }
          sx={classes.formControl}
          margin="normal"
        />
        <FormLabel>{TEXT.BUDGET_TYPE}</FormLabel>

        <RadioGroup
          value={formState.budgetType}
          onChange={(event) =>
            updateField("budgetType", event.target.value as BudgetType)
          }
        >
          <FormControlLabel
            value={BudgetType.FIXED_AMOUNT}
            control={<Radio />}
            label={TEXT.BUDGET_TYPE_FIXED_AMOUNT}
          />
          <FormControlLabel
            value={BudgetType.PER_PERSON_PER_DAY}
            control={<Radio />}
            label={TEXT.BUDGET_TYPE_PER_PERSON_PER_DAY}
          />
        </RadioGroup>

        <Box sx={classes.budgetFormAmountRow}>
          <TextField
            label={TEXT.AMOUNT}
            value={formState.amount}
            onChange={(event) => updateField("amount", event.target.value)}
            error={touched && (amountInCents == null || amountInCents <= 0)}
            helperText={
              touched && (amountInCents == null || amountInCents <= 0)
                ? TEXT.PLEASE_PROVIDE_AMOUNT
                : undefined
            }
            margin="normal"
            fullWidth
            slotProps={{htmlInput: {inputMode: "decimal"}}}
          />
          <TextField
            select
            label={TEXT.CURRENCY}
            value={formState.currency}
            onChange={(event) => updateField("currency", event.target.value)}
            margin="normal"
            sx={classes.budgetFormCurrencySelect}
          >
            {AVAILABLE_CURRENCIES.map((currencyOption) => (
              <MenuItem key={currencyOption} value={currencyOption}>
                {currencyOption}
              </MenuItem>
            ))}
          </TextField>
        </Box>

        <Typography variant="body2" sx={classes.formControl}>
          {TEXT.BUDGET_ICON}
        </Typography>
        <Box sx={classes.budgetIconPickerGrid}>
          {Object.values(BudgetIcon).map((iconOption) => {
            const IconComponent = BUDGET_ICON_MAP[iconOption];
            return (
              <ButtonBase
                key={iconOption}
                onClick={() => updateField("icon", iconOption)}
                sx={
                  formState.icon === iconOption
                    ? classes.budgetIconPickerButtonSelected
                    : classes.budgetIconPickerButton
                }
                aria-label={iconOption}
                aria-pressed={formState.icon === iconOption}
              >
                <IconComponent fontSize="small" />
              </ButtonBase>
            );
          })}
        </Box>
        {touched && formState.icon == null && (
          <Typography variant="caption" color="error">
            {TEXT.PLEASE_PROVIDE_ICON}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        {budget && (
          <React.Fragment>
            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteIcon />}
              onClick={handleDelete}
            >
              {TEXT.DELETE}
            </Button>
            <Box sx={{flex: 1}} />
          </React.Fragment>
        )}

        <Button variant="outlined" onClick={requestClose}>
          {TEXT.CANCEL}
        </Button>
        <Button variant="contained" onClick={handleSave}>
          {TEXT.SAVE}
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
};
