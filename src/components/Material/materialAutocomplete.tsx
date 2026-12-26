import React from "react";
import TextField from "@mui/material/TextField";

import Autocomplete from "@mui/material/Autocomplete";
import {
  AutocompleteChangeReason,
  createFilterOptions,
} from "@mui/material/Autocomplete";

import {RecipeProduct} from "../Recipe/recipe.class";
import {createEmptyMaterial, Material} from "./material.types";

import {
  MATERIAL as TEXT_MATERIAL,
  ADD as TEXT_ADD,
  ITEM_CANT_BE_CHANGED as TEXT_ITEM_CANT_BE_CHANGED,
  NAME_CHECK_DID_YOU_MEAN as TEXT_NAME_CHECK_DID_YOU_MEAN,
} from "../../constants/text";
import {TextFieldSize} from "../../constants/defaultValues";
import {
  buildDropdownOptions,
  DropdownGroup,
  DropdownOption,
  withoutDropdownGroup,
} from "../Product/NameCheck/dropdownOptions";
import {NameCheckBase} from "../Product/NameCheck/nameCheck.types";
import {DropdownGroupList} from "../Product/NameCheck/dropdownGroupList";

/** Statelose Filterfunktion — wird einmalig auf Modulebene erzeugt. */
const materialFilter = createFilterOptions<DropdownOption<Material>>();

/**
 * Props für das MaterialAutocomplete.
 *
 * @param componentKey - Optionaler Schlüssel für mehrere Instanzen auf derselben Seite.
 * @param material - Aktuell gewähltes Material (oder null).
 * @param materials - Verfügbare Materialien für die Auswahlliste.
 * @param label - Label des Eingabefelds (Standard: "Material").
 * @param disabled - Ob das Feld deaktiviert ist.
 * @param allowCreateNewMaterial - Ob ein neues Material erstellt werden darf.
 * @param onChange - Callback bei Auswahl oder Eingabe.
 * @param error - Fehlerzustand mit Fehlertext.
 * @param size - Grösse des Textfelds.
 * @param checkBase - Prüfung der Seite; mit ihr schlägt das Dropdown bei wenigen Treffern Materialien vor.
 */
interface MaterialAutocompleteProps {
  componentKey?: string;
  material: Material | RecipeProduct | null;
  materials: Material[];
  label?: string;
  disabled: boolean;
  allowCreateNewMaterial?: boolean;
  onChange: (
    event: React.ChangeEvent<HTMLInputElement>,
    newValue: string | Material | null,
    action: AutocompleteChangeReason,
    objectId: string,
  ) => void;
  error?: {isError: boolean; errorText: string};
  size?: TextFieldSize;
  checkBase?: NameCheckBase | null;
}

// ===================================================================== */
/**
 * Autocomplete-Feld zur Auswahl oder Erstellung eines Materials.
 *
 * Zeigt eine filterbare Liste aller Materialien. Optional kann der Benutzer
 * ein neues Material direkt aus dem Eingabefeld heraus erfassen.
 *
 * @param props - MaterialAutocompleteProps
 * @returns JSX-Element mit Autocomplete und optionaler Fehleranzeige.
 */
const MaterialAutocomplete = ({
  componentKey,
  material,
  materials,
  label = TEXT_MATERIAL,
  disabled,
  allowCreateNewMaterial = true,
  onChange,
  error,
  size = TextFieldSize.medium,
  checkBase,
}: MaterialAutocompleteProps) => {
  return (
    <Autocomplete<DropdownOption<Material>, false, false, true>
      id={componentKey ? "material_" + componentKey : "material"}
      key={componentKey ? "material_" + componentKey : "material"}
      // `material` kann bei einem desynchronisierten Rezept-Editor-State
      // undefined sein (Analogie zu CHUCHIPIRAT-H6 im ProductAutocomplete) —
      // konsistent auf leeren String absichern.
      value={material?.name ?? ""}
      onChange={(event, newValue, reason) =>
        onChange(
          event as unknown as React.ChangeEvent<HTMLInputElement>,
          newValue && typeof newValue !== "string"
            ? withoutDropdownGroup(newValue)
            : newValue,
          reason,
          componentKey ? "material_" + componentKey : "material",
        )
      }
      filterOptions={(options, params) =>
        buildDropdownOptions({
          filtered: materialFilter(options, params),
          items: materials,
          inputValue: params.inputValue,
          checkBase,
          createAddOption: allowCreateNewMaterial
            ? (inputValue) => ({
                ...createEmptyMaterial(),
                name: `"${inputValue}" ${TEXT_ADD}`,
              })
            : undefined,
        })
      }
      groupBy={(option) =>
        option.dropdownGroup === DropdownGroup.SUGGESTION
          ? TEXT_NAME_CHECK_DID_YOU_MEAN
          : ""
      }
      renderGroup={(params) => (
        <DropdownGroupList key={params.key} group={params.group}>
          {params.children}
        </DropdownGroupList>
      )}
      selectOnFocus
      clearOnBlur
      handleHomeEndKeys
      options={materials}
      // Eindeutiger Key statt Standard-Fallback auf getOptionLabel (=Name):
      // Mehrere Materialien koennen denselben Namen haben (Datenqualitaets-
      // Duplikate), was sonst zu doppelten React-Keys in der Optionsliste
      // fuehrt und Reacts Reconciliation beim Filtern durch Tippen bricht
      // (veraltete DOM-Eintraege bleiben stehen). Siehe productAutocomplete.tsx.
      getOptionKey={(option) =>
        typeof option === "string" ? option : option.uid
      }
      getOptionLabel={(option) => {
        if (typeof option === "string") {
          return option;
        }

        if (option.name.endsWith(TEXT_ADD)) {
          const words = option.name.match('".*"');
          if (words && words.length >= 0) {
            return words[0].slice(1, -1);
          }
        }
        return option.name;
      }}
      renderOption={(props, option) => {
        const {key, ...optionProps} = props;
        return (
          <li key={key} {...optionProps}>
            {option.name}
          </li>
        );
      }}
      freeSolo
      autoSelect
      autoHighlight
      disabled={disabled}
      isOptionEqualToValue={(optionMaterial) =>
        optionMaterial.name === material?.name
      }
      fullWidth
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          error={error?.isError}
          helperText={
            error?.isError
              ? error.errorText
              : disabled
                ? TEXT_ITEM_CANT_BE_CHANGED
                : ""
          }
          size={size}
        />
      )}
    />
  );
};
export {MaterialAutocomplete};
