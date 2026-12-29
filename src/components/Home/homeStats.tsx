import {Fragment, memo, useMemo} from "react";

import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Skeleton from "@mui/material/Skeleton";
import Divider from "@mui/material/Divider";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";

import {useCustomStyles} from "../../constants/styles";

import * as TEXT from "../../constants/text";

import {
  Kpi,
  KpiGroup,
  StatsRepository,
} from "../Database/Repository/StatsRepository";

/** Anzahl KPIs für die Skeleton-Anzeige (18 KPIs in 4 Gruppen). */
const STATS_SKELETON_COUNT = 18;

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
 * Abschnitt «Statistik» mit den Kennzahlen der Plattform, nach Themen gruppiert.
 */
export const HomeStats = memo(({stats, isLoadingStats}: HomeStatsProps) => {
  const classes = useCustomStyles();

  const kpiGroups: KpiGroup[] = useMemo(
    () => StatsRepository.groupKpis(stats),
    [stats],
  );

  const statsContent = (
    <List>
      {isLoadingStats &&
        [...Array(STATS_SKELETON_COUNT).keys()].map((index) => (
          <ListItem key={"statsListItem_skeleton_" + index}>
            <ListItemText primary={<Skeleton />} />
          </ListItem>
        ))}
      {!isLoadingStats &&
        kpiGroups.map((group, groupIndex) => (
          <Fragment key={"statsGroup_" + group.title}>
            {groupIndex > 0 && <Divider sx={{mx: "1rem"}} component="li" />}
            <ListItem>
              <ListItemText
                primary={
                  <Typography variant="subtitle2" color="textSecondary">
                    {group.title}
                  </Typography>
                }
              />
            </ListItem>
            {group.kpis.map((stat) => (
              <ListItem
                key={"statListItem_" + stat.id}
                sx={{paddingTop: 0, paddingBottom: 0}}
              >
                <ListItemText primary={stat.caption} />
                <ListItemText
                  primary={stat.value.toLocaleString("de-CH")}
                  sx={{textAlign: "right"}}
                />
              </ListItem>
            ))}
          </Fragment>
        ))}
    </List>
  );

  return (
    <Grid
      container
      spacing={2}
      sx={{
        justifyContent: "center",
      }}
    >
      <Grid size={12}>
        <Typography
          align="center"
          gutterBottom={true}
          variant="h5"
          component="h2"
        >
          {TEXT.STATS}
        </Typography>
      </Grid>
      <Grid size={12}>
        <Card sx={classes.card}>{statsContent}</Card>
      </Grid>
    </Grid>
  );
});
HomeStats.displayName = "HomeStats";
