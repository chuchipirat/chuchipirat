/**
 * Abschnitt «Feed» der Startseite.
 *
 * Reine Anzeige: Laden und Aufklappen steuert `Home.tsx`.
 */
import {Fragment, memo, type MouseEvent} from "react";

import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Skeleton from "@mui/material/Skeleton";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemAvatar from "@mui/material/ListItemAvatar";
import Avatar from "@mui/material/Avatar";
import Divider from "@mui/material/Divider";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

import {useCustomStyles} from "../../constants/styles";

import {FeedDomain} from "../Database/Repository/FeedRepository";

import * as TEXT from "../../constants/text";

import {
  FEEDS_DISPLAY as DEFAULT_VALUES_FEEDS_DISPLAY,
  FEEDS_DISPLAY_COLLAPSED as DEFAULT_VALUES_FEEDS_DISPLAY_COLLAPSED,
} from "../../constants/defaultValues";
import {HomeSectionTitle} from "./homeSectionTitle";

/**
 * Props des Feed-Abschnitts.
 *
 * @param feed - Feed-Einträge, neueste zuerst.
 * @param isLoadingFeed - Zeigt Platzhalter statt der Einträge.
 * @param onListEntryClick - Klick auf einen Eintrag. Die UID steht im Attribut `data-feed-uid`.
 * @param showFeedExpanded - Ob alle Einträge sichtbar sind.
 * @param onToggleFeedExpanded - Klick auf «Weitere Einträge anzeigen».
 */
type HomeFeedProps = {
  feed: FeedDomain[];
  isLoadingFeed: boolean;
  onListEntryClick: (event: MouseEvent<HTMLElement>) => void;
  showFeedExpanded: boolean;
  onToggleFeedExpanded: () => void;
};

/**
 * Abschnitt «Feed» mit den neuesten Aktivitäten der Community.
 *
 * Eingeklappt sind nur die ersten Einträge sichtbar, ein Knopf zeigt den Rest.
 * `memo` verhindert, dass der Abschnitt bei jeder Aktion auf der Startseite neu
 * rendert. Dafür müssen die Callbacks stabil sein (`useCallback`).
 */
export const HomeFeed = memo(
  ({
    feed,
    isLoadingFeed,
    onListEntryClick,
    showFeedExpanded,
    onToggleFeedExpanded,
  }: HomeFeedProps) => {
    const classes = useCustomStyles();
    const visibleFeed = showFeedExpanded
      ? feed
      : feed.slice(0, DEFAULT_VALUES_FEEDS_DISPLAY_COLLAPSED);

    return (
      <Grid
        container
        spacing={2}
        sx={{
          justifyContent: "center",
        }}
      >
        <Grid size={12}>
          <HomeSectionTitle>{TEXT.FEED}</HomeSectionTitle>
        </Grid>
        <Grid size={12}>
          <Card sx={classes.card}>
            <List>
              {isLoadingFeed &&
                [...Array(DEFAULT_VALUES_FEEDS_DISPLAY).keys()].map((index) => (
                  <ListItem key={"feedListItem_skeleton_" + index}>
                    <ListItemText
                      primary={<Skeleton />}
                      secondary={<Skeleton />}
                    />
                  </ListItem>
                ))}
              {!isLoadingFeed && feed.length === 0 && (
                <ListItem>
                  <ListItemText
                    primary={TEXT.HOME_EMPTY_FEED}
                    sx={{textAlign: "center"}}
                  />
                </ListItem>
              )}
              {visibleFeed.map((feedEntry, counter) => (
                <Fragment key={"feed_" + feedEntry.uid}>
                  <ListItemButton
                    alignItems="flex-start"
                    data-feed-uid={feedEntry.uid}
                    onClick={onListEntryClick}
                  >
                    <ListItemAvatar>
                      {feedEntry.user.pictureSrc ? (
                        <Avatar
                          alt={feedEntry.user.displayName}
                          src={String(feedEntry.user.pictureSrc)}
                        />
                      ) : (
                        <Avatar alt={feedEntry.user.displayName}>
                          {feedEntry.user.displayName.charAt(0).toUpperCase()}
                        </Avatar>
                      )}
                    </ListItemAvatar>
                    <ListItemText
                      primary={feedEntry.title}
                      secondary={
                        <>
                          <Typography
                            component="span"
                            variant="body2"
                            color="textPrimary"
                          >
                            {feedEntry.user.displayName}
                          </Typography>
                          {" - " + feedEntry.text}
                        </>
                      }
                    />
                  </ListItemButton>
                  {counter !== visibleFeed.length - 1 && (
                    <Divider variant="inset" component="li" />
                  )}
                </Fragment>
              ))}
            </List>
          </Card>
        </Grid>
        {!isLoadingFeed &&
          !showFeedExpanded &&
          feed.length > DEFAULT_VALUES_FEEDS_DISPLAY_COLLAPSED && (
            <Grid size={12} sx={classes.centerCenter}>
              <Button
                color="primary"
                sx={classes.button}
                onClick={onToggleFeedExpanded}
              >
                {TEXT.FEED_SHOW_MORE(
                  feed.length - DEFAULT_VALUES_FEEDS_DISPLAY_COLLAPSED,
                )}
              </Button>
            </Grid>
          )}
      </Grid>
    );
  },
);
HomeFeed.displayName = "HomeFeed";
