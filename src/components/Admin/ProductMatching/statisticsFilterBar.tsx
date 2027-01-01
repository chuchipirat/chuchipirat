/**
 * Filter der Auswertung: Zeitraum, Liste und Admin-Seiten.
 */
import React from "react";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";

import {CreationItemType} from "../../Product/CreationLog/creationLog.types";
import {CreationStatsFilter} from "../../Product/CreationLog/summarizeCreationStats";
import {StatisticsPeriod} from "./statisticsPeriod";
import {
  STATISTICS_INCLUDE_ADMIN as TEXT_STATISTICS_INCLUDE_ADMIN,
  STATISTICS_LIST_ALL as TEXT_STATISTICS_LIST_ALL,
  STATISTICS_LIST_LABEL as TEXT_STATISTICS_LIST_LABEL,
  STATISTICS_LIST_MATERIALS as TEXT_STATISTICS_LIST_MATERIALS,
  STATISTICS_LIST_PRODUCTS as TEXT_STATISTICS_LIST_PRODUCTS,
  STATISTICS_PERIOD as TEXT_STATISTICS_PERIOD,
  STATISTICS_PERIOD_LABEL as TEXT_STATISTICS_PERIOD_LABEL,
} from "../../../constants/text";

/** Wert des Umschalters «Liste»; `all` steht für `itemType: null`. */
type ListChoice = CreationItemType | "all";

/** Eigenschaften von `StatisticsFilterBar`. */
type StatisticsFilterBarProps = {
  /** Gewählter Zeitraum. */
  period: StatisticsPeriod;
  /** Gewählte Liste und Herkunft. */
  filter: CreationStatsFilter;
  /** Neuer Zeitraum (lädt neu). */
  onPeriodChange: (period: StatisticsPeriod) => void;
  /** Neue Liste oder Herkunft (rechnet nur neu). */
  onFilterChange: (filter: CreationStatsFilter) => void;
  /** `false` blendet Liste und Herkunft aus (Historie). */
  showCountFilters: boolean;
};

const PERIOD_FIELD_ID = "statistics-period";

/**
 * Zeigt die Filter in einer Zeile, auf dem Handy untereinander. Liste und
 * Herkunft nur mit `showCountFilters`.
 *
 * @param props Siehe `StatisticsFilterBarProps`.
 * @returns Filterzeile.
 */
export const StatisticsFilterBar = ({
  period,
  filter,
  onPeriodChange,
  onFilterChange,
  showCountFilters,
}: StatisticsFilterBarProps) => (
  <Stack
    direction={{xs: "column", sm: "row"}}
    spacing={2}
    useFlexGap
    // Umbrechen statt überlaufen: Auf schmalen Bildschirmen passen die drei
    // Filter nicht nebeneinander, die Seite würde sonst seitlich scrollen
    sx={{alignItems: {sm: "center"}, flexWrap: "wrap"}}
  >
    <FormControl size="small" sx={{minWidth: 200}}>
      <InputLabel id={`${PERIOD_FIELD_ID}-label`}>
        {TEXT_STATISTICS_PERIOD_LABEL}
      </InputLabel>
      <Select
        labelId={`${PERIOD_FIELD_ID}-label`}
        id={PERIOD_FIELD_ID}
        label={TEXT_STATISTICS_PERIOD_LABEL}
        value={period}
        onChange={(event) =>
          onPeriodChange(event.target.value as StatisticsPeriod)
        }
      >
        {Object.values(StatisticsPeriod).map((option) => (
          <MenuItem key={option} value={option}>
            {TEXT_STATISTICS_PERIOD[option]}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
    {showCountFilters && (
      <CountFilters filter={filter} onFilterChange={onFilterChange} />
    )}
  </Stack>
);

/** Eigenschaften von `CountFilters`. */
type CountFiltersProps = Pick<
  StatisticsFilterBarProps,
  "filter" | "onFilterChange"
>;

/**
 * Umschalter für die Liste und Schalter für die Admin-Seiten.
 *
 * @param props Siehe `CountFiltersProps`.
 * @returns Beide Filter nebeneinander.
 */
const CountFilters = ({filter, onFilterChange}: CountFiltersProps) => (
  <>
    <ToggleButtonGroup
      exclusive
      size="small"
      aria-label={TEXT_STATISTICS_LIST_LABEL}
      value={filter.itemType ?? "all"}
      // Ein zweiter Klick auf die gewählte Liste liefert `null`; die Wahl bleibt
      onChange={(_event, choice: ListChoice | null) =>
        choice !== null &&
        onFilterChange({
          ...filter,
          itemType: choice === "all" ? null : choice,
        })
      }
    >
      <ToggleButton value="all">{TEXT_STATISTICS_LIST_ALL}</ToggleButton>
      <ToggleButton value={CreationItemType.PRODUCT}>
        {TEXT_STATISTICS_LIST_PRODUCTS}
      </ToggleButton>
      <ToggleButton value={CreationItemType.MATERIAL}>
        {TEXT_STATISTICS_LIST_MATERIALS}
      </ToggleButton>
    </ToggleButtonGroup>
    <FormControlLabel
      control={
        <Switch
          checked={filter.includeAdminOrigin}
          onChange={(event) =>
            onFilterChange({
              ...filter,
              includeAdminOrigin: event.target.checked,
            })
          }
        />
      }
      label={TEXT_STATISTICS_INCLUDE_ADMIN}
    />
  </>
);
