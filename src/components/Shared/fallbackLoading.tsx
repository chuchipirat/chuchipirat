import React from "react";

import Backdrop from "@mui/material/Backdrop";
import CircularProgress from "@mui/material/CircularProgress";

import {useCustomStyles} from "../../constants/styles";

/* ===================================================================
// ======================= Ladeanzeige für Seite =====================
// =================================================================== */
const FallbackLoading = () => {
  const classes = useCustomStyles();

  return (
    <Backdrop sx={classes.backdrop} open={true}>
      <CircularProgress color="inherit" />
    </Backdrop>
  );
};

export {FallbackLoading};
