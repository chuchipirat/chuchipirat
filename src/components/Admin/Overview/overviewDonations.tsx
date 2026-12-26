/**
 * OverviewDonationsPage — Admin-Übersichtsseite für alle Spenden.
 *
 * Zeigt alle Spenden in einem DataGrid mit Status, Betrag, Zahlungsmethode,
 * Spender, Event und Quittungsnummer. Enthält zusammenfassende Statistiken
 * und Filtermöglichkeiten.
 */
import React, {useEffect, useState, useCallback, useMemo} from "react";

import Container from "@mui/material/Container";
import Backdrop from "@mui/material/Backdrop";
import CircularProgress from "@mui/material/CircularProgress";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Grid from "@mui/material/Grid";
import {DataGrid, GridColDef} from "@mui/x-data-grid";
import {deDE} from "@mui/x-data-grid/locales";
import * as Sentry from "@sentry/react";
import AddOutlined from "@mui/icons-material/AddOutlined";

import {PageTitle} from "../../Shared/pageTitle";
import {SYSTEM_BREADCRUMB} from "../system";
import {AlertMessage} from "../../Shared/AlertMessage";
import {useCustomStyles} from "../../../constants/styles";
import {useDatabase} from "../../Database/DatabaseContext";
import {useAuthUser} from "../../Session/authUserContext";
import {ManualDonationDialog} from "./manualDonationDialog";

import {
  DonationDomain,
  DonationStatus,
  COUNTABLE_DONATION_STATUSES,
} from "../../Donate/donation.types";

import {
  DONATIONS_OVERVIEW as TEXT_DONATIONS_OVERVIEW,
  ALERT_TITLE_UUPS as TEXT_ALERT_TITLE_UUPS,
  DONATION_TOTAL_THIS_YEAR as TEXT_TOTAL_THIS_YEAR,
  DONATION_UNIQUE_DONORS as TEXT_UNIQUE_DONORS,
  DONATION_AVERAGE as TEXT_AVERAGE,
  DATE as TEXT_DATE,
  AMOUNT as TEXT_AMOUNT,
  DONATION_STATUS_LABEL as TEXT_STATUS,
  DONATION_PAYMENT_METHOD as TEXT_PAYMENT_METHOD,
  DONATION_DONOR as TEXT_DONOR,
  EVENT as TEXT_EVENT,
  DONATION_RECEIPT_NUMBER as TEXT_RECEIPT_NUMBER,
  DONATION_PAYMENT_METHOD_LABEL as TEXT_DONATION_PAYMENT_METHOD_LABEL,
  MANUAL_DONATION_CREATE as TEXT_MANUAL_DONATION_CREATE,
} from "../../../constants/text";

/* ===================================================================
// Status-Farben
// =================================================================== */

/** Gibt die MUI-Chip-Farbe für einen Spenden-Status zurück. */
function getStatusColor(
  status: DonationStatus,
): "success" | "error" | "warning" | "default" | "info" {
  switch (status) {
    case DonationStatus.confirmed:
      return "success";
    case DonationStatus.failed:
      return "error";
    case DonationStatus.cancelled:
      return "warning";
    case DonationStatus.migrated:
      return "info";
    default:
      return "default";
  }
}

/* ===================================================================
// Seite
// =================================================================== */

/**
 * Admin-Übersichtsseite für Spenden.
 */
const OverviewDonationsPage = () => {
  const authUser = useAuthUser();
  const database = useDatabase();
  const classes = useCustomStyles();

  const [donations, setDonations] = useState<DonationDomain[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  /** Dialog «Spende erfassen»; `key` zählt pro Öffnen hoch, damit er leer startet. */
  const [manualDonationDialog, setManualDonationDialog] = useState({
    open: false,
    key: 0,
  });

  /** Daten laden. */
  const loadDonations = useCallback(async () => {
    try {
      setIsLoading(true);
      const allDonations = await database.donations.getAllDonations();
      setDonations(allDonations);
    } catch (err) {
      const loadError = err instanceof Error ? err : new Error(String(err));
      Sentry.captureException(loadError);
      setError(loadError);
    } finally {
      setIsLoading(false);
    }
  }, [database]);

  useEffect(() => {
    loadDonations();
  }, [loadDonations]);

  /**
   * Zusammenfassende Statistiken für das aktuelle Jahr (Kartenlabel "Total
   * dieses Jahr"). Filtert nach paidAt statt createdAt, analog zur
   * get_donation_goal_stats()-RPC (EXTRACT(YEAR FROM paid_at) = ...), damit
   * beide Stellen dieselbe Definition von "dieses Jahr" verwenden.
   */
  const stats = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const confirmed = donations.filter(
      (donation) =>
        COUNTABLE_DONATION_STATUSES.includes(donation.status) &&
        donation.paidAt?.getFullYear() === currentYear,
    );
    const totalCents = confirmed.reduce(
      (sum, donation) => sum + donation.amountInCents,
      0,
    );
    const uniqueDonors = new Set(confirmed.map((donation) => donation.donorUid))
      .size;
    const averageCents =
      confirmed.length > 0 ? Math.round(totalCents / confirmed.length) : 0;

    return {
      totalFormatted: `CHF ${(totalCents / 100).toFixed(2)}`,
      uniqueDonors,
      averageFormatted: `CHF ${(averageCents / 100).toFixed(2)}`,
      count: confirmed.length,
    };
  }, [donations]);

  /** DataGrid-Spalten. */
  const columns: GridColDef[] = useMemo(
    () => [
      {
        field: "createdAt",
        headerName: TEXT_DATE,
        width: 130,
        valueFormatter: (value: Date) =>
          value.toLocaleDateString("de-CH", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }),
      },
      {
        field: "amountInCents",
        headerName: TEXT_AMOUNT,
        width: 110,
        valueFormatter: (value: number) => `CHF ${(value / 100).toFixed(2)}`,
      },
      {
        field: "status",
        headerName: TEXT_STATUS,
        width: 120,
        renderCell: (params) => (
          <Chip
            label={params.value}
            color={getStatusColor(params.value as DonationStatus)}
            size="small"
          />
        ),
      },
      {
        field: "paymentMethod",
        headerName: TEXT_PAYMENT_METHOD,
        width: 220,
        valueFormatter: (value: string | null) =>
          TEXT_DONATION_PAYMENT_METHOD_LABEL(value),
      },
      {
        field: "donorDisplayName",
        headerName: TEXT_DONOR,
        width: 180,
      },
      {
        field: "eventName",
        headerName: TEXT_EVENT,
        width: 180,
        valueFormatter: (value: string) => value || "—",
      },
      {
        field: "receiptNumber",
        headerName: TEXT_RECEIPT_NUMBER,
        width: 150,
        valueFormatter: (value: string | null) => value ?? "—",
      },
      {
        field: "donorMessage",
        headerName: "Nachricht",
        width: 250,
        valueFormatter: (value: string | null) => value ?? "—",
      },
    ],
    [],
  );

  /** Sucht die Person für eine manuell erfasste Spende über ihre E-Mail. */
  const findDonor = async (email: string) => {
    const donorUid = await database.users.findByEmail(email);
    if (!donorUid) return null;
    const displayNames = await database.users.findDisplayNamesByIds([donorUid]);
    return {uid: donorUid, displayName: displayNames.get(donorUid) ?? email};
  };

  /** Anlässe, in denen die Person kocht. */
  const loadDonorEvents = async (donorUid: string) =>
    (await database.events.getAllEventsForUser(donorUid)).map((event) => ({
      uid: event.uid,
      name: event.name,
    }));

  /** Speichert die Spende; die Liste lädt danach neu. */
  const createDonation = async (
    input: Parameters<typeof database.donations.createManualDonation>[0],
  ) => {
    await database.donations.createManualDonation(input);
  };

  const closeManualDonationDialog = () =>
    setManualDonationDialog((previous) => ({...previous, open: false}));

  if (!authUser) return null;

  return (
    <>
      <PageTitle
        title={TEXT_DONATIONS_OVERVIEW}
        breadcrumbs={[SYSTEM_BREADCRUMB]}
      />
      <Container sx={classes.container} component="main" maxWidth="lg">
        <Box sx={classes.manualDonationToolbar}>
          <Button
            variant="contained"
            startIcon={<AddOutlined />}
            onClick={() =>
              setManualDonationDialog((previous) => ({
                open: true,
                key: previous.key + 1,
              }))
            }
          >
            {TEXT_MANUAL_DONATION_CREATE}
          </Button>
        </Box>
        <ManualDonationDialog
          key={manualDonationDialog.key}
          open={manualDonationDialog.open}
          findDonor={findDonor}
          loadDonorEvents={loadDonorEvents}
          createDonation={createDonation}
          onClose={closeManualDonationDialog}
          onCreated={() => {
            closeManualDonationDialog();
            loadDonations();
          }}
        />
        {isLoading && (
          <Backdrop sx={classes.backdrop} open>
            <CircularProgress color="inherit" />
          </Backdrop>
        )}

        {error && (
          <AlertMessage error={error} messageTitle={TEXT_ALERT_TITLE_UUPS} />
        )}

        {!isLoading && !error && (
          <Stack spacing={3}>
            {/* Statistik-Karten */}
            <Grid container spacing={2}>
              <Grid size={{xs: 12, sm: 4}}>
                <StatCard
                  label={TEXT_TOTAL_THIS_YEAR}
                  value={stats.totalFormatted}
                />
              </Grid>
              <Grid size={{xs: 12, sm: 4}}>
                <StatCard
                  label={TEXT_UNIQUE_DONORS}
                  value={String(stats.uniqueDonors)}
                />
              </Grid>
              <Grid size={{xs: 12, sm: 4}}>
                <StatCard label={TEXT_AVERAGE} value={stats.averageFormatted} />
              </Grid>
            </Grid>

            {/* DataGrid */}
            <Box sx={{width: "100%"}}>
              <DataGrid
                rows={donations}
                columns={columns}
                getRowId={(row) => row.id}
                initialState={{
                  sorting: {sortModel: [{field: "createdAt", sort: "desc"}]},
                  pagination: {paginationModel: {pageSize: 25}},
                }}
                pageSizeOptions={[10, 25, 50, 100]}
                disableRowSelectionOnClick
                showToolbar
                localeText={deDE.components.MuiDataGrid.defaultProps.localeText}
                autoHeight
              />
            </Box>
          </Stack>
        )}
      </Container>
    </>
  );
};

/* ===================================================================
// Statistik-Karte
// =================================================================== */

/**
 * Einfache Statistik-Karte mit Label und Wert.
 *
 * @param props.label - Beschriftung.
 * @param props.value - Wert als String.
 */
type StatCardProps = {
  label: string;
  value: string;
};

const StatCard = ({label, value}: StatCardProps) => (
  <Card>
    <CardContent>
      <Typography
        variant="caption"
        sx={{
          color: "text.secondary",
        }}
      >
        {label}
      </Typography>
      <Typography
        variant="h5"
        sx={{
          fontWeight: 600,
        }}
      >
        {value}
      </Typography>
    </CardContent>
  </Card>
);

export {OverviewDonationsPage};
export default OverviewDonationsPage;
