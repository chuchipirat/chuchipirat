/**
 * Abschnitt «Statistik» der Startseite: drei Kennzahlen, die übrigen zum
 * Aufklappen.
 *
 * Reine Anzeige: Die Kennzahlen lädt `useHomeData`.
 */
import {memo, useState} from "react";

import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Button from "@mui/material/Button";
import Collapse from "@mui/material/Collapse";

import * as TEXT from "../../constants/text";

import {useCustomStyles} from "../../constants/styles";

import {Kpi, StatsRepository} from "../Database/Repository/StatsRepository";
import {HomeSectionTitle} from "./homeSectionTitle";

/** Kennzahlen, die immer sichtbar sind, in der Reihenfolge der Anzeige. */
const HIGHLIGHT_IDS = ["noEvents", "noParticipants", "noRecipesPublic"];

/**
 * Props einer einzelnen Kennzahl.
 *
 * @param stat - Die Kennzahl mit Wert und Beschriftung.
 * @param valueVariant - Schriftgrösse des Werts.
 */
type StatTileProps = {
  stat: Kpi;
  valueVariant: "h5" | "h6";
};

/** Eine Kennzahl, der Wert steht über der Beschriftung. */
const StatTile = ({stat, valueVariant}: StatTileProps) => {
  return (
    <>
      <Typography variant={valueVariant} component="div">
        {stat.value.toLocaleString("de-CH")}
      </Typography>
      <Typography variant="body2" color="textSecondary">
        {stat.caption}
      </Typography>
    </>
  );
};

/**
 * Props des Statistik-Abschnitts.
 *
 * @param stats - Alle Kennzahlen als flache Liste, die Gruppen entstehen erst hier.
 * @param isLoadingStats - Zeigt Platzhalter statt der Kennzahlen.
 */
type HomeStatsProps = {
  stats: Kpi[];
  isLoadingStats: boolean;
};

/**
 * Die immer sichtbaren Kennzahlen nebeneinander. Beim Laden steht für jede ein
 * Platzhalter in der gleichen Höhe.
 */
const StatsHighlights = ({stats, isLoadingStats}: HomeStatsProps) => {
  return (
    <Grid container spacing={1} sx={{textAlign: "center"}}>
      {HIGHLIGHT_IDS.map((id) => {
        const stat = stats.find((stat) => stat.id === id);

        return (
          <Grid size={4} key={"statsHighlight_" + id}>
            {isLoadingStats && <Skeleton height={56} />}
            {!isLoadingStats && stat && (
              <StatTile stat={stat} valueVariant="h5" />
            )}
          </Grid>
        );
      })}
    </Grid>
  );
};

/**
 * Props der übrigen Kennzahlen.
 *
 * @param stats - Alle Kennzahlen, die immer sichtbaren lässt die Komponente weg.
 */
type StatsGroupsProps = {
  stats: Kpi[];
};

/** Die übrigen Kennzahlen nach Themen, je zwei nebeneinander. */
const StatsGroups = ({stats}: StatsGroupsProps) => {
  const remainingStats = stats.filter(
    (stat) => !HIGHLIGHT_IDS.includes(stat.id),
  );

  return (
    <>
      {StatsRepository.groupKpis(remainingStats).map((group) => (
        <Box key={"statsGroup_" + group.title}>
          <Divider sx={{my: 2}} />
          <Typography
            variant="subtitle2"
            component="h3"
            color="textSecondary"
            gutterBottom
          >
            {group.title}
          </Typography>
          <Grid container spacing={2}>
            {group.kpis.map((stat) => (
              <Grid size={6} key={"stat_" + stat.id}>
                <StatTile stat={stat} valueVariant="h6" />
              </Grid>
            ))}
          </Grid>
        </Box>
      ))}
    </>
  );
};

/**
 * Abschnitt «Statistik» mit den Kennzahlen der Plattform. Zuerst sind nur die
 * wichtigsten sichtbar, ein Knopf klappt die übrigen auf und wieder zu.
 */
export const HomeStats = memo(({stats, isLoadingStats}: HomeStatsProps) => {
  const classes = useCustomStyles();
  const [showAll, setShowAll] = useState(false);

  return (
    <Grid container spacing={2} sx={{justifyContent: "center"}}>
      <Grid size={12}>
        <HomeSectionTitle>{TEXT.STATS}</HomeSectionTitle>
      </Grid>
      <Grid size={12}>
        <Card sx={{...classes.card, p: 2}}>
          <StatsHighlights stats={stats} isLoadingStats={isLoadingStats} />
          <Collapse in={showAll} timeout="auto" unmountOnExit>
            <StatsGroups stats={stats} />
          </Collapse>
          {stats.length > 0 && (
            <Button
              aria-expanded={showAll}
              onClick={() => setShowAll(!showAll)}
              sx={{mt: 1, alignSelf: "center"}}
            >
              {showAll ? TEXT.STATS_SHOW_LESS : TEXT.STATS_SHOW_ALL}
            </Button>
          )}
        </Card>
      </Grid>
    </Grid>
  );
});
HomeStats.displayName = "HomeStats";
