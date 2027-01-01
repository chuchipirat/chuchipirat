import React, {useState} from "react";

import {NEW_EXPENSE as TEXT_NEW_EXPENSE} from "../../../../constants/text/expenseTracking";

import {
  CANCEL as TEXT_CANCEL,
  SAVE as TEXT_SAVE,
  AMOUNT as TEXT_AMOUNT,
  EXPENSE as TEXT_EXPENSE,
  DATE as TEXT_DATE,
  PLEASE_PROVIDE_AMOUNT as TEXT_PLEASE_PROVIDE_AMOUNT,
  CURRENCY as TEXT_CURRENCY,
  LABEL as TEXT_LABEL,
  PLEASE_PROVIDE_LABEL as TEXT_PLEASE_PROVIDE_LABEL,
  PLEASE_PROVIDE_BUDGET as TEXT_PLEASE_PROVIDE_BUDGET,
  PLACEHOLDER_LABEL as TEXT_PLACEHOLDER_LABEL,
  BUDGET as TEXT_BUDGET,
  COMMENT as TEXT_COMMENT,
  OPTIONAL as TEXT_OPTIONAL,
  PLEASE_PROVIDE_CURRENCY as TEXT_PLEASE_PROVIDE_CURRENCY,
  PLEASE_PROVIDE_DATE as TEXT_PLEASE_PROVIDE_DATE,
  DELETE as TEXT_DELETE,
  NAME as TEXT_NAME,
  PAYEE as TEXT_PAYEE,
  PAYEE_EXISTING_USER as TEXT_PAYEE_EXISTING_USER,
  PLEASE_PROVIDE_PAYEE as TEXT_PLEASE_PROVIDE_PAYEE,
  PAYEE_NEW_PERSON as TEXT_PAYEE_NEW_PERSON,
  PLEASE_PROVIDE_PAYEE_NAME as TEXT_PLEASE_PROVIDE_PAYEE_NAME,
  PAYEE_NO_REFUND_NEEDED as TEXT_PAYEE_NO_REFUND_NEEDED,
  FORMER_EVENT_COOK as TEXT_FORMER_EVENT_COOK,
  DROP_ATTACHMENT_HINT as TEXT_DROP_ATTACHMENT_HINT,
  ATTACHMENT_RETENTION_HINT as TEXT_ATTACHMENT_RETENTION_HINT,
  ATTACHMENT_DELETED_NEXT_NIGHT as TEXT_ATTACHMENT_DELETED_NEXT_NIGHT,
  EXPENSE_RECEIPT as TEXT_EXPENSE_RECEIPT,
  REMOVE_EXPENSE_RECEIPT as TEXT_REMOVE_EXPENSE_RECEIPT,
  ATTACHMENT_INVALID_TYPE as TEXT_ATTACHMENT_INVALID_TYPE,
  ATTACHMENT_TOO_LARGE as TEXT_ATTACHMENT_TOO_LARGE,
  SHOW_EXPENSE_RECEIPT as TEXT_SHOW_EXPENSE_RECEIPT,
  UNDO_REMOVE_EXPENSE_RECEIPT as TEXT_UNDO_REMOVE_EXPENSE_RECEIPT,
  EXPENSE_RECEIPT_OPEN_FAILED as TEXT_EXPENSE_RECEIPT_OPEN_FAILED,
  EXPENSE_RECEIPT_OPEN_LINK as TEXT_EXPENSE_RECEIPT_OPEN_LINK,
  EXPENSE_RECEIPT_TAB_BLOCKED as TEXT_EXPENSE_RECEIPT_TAB_BLOCKED,
} from "../../../../constants/text";

import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Box from "@mui/material/Box";
import FormLabel from "@mui/material/FormLabel";
import RadioGroup from "@mui/material/RadioGroup";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import useMediaQuery from "@mui/material/useMediaQuery";
import Link from "@mui/material/Link";
import {useTheme} from "@mui/material/styles";

import DeleteIcon from "@mui/icons-material/Delete";
import {
  ExpenseDomain,
  ExpensePayeeType,
  ACCEPTED_ATTACHMENT_TYPES,
  MAX_ATTACHMENT_SIZE_BYTES,
} from "./expense.types";

import {
  AVAILABLE_CURRENCIES,
  parseAmountToCents,
} from "../../../Shared/utils/currencyUtils";
import {DatePicker} from "@mui/x-date-pickers";
import {useCustomStyles} from "../../../../constants/styles";
import dayjs, {Dayjs} from "dayjs";
import {BudgetDomain} from "../Budget/budget.types";
import {Cook} from "../../Event/event.class";
import CloudUploadOutlined from "@mui/icons-material/CloudUploadOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import OpenInNewOutlined from "@mui/icons-material/OpenInNewOutlined";
import UndoOutlined from "@mui/icons-material/UndoOutlined";

/**
 * Props des Ausgaben-Dialogs.
 *
 * @param open - Ob der Dialog sichtbar ist.
 * @param expense - Zu bearbeitende Ausgabe; `null` = neue Ausgabe anlegen.
 * @param budgets - Budgets des Events, für die Budget-Auswahl.
 * @param defaultBudgetId - Vorbelegung der Budget-Auswahl im Anlegen-Modus
 *   (zuletzt verwendetes Budget, sonst `null`); bei genau einem Budget wird
 *   stattdessen immer dieses eine vorausgewählt.
 * @param cooks - Köch*innen des Events, für die Auswahl der bezahlenden Person.
 * @param authUserId - User-ID der angemeldeten Person; wird bei einer neuen
 *   Ausgabe als bezahlende Person vorgeschlagen.
 * @param onClose - Wird beim Schliessen aufgerufen.
 * @param onCreate - Wird beim Speichern einer neuen Ausgabe aufgerufen.
 * @param onEdit - Wird beim Speichern einer bestehenden Ausgabe aufgerufen.
 * @param onDelete - Wird beim Klick auf «Löschen» aufgerufen (nur im Bearbeiten-Modus).
 * @param handleOpenAttachment - Öffnet den bestehenden Beleg; liefert einen
 *   Link, wenn der Browser den neuen Tab blockiert.
 * @param isReceiptRetentionOver - Frist vorbei: Der Dialog weist darauf hin,
 *   dass ein neuer Beleg in der nächsten Nacht gelöscht wird.
 */
interface ExpenseDetailDialogProps {
  open: boolean;
  expense: ExpenseDomain | null;
  budgets: BudgetDomain[];
  defaultBudgetId: string | null;
  cooks: Cook[];
  authUserId?: string;
  onClose: () => void;
  onCreate: (budget: ExpenseDetailDialogState) => void;
  onEdit: (expenseId: string, expense: ExpenseDetailDialogState) => void;
  onDelete: (expense: ExpenseDomain) => void;
  handleOpenAttachment?: (attachmentPath: string) => Promise<string | null>;
  /** Frist vorbei: Ein neuer Beleg wird in der nächsten Nacht gelöscht. */
  isReceiptRetentionOver?: boolean;
}

/**
 * Eingabezustand des Ausgaben-Dialogs. Betrag bleibt als Text (wie beim
 * Budget-Dialog), damit unvollständige Eingaben stehen bleiben können; die
 * Umrechnung in Rappen erfolgt erst beim Speichern. Datum als `Dayjs`, weil
 * `DatePicker` keine native `Date` liefert.
 *
 * @param label - Bezeichnung der Ausgabe.
 * @param amount - Betrag als Text.
 * @param currency - ISO-Währungscode.
 * @param budgetId - ID des gewählten Budgets.
 * @param date - Datum der Ausgabe; `null`, solange keines gewählt wurde.
 * @param comment - Optionaler Kommentar (leerer Text statt `null` im Formular).
 * @param payeeType - Bezahl Option siehe {@link ExpensePayeeType}
 * @param payeeUserId - User-ID der bezahlenden Person (wenn payeeType == `existing_user`)
 * @param payeeName - Name der bezahlenden Person (wenn payeeType == `new_person`)
 * @param attachmentFile - neu ausgewählte, noch nicht hochgeladene Datei
 * @param removeAttachment - true = bestehenden Beleg beim Speichern entfernen
 */
export type ExpenseDetailDialogState = {
  label: string;
  amount: string;
  currency: string;
  budgetId: string;
  date: Dayjs | null;
  comment: string;
  payeeType: ExpensePayeeType;
  payeeUserId: string | null;
  payeeName: string;
  attachmentFile: File | null;
  attachmentPath: string | null;
  removeAttachment: boolean; // true = bestehenden Beleg beim Speichern entfernen
};

/** Leeres Formular für ein neues Budget. */
const INITIAL_FORM_STATE: ExpenseDetailDialogState = {
  label: "",
  amount: "",
  currency: "",
  budgetId: "",
  date: null,
  comment: "",
  payeeType: ExpensePayeeType.NO_REFUND_NEEDED,
  payeeUserId: null,
  payeeName: "",
  attachmentFile: null,
  attachmentPath: null,
  removeAttachment: false,
};

/**
 * Bestimmt, welche Person beim Wechsel auf «Bestehende Person» vorausgewählt ist.
 *
 * @param cooks - Köch*innen des Events.
 * @param suggestedUserId - User-ID, die vorgeschlagen werden soll;
 *   `undefined` = kein Vorschlag.
 * @returns User-ID der vorausgewählten Person oder `null`, wenn die Auswahl
 *   offen bleibt.
 * @example
 * getDefaultPayeeUserId(event.cooks, authUser.uid)
 */
const getDefaultPayeeUserId = (
  cooks: Cook[],
  suggestedUserId: string | undefined,
): string | null => {
  // Wer nicht (mehr) zum Event gehört, steht nicht in der Auswahl
  const suggestedCook = cooks.find((cook) => cook.uid === suggestedUserId);
  if (suggestedCook) return suggestedCook.uid;
  // Bei nur einer Person gibt es nichts zu wählen
  return cooks.length === 1 ? cooks[0].uid : null;
};

/**
 * Dialog zum Anlegen und Bearbeiten einer Ausgabe. Ist `expense` gesetzt,
 * werden die Felder vorbelegt und «Löschen» angeboten; sonst ist es ein
 * leeres Anlegen-Formular (Budget-Auswahl vorbelegt mit `defaultBudgetId`
 * bzw. dem einzigen Budget, falls nur eines existiert). Die eigentliche
 * Speicher-/Löschlogik liegt beim Aufrufer (über `onCreate`/`onEdit`/
 * `onDelete`), der Dialog kennt weder Datenbank noch Rückfrage.
 *
 * @param props - Siehe {@link ExpenseDetailDialogProps}.
 */
export const ExpenseDetailDialog: React.FC<ExpenseDetailDialogProps> = ({
  open,
  expense,
  budgets,
  defaultBudgetId,
  cooks,
  authUserId,
  onCreate,
  onClose,
  onEdit,
  onDelete,
  handleOpenAttachment,
  isReceiptRetentionOver = false,
}) => {
  const preselectedBudgetId =
    budgets.length === 1 ? budgets[0].id : (defaultBudgetId ?? "");

  // Form-State erstellen
  const expenseToFormState = (
    expense: ExpenseDomain | null,
  ): ExpenseDetailDialogState =>
    expense
      ? {
          label: expense.label,
          amount: expense.amountInCents
            ? (expense.amountInCents / 100).toFixed(2)
            : "",
          currency: expense.currency,
          budgetId: expense.budgetId,
          date: dayjs(expense.date),
          comment: expense.comment ?? "",
          payeeType: expense.payeeType,
          payeeUserId: expense.payeeUserId,
          payeeName: expense.payeeName ?? "",
          attachmentFile: null,
          attachmentPath: expense.attachmentPath ?? null,
          removeAttachment: false,
        }
      : {
          ...INITIAL_FORM_STATE,
          date: dayjs(),
          // Wenn nur 1 Budget zur Auswahl, dieses vorauswählen
          budgetId: preselectedBudgetId,
          // Wenn das Budget in Euro läuft, auf Euro umstellen
          currency:
            budgets.find((budget) => budget.id === preselectedBudgetId)
              ?.currency ?? "",
        };
  const classes = useCustomStyles();
  // Auf kleinen Bildschirmen im Vollbild: mehr Platz für das Formular, und
  // die Tastatur verdeckt nicht den halben Dialog (Muster wie
  // userPaymentDetailsDialog.tsx)
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const [touched, setTouched] = React.useState(false);
  const [formState, setFormState] = useState<ExpenseDetailDialogState>(
    expenseToFormState(expense),
  );
  const [isDraggingOver, setIsDraggingOver] = React.useState(false);
  const [attachmentError, setAttachmentError] = React.useState<string | null>(
    null,
  );
  const [receiptFallbackUrl, setReceiptFallbackUrl] = React.useState<
    string | null
  >(null);

  /* ------------------------------------------
  /**
   * Öffnet den bestehenden Beleg. Blockiert der Browser den Tab, erscheint ein
   * echter Link. Ein Fehler erscheint hier im Dialog, weil ein Hinweis auf der
   * Seite dahinter nicht sichtbar wäre.
   *
   * @param attachmentPath - Beleg-Pfad der Ausgabe.
   */
  // Ist die Frist vorbei, löscht der Job einen neuen Beleg in der Nacht; er
  // lässt sich aber noch für die Abrechnung nutzen
  const retentionHint = isReceiptRetentionOver
    ? TEXT_ATTACHMENT_DELETED_NEXT_NIGHT
    : TEXT_ATTACHMENT_RETENTION_HINT;

  const handleOpenReceipt = async (attachmentPath: string) => {
    setAttachmentError(null);
    setReceiptFallbackUrl(null);
    try {
      setReceiptFallbackUrl(
        (await handleOpenAttachment?.(attachmentPath)) ?? null,
      );
    } catch {
      setAttachmentError(TEXT_EXPENSE_RECEIPT_OPEN_FAILED);
    }
  };

  // Formular beim Öffnen neu befüllen: `useState` liest den Startwert nur
  // beim ersten Rendern, der Dialog bleibt aber dauerhaft gemountet. Ohne
  // diesen Effekt blieben Werte eines früheren Budgets stehen.
  // ------------------------------------------ */
  React.useEffect(() => {
    if (!open) return;
    setFormState(expenseToFormState(expense));
    setTouched(false);
    setAttachmentError(null);
    setReceiptFallbackUrl(null);
  }, [open, expense]);

  /* ------------------------------------------
  // Dialog-Handler
  // ------------------------------------------ */
  const handleClose = () => {
    setTouched(false);
    onClose();
  };
  /** Validiert die Eingaben und meldet sie je nach Modus an `onEdit`/`onCreate`. */
  const handleSave = () => {
    setTouched(true);
    if (!isValid || amountInCents == null) {
      return;
    }

    if (expense?.id) {
      onEdit(expense.id, formState);
    } else {
      onCreate(formState);
    }
    handleClose();
  };
  /** Meldet das Löschen an den Aufrufer, der die Rückfrage übernimmt. */
  const handleDelete = () => {
    if (!expense) return;
    onDelete(expense);
    handleClose();
  };
  const updateField = <K extends keyof ExpenseDetailDialogState>(
    field: K,
    value: ExpenseDetailDialogState[K],
  ) => {
    setFormState((prev) => ({...prev, [field]: value}));
  };
  /* ------------------------------------------
  // File-Handler
  // ------------------------------------------ */
  const handleFileSelected = (file: File | null) => {
    if (!file) return;

    if (!ACCEPTED_ATTACHMENT_TYPES.includes(file.type)) {
      setAttachmentError(TEXT_ATTACHMENT_INVALID_TYPE);
      return;
    }
    if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
      setAttachmentError(TEXT_ATTACHMENT_TOO_LARGE);
      return;
    }

    setAttachmentError(null);
    // Typ-/Grössenprüfung hier (siehe unten), bei Fehler touched-Fehlertext setzen statt speichern.
    setFormState((prev) => ({
      ...prev,
      attachmentFile: file,
      removeAttachment: false,
    }));
  };
  /**
   * Entfernt den Beleg. Eine noch nicht gespeicherte, frisch gewählte Datei
   * wird direkt verworfen (kein Speichern nötig, deshalb auch kein
   * "Rückgängig" dafür) — ein bereits gespeicherter Beleg wird nur zum
   * Entfernen markiert und erst beim Speichern tatsächlich gelöscht, bis
   * dahin per "Rückgängig" rücknehmbar.
   */
  const handleRemoveAttachment = () => {
    if (formState.attachmentFile) {
      setFormState((prev) => ({...prev, attachmentFile: null}));
    } else {
      updateField("removeAttachment", true);
    }
  };
  const currentFilename =
    formState.attachmentFile?.name ?? expense?.attachmentOriginalFilename;

  /* ------------------------------------------
  // UI Berechnungen
  // ------------------------------------------ */
  const amountInCents = parseAmountToCents(formState.amount);
  const isDateValid = formState.date != null && formState.date.isValid();
  const isPayeeValid =
    formState.payeeType === ExpensePayeeType.EXISTING_USER
      ? !!formState.payeeUserId
      : formState.payeeType === ExpensePayeeType.NEW_PERSON
        ? formState.payeeName.trim().length > 0
        : true; // no_refund_needed braucht keine weitere Angabe

  const isValid =
    isDateValid &&
    formState.label.trim().length > 0 &&
    amountInCents != null &&
    amountInCents > 0 &&
    formState.date &&
    formState.currency &&
    formState.budgetId &&
    isPayeeValid;

  const payeeOptions =
    formState.payeeType === ExpensePayeeType.EXISTING_USER &&
    formState.payeeUserId &&
    !cooks.some((cook) => cook.uid === formState.payeeUserId)
      ? [
          ...cooks,
          {
            uid: formState.payeeUserId,
            displayName: TEXT_FORMER_EVENT_COOK,
          } as Cook,
        ]
      : cooks;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
    >
      <DialogTitle>{expense ? TEXT_EXPENSE : TEXT_NEW_EXPENSE}</DialogTitle>

      <DialogContent>
        <Box sx={classes.expenseFormAmountRow}>
          <DatePicker
            label={TEXT_DATE}
            format="DD.MM.YYYY"
            value={formState.date}
            onChange={(newValue) => updateField("date", newValue)}
            slotProps={{
              textField: {
                margin: "normal",
                sx: classes.expenseFormDateField,
                error: touched && !isDateValid,
                helperText:
                  touched && !isDateValid
                    ? TEXT_PLEASE_PROVIDE_DATE
                    : undefined,
              },
            }}
          />
          <TextField
            label={TEXT_AMOUNT}
            value={formState?.amount}
            onChange={(event) => updateField("amount", event.target.value)}
            error={touched && (amountInCents == null || amountInCents <= 0)}
            helperText={
              touched && (amountInCents == null || amountInCents <= 0)
                ? TEXT_PLEASE_PROVIDE_AMOUNT
                : undefined
            }
            margin="normal"
            fullWidth
            slotProps={{htmlInput: {inputMode: "decimal"}}}
            sx={classes.expenseFormAmountField}
          />
          <TextField
            select
            label={TEXT_CURRENCY}
            value={formState.currency}
            onChange={(event) => updateField("currency", event.target.value)}
            error={touched && !formState.currency}
            helperText={
              touched && !formState.currency
                ? TEXT_PLEASE_PROVIDE_CURRENCY
                : undefined
            }
            margin="normal"
            sx={classes.expenseFormCurrencySelect}
          >
            {AVAILABLE_CURRENCIES.map((currencyOption) => (
              <MenuItem key={currencyOption} value={currencyOption}>
                {currencyOption}
              </MenuItem>
            ))}
          </TextField>
        </Box>
        <TextField
          fullWidth
          label={TEXT_LABEL}
          value={formState.label}
          onChange={(event) => updateField("label", event.target.value)}
          error={touched && formState.label.trim().length === 0}
          helperText={
            touched && formState.label.trim().length === 0
              ? TEXT_PLEASE_PROVIDE_LABEL
              : undefined
          }
          sx={classes.formControl}
          margin="normal"
          placeholder={TEXT_PLACEHOLDER_LABEL}
        />
        <TextField
          select
          label={TEXT_BUDGET}
          value={formState.budgetId}
          onChange={(event) => updateField("budgetId", event.target.value)}
          error={touched && !formState.budgetId}
          helperText={
            touched && !formState.budgetId
              ? TEXT_PLEASE_PROVIDE_BUDGET
              : undefined
          }
          margin="normal"
          fullWidth
          sx={classes.expenseFormCurrencySelect}
        >
          {budgets.map((budget) => (
            <MenuItem key={budget.id} value={budget.id}>
              {budget.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          multiline
          label={`${TEXT_COMMENT} (${TEXT_OPTIONAL})`}
          value={formState.comment}
          onChange={(event) => updateField("comment", event.target.value)}
          margin="normal"
          rows={3}
          fullWidth
        />
        <FormLabel sx={{mt: 2, display: "block"}}>{TEXT_PAYEE}</FormLabel>
        <RadioGroup
          value={formState.payeeType}
          onChange={(event) => {
            const payeeType = event.target.value as ExpensePayeeType;
            // Beim Typ-Wechsel die jeweils andere Auswahl zurücksetzen — sonst bliebe
            // z.B. eine payeeUserId stehen, obwohl "Neue Person" gewählt wurde, und
            // der CHECK-Constraint der DB würde das Speichern ablehnen.
            setFormState((prev) => ({
              ...prev,
              payeeType,
              payeeUserId:
                payeeType === ExpensePayeeType.EXISTING_USER
                  ? // Nur bei einer neuen Ausgabe die eigene Person vorschlagen:
                    // Beim Bearbeiten hat vielleicht jemand anderes bezahlt
                    (prev.payeeUserId ??
                    getDefaultPayeeUserId(
                      cooks,
                      expense ? undefined : authUserId,
                    ))
                  : null,
              payeeName:
                payeeType === ExpensePayeeType.NEW_PERSON ? prev.payeeName : "",
            }));
          }}
        >
          <Box sx={classes.payeeOptionCard}>
            <FormControlLabel
              value={ExpensePayeeType.EXISTING_USER}
              control={<Radio />}
              label={TEXT_PAYEE_EXISTING_USER}
            />
            {formState.payeeType === ExpensePayeeType.EXISTING_USER && (
              <TextField
                select
                fullWidth
                label={TEXT_NAME}
                value={formState.payeeUserId ?? ""}
                onChange={(event) =>
                  updateField("payeeUserId", event.target.value)
                }
                error={touched && !formState.payeeUserId}
                helperText={
                  touched && !formState.payeeUserId
                    ? TEXT_PLEASE_PROVIDE_PAYEE
                    : undefined
                }
                margin="normal"
                sx={{mt: 1}}
              >
                {payeeOptions.map((cook) => (
                  <MenuItem
                    key={cook.uid}
                    value={cook.uid}
                    disabled={!cooks.some((c) => c.uid === cook.uid)}
                  >
                    {cook.displayName}
                  </MenuItem>
                ))}
              </TextField>
            )}
          </Box>

          <Box sx={classes.payeeOptionCard}>
            <FormControlLabel
              value={ExpensePayeeType.NEW_PERSON}
              control={<Radio />}
              label={TEXT_PAYEE_NEW_PERSON}
            />
            {formState.payeeType === ExpensePayeeType.NEW_PERSON && (
              <TextField
                fullWidth
                label={TEXT_NAME}
                value={formState.payeeName}
                onChange={(event) =>
                  updateField("payeeName", event.target.value)
                }
                error={touched && formState.payeeName.trim().length === 0}
                helperText={
                  touched && formState.payeeName.trim().length === 0
                    ? TEXT_PLEASE_PROVIDE_PAYEE_NAME
                    : undefined
                }
                margin="normal"
                sx={{mt: 1}}
              />
            )}
          </Box>

          <Box sx={classes.payeeOptionCard}>
            <FormControlLabel
              value={ExpensePayeeType.NO_REFUND_NEEDED}
              control={<Radio />}
              label={TEXT_PAYEE_NO_REFUND_NEEDED}
            />
          </Box>
        </RadioGroup>
        <Box sx={{mt: 2}}>
          <FormLabel>{TEXT_EXPENSE_RECEIPT}</FormLabel>

          {currentFilename && (
            <Box sx={classes.attachmentRow}>
              <Typography
                noWrap
                title={currentFilename}
                sx={[
                  classes.attachmentFileName,
                  formState.removeAttachment &&
                    classes.attachmentFileNameRemoved,
                ]}
              >
                {currentFilename}
              </Typography>

              {formState.removeAttachment ? (
                <Button
                  size="small"
                  startIcon={<UndoOutlined />}
                  onClick={() => updateField("removeAttachment", false)}
                >
                  {TEXT_UNDO_REMOVE_EXPENSE_RECEIPT}
                </Button>
              ) : (
                <Box sx={classes.attachmentActions}>
                  {formState.attachmentPath && handleOpenAttachment && (
                    <Tooltip title={TEXT_SHOW_EXPENSE_RECEIPT}>
                      <IconButton
                        size="small"
                        aria-label={TEXT_SHOW_EXPENSE_RECEIPT}
                        onClick={() =>
                          handleOpenReceipt(formState.attachmentPath as string)
                        }
                      >
                        <OpenInNewOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  <Tooltip title={TEXT_REMOVE_EXPENSE_RECEIPT}>
                    <IconButton
                      size="small"
                      onClick={handleRemoveAttachment}
                      aria-label={TEXT_REMOVE_EXPENSE_RECEIPT}
                    >
                      <DeleteOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              )}
            </Box>
          )}

          {(!currentFilename || formState.removeAttachment) && (
            // Dropzone — auch sichtbar, wenn ein bestehender Beleg zum
            // Entfernen markiert ist: ein direkt hier abgelegter Ersatz hebt
            // die Markierung wieder auf (handleFileSelected setzt
            // removeAttachment zurück auf false).
            <Box
              component="label"
              sx={[
                classes.attachmentDropzone,
                isDraggingOver && classes.attachmentDropzoneActive,
              ]}
              onDragOver={(event) => {
                event.preventDefault(); // nötig, sonst feuert onDrop nie (Browser-Standard)
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={(event) => {
                event.preventDefault();
                setIsDraggingOver(false);
                handleFileSelected(event.dataTransfer.files?.[0] ?? null);
              }}
            >
              <CloudUploadOutlined />
              <Typography>{TEXT_DROP_ATTACHMENT_HINT}</Typography>
              <Typography
                variant="caption"
                sx={{
                  color: "text.secondary",
                }}
              >
                {retentionHint}
              </Typography>
              <input
                type="file"
                hidden
                accept={ACCEPTED_ATTACHMENT_TYPES.join(",")}
                onChange={(event) =>
                  handleFileSelected(event.target.files?.[0] ?? null)
                }
              />
            </Box>
          )}

          {currentFilename && !formState.removeAttachment && (
            <Typography
              variant="caption"
              sx={{
                color: "text.secondary",
              }}
            >
              {retentionHint}
            </Typography>
          )}

          {receiptFallbackUrl && !formState.removeAttachment && (
            <Typography variant="caption" component="p">
              {TEXT_EXPENSE_RECEIPT_TAB_BLOCKED}{" "}
              <Link
                href={receiptFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {TEXT_EXPENSE_RECEIPT_OPEN_LINK}
              </Link>
            </Typography>
          )}

          {attachmentError && (
            <Typography variant="caption" color="error" component="p">
              {attachmentError}
            </Typography>
          )}
        </Box>
      </DialogContent>
      <DialogActions sx={{mt: 2}}>
        {expense && (
          <React.Fragment>
            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteIcon />}
              onClick={handleDelete}
            >
              {TEXT_DELETE}
            </Button>
            <Box sx={{flex: 1}} />{" "}
          </React.Fragment>
        )}

        <Button variant="outlined" onClick={handleClose}>
          {TEXT_CANCEL}
        </Button>
        <Button variant="contained" onClick={handleSave}>
          {TEXT_SAVE}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
