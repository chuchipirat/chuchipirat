import Card from "@mui/material/Card";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";

import {
  EDIT_BUDGET as TEXT_EDIT_BUDGET,
  BUDGET_PER_PERSON_PER_DAY as TEXT_BUDGET_PER_PERSON_PER_DAY,
  BUDGET_TYPE_FIXED_AMOUNT as TEXT_BUDGET_TYPE_FIXED_AMOUNT,
  BUDGET_TARGET_AMOUNT as TEXT_BUDGET_TARGET_AMOUNT,
  BUDGET_TARGET_AMOUNT_MISSING as TEXT_BUDGET_TARGET_AMOUNT_MISSING,
  NEW_BUDGET as TEXT_NEW_BUDGET,
  SPENT_AMOUNT as TEXT_SPENT_AMOUNT,
  OF_LIMIT as TEXT_OF_LIMIT,
  PROJECTION_TILL_EVENT_END as TEXT_PROJECTION_TILL_EVENT_END,
  PROJECTION_DAY_X_OF_Y as TEXT_PROJECTION_DAY_X_OF_Y,
  PROJECTION_ABOVE_BUDGET as TEXT_PROJECTION_ABOVE_BUDGET,
} from "../../../../constants/text/expenseTracking";
import EditOutlined from "@mui/icons-material/EditOutlined";
import AddOutlined from "@mui/icons-material/AddOutlined";
import TrendingUpOutlined from "@mui/icons-material/TrendingUpOutlined";

import {formatAmountFromCents} from "../../../Shared/utils/currencyUtils";
import {useCustomStyles} from "../../../../constants/styles";

import {BudgetWithProgress, BudgetType} from "./budget.types";
import {BUDGET_ICON_MAP} from "./budgetIcons";

/** Props für die Budget-Karte. */
interface BudgetCardProps {
  budgetWithProgress: BudgetWithProgress;
  isHighlighted: boolean;
  /** Ohne Handler kein Knopf zum Bearbeiten, z.B. in der Vorschau. */
  handleEditClick?: (budgetId: string) => void;
}

/**
 * Karte eines Budgets: Name, Icon, Typ, Fortschrittsbalken und Beträge.
 * Der Balken wird bei 85 % gelb und ab 100 % rot.
 *
 * @param props - Siehe {@link BudgetCardProps}.
 */
export const BudgetCard = ({
  budgetWithProgress,
  isHighlighted,
  handleEditClick,
}: BudgetCardProps) => {
  const classes = useCustomStyles();

  const BudgetIconComponent = BUDGET_ICON_MAP[budgetWithProgress.budget.icon];

  /** Farbe des Fortschrittsbalkens je nach Ausschöpfung des Budgets. */
  const getProgressColor = (
    percentage: number,
  ): "success" | "warning" | "error" => {
    if (percentage >= 100) return "error";
    if (percentage >= 85) return "warning";
    return "success";
  };

  const isPerPersonPerDay =
    budgetWithProgress.budget.budgetType === BudgetType.PER_PERSON_PER_DAY;

  const chipLabel = isPerPersonPerDay
    ? TEXT_BUDGET_PER_PERSON_PER_DAY(
        budgetWithProgress.budget.amountInCents,
        budgetWithProgress.budget.currency,
      )
    : budgetWithProgress.budget.amountInCents
      ? `${TEXT_BUDGET_TYPE_FIXED_AMOUNT}: ${formatAmountFromCents(budgetWithProgress.budget.amountInCents, budgetWithProgress.budget.currency)}`
      : TEXT_BUDGET_TYPE_FIXED_AMOUNT;

  const isProjectedOverBudget =
    budgetWithProgress.projection !== null &&
    budgetWithProgress.targetAmountInCents > 0 &&
    budgetWithProgress.projection.projectedAmountInCents >
      budgetWithProgress.targetAmountInCents;

  return (
    <Card
      sx={[classes.budgetCard, isHighlighted && classes.remoteChangeGlow]}
      elevation={0}
      data-testid={budgetWithProgress.budget.id}
    >
      <Box sx={classes.budgetCardHeader}>
        <Box sx={classes.budgetCardTitleGroup}>
          <BudgetIconComponent fontSize="small" />
          <Typography variant="subtitle1" sx={classes.budgetCardTitle}>
            {budgetWithProgress.budget.name}
          </Typography>
        </Box>
        {handleEditClick && (
          <IconButton
            size="small"
            aria-label={TEXT_EDIT_BUDGET}
            onClick={() => handleEditClick(budgetWithProgress.budget.id)}
          >
            <EditOutlined fontSize="small" />
          </IconButton>
        )}
      </Box>

      <Chip
        size="small"
        label={chipLabel}
        sx={
          isPerPersonPerDay
            ? classes.budgetChipVariable
            : classes.budgetChipFixed
        }
      />

      <LinearProgress
        variant="determinate"
        value={Math.min(budgetWithProgress.percentage, 100)}
        color={getProgressColor(budgetWithProgress.percentage)}
        sx={classes.budgetProgressBar}
      />

      <Box sx={classes.budgetAmountRow}>
        <Typography
          variant="body2"
          sx={
            budgetWithProgress.percentage >= 100
              ? classes.budgetAmountOver
              : classes.budgetAmountNormal
          }
        >
          {TEXT_SPENT_AMOUNT(
            budgetWithProgress.spentAmountInCents,
            budgetWithProgress.budget.currency,
          )}
        </Typography>
        <Typography variant="body2" sx={classes.budgetAmountSecondary}>
          {TEXT_OF_LIMIT(
            budgetWithProgress.targetAmountInCents,
            budgetWithProgress.budget.currency,
          )}
        </Typography>
      </Box>

      {budgetWithProgress.otherCurrenciesSpent.map((currency) => {
        const [key, value] = Object.entries(currency)[0];

        return (
          <Box
            key={"budget_" + budgetWithProgress.budget.id + "_currency_" + key}
            sx={classes.budgetSecondaryCurrencyRow}
          >
            <Typography variant="body2" sx={classes.budgetAmountSecondary}>
              {TEXT_SPENT_AMOUNT(value, key)}
            </Typography>
          </Box>
        );
      })}

      {!isPerPersonPerDay && (
        <Box sx={classes.budgetAmountRow}>
          <Typography variant="body2" sx={classes.budgetAmountSecondary}>
            {budgetWithProgress.budget.amountInCents != null
              ? TEXT_BUDGET_TARGET_AMOUNT(
                  budgetWithProgress.budget.amountInCents,
                  budgetWithProgress.budget.currency,
                )
              : TEXT_BUDGET_TARGET_AMOUNT_MISSING}
          </Typography>
        </Box>
      )}
      {budgetWithProgress.projection !== null && (
        <Box sx={classes.budgetProjection}>
          <Box sx={classes.budgetProjectionRow}>
            {isProjectedOverBudget && (
              <TrendingUpOutlined fontSize="small" color="warning" />
            )}
            <Typography
              variant="body2"
              sx={
                isProjectedOverBudget
                  ? classes.budgetProjectionWarning
                  : undefined
              }
            >
              {TEXT_PROJECTION_TILL_EVENT_END}{" "}
              {formatAmountFromCents(
                budgetWithProgress.projection.projectedAmountInCents,
                budgetWithProgress.budget.currency,
              )}
            </Typography>
          </Box>
          {isProjectedOverBudget && (
            <Typography
              variant="caption"
              sx={classes.budgetProjectionWarning}
              component="p"
            >
              {TEXT_PROJECTION_ABOVE_BUDGET}
            </Typography>
          )}
          <Typography
            variant="caption"
            component="p"
            sx={{
              color: "text.secondary",
            }}
          >
            {TEXT_PROJECTION_DAY_X_OF_Y(
              budgetWithProgress.projection.elapsedEventDays,
              budgetWithProgress.projection.totalEventDays,
            )}
          </Typography>
        </Box>
      )}
    </Card>
  );
};

/** Props der «Neues Budget»-Karte. */
interface AddBudgetCardProps {
  onClick: () => void;
}

/**
 * Klickbare Karte am Ende der Budget-Liste zum Anlegen eines neuen Budgets.
 * Dient bei leerer Liste zugleich als Leerzustand (analog Einkaufsliste).
 *
 * @param props - Siehe {@link AddBudgetCardProps}.
 */
export const AddBudgetCard: React.FC<AddBudgetCardProps> = ({onClick}) => {
  const classes = useCustomStyles();

  const handleClick = () => {
    onClick();
  };

  // Die Karte ist ein `Box` mit `role="button"` — Enter und Leertaste müssen
  // für die Tastaturbedienung von Hand abgebildet werden.
  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleClick();
    }
  };

  return (
    <Box
      sx={classes.budgetCardAddNew}
      role="button"
      tabIndex={0}
      aria-label={TEXT_NEW_BUDGET}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <AddOutlined fontSize="medium" />
      <Typography variant="body2">{TEXT_NEW_BUDGET}</Typography>
    </Box>
  );
};
