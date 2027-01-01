import React from "react";

import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import FormControl from "@mui/material/FormControl";

import SearchIcon from "@mui/icons-material/Search";
import ClearIcon from "@mui/icons-material/Clear";

import * as TEXT from "../../constants/text";

/* ===================================================================
// ============================= Such Panel ==========================
// =================================================================== */
/**
 * Props für das Suchfeld.
 *
 * @param searchString Aktueller Suchtext.
 * @param onUpdateSearchString Callback bei Textänderung.
 * @param onClearSearchString Callback zum Leeren des Suchtexts.
 * @param onSearchFieldBlur Optionaler Callback beim Verlassen des Suchfelds.
 */
interface SearchPanelProps {
  searchString: string;
  onUpdateSearchString: (
    event: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => void;
  onClearSearchString: () => void;
  onSearchFieldBlur?: () => void;
}
/**
 * Suchfeld mit Lupe beziehungsweise Knopf zum Leeren.
 */
const SearchPanel = ({
  searchString,
  onUpdateSearchString,
  onClearSearchString,
  onSearchFieldBlur,
}: SearchPanelProps) => {
  return (
    <React.Fragment>
      <FormControl variant="outlined" fullWidth>
        <TextField
          label={TEXT.SEARCH_STRING}
          id={"searchString_input"}
          type={"text"}
          value={searchString}
          fullWidth={true}
          autoComplete="off"
          onChange={onUpdateSearchString}
          onBlur={onSearchFieldBlur}
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    aria-label="clear Search Term"
                    onClick={() => {
                      if (searchString) {
                        onClearSearchString();
                      }
                    }}
                    edge="end"
                    size="small"
                  >
                    {!searchString ? <SearchIcon /> : <ClearIcon />}
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
      </FormControl>
    </React.Fragment>
  );
};

export {SearchPanel};
