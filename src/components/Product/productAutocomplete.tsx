import React from "react";

import TextField from "@mui/material/TextField";
import Autocomplete from "@mui/material/Autocomplete";
import {
  AutocompleteChangeReason,
  createFilterOptions,
} from "@mui/material/Autocomplete";

import {IngredientProduct} from "../Recipe/recipe.class";
import {Product, createEmptyProduct} from "./product.types";
import {
  ADD as TEXT_ADD,
  INGREDIENT as TEXT_INGREDIENT,
  NAME_CHECK_DID_YOU_MEAN as TEXT_NAME_CHECK_DID_YOU_MEAN,
} from "../../constants/text";
import {TextFieldSize} from "../../constants/defaultValues";
import {NameCheckBase} from "./NameCheck/nameCheck.types";
import {
  buildDropdownOptions,
  DropdownGroup,
  DropdownOption,
  withoutDropdownGroup,
} from "./NameCheck/dropdownOptions";
import {DropdownGroupList} from "./NameCheck/dropdownGroupList";

/**
 * Props fuer die Produkt-Autocomplete-Komponente.
 *
 * @param componentKey - Eindeutiger Schluessel fuer die Komponente (wird als Suffix fuer id/key verwendet).
 * @param product - Aktuell ausgewaehltes Produkt oder IngredientProduct.
 * @param products - Liste aller verfuegbaren Produkte fuer die Auswahl.
 * @param label - Optionales Label fuer das Textfeld (Standard: "Zutat").
 * @param allowCreateNewProduct - Ob die Option "Hinzufuegen" angezeigt wird (Standard: true).
 * @param size - Groesse des Textfelds (Standard: medium).
 * @param checkBase - Prüfung der Seite; mit ihr schlägt das Dropdown bei wenigen Treffern Produkte vor.
 * @param onChange - Callback bei Aenderung der Auswahl.
 */
interface ProductAutocompleteProps {
  componentKey: string;
  product: Product | IngredientProduct;
  products: Product[];
  label?: string;
  allowCreateNewProduct?: boolean;
  size?: TextFieldSize;
  checkBase?: NameCheckBase | null;
  onChange: (
    event: React.ChangeEvent<HTMLInputElement>,
    newValue: string | Product | null,
    action: AutocompleteChangeReason,
    objectId: string,
  ) => void;
}

// Filter-Instanz auf Modul-Ebene erstellen (Performance: nicht bei jedem Render)
const productFilter = createFilterOptions<DropdownOption<Product>>();

/**
 * Autocomplete-Feld fuer die Produkt-/Zutatenauswahl.
 * Bietet Freitext-Eingabe, Filterung und optional die Moeglichkeit,
 * neue Produkte direkt aus dem Dropdown anzulegen.
 *
 * @param props - Siehe {@link ProductAutocompleteProps}.
 */
const ProductAutocomplete = ({
  componentKey,
  product,
  products,
  label = TEXT_INGREDIENT,
  onChange,
  allowCreateNewProduct = true,
  size = TextFieldSize.medium,
  checkBase,
}: ProductAutocompleteProps) => {
  return (
    <Autocomplete<DropdownOption<Product>, false, false, true>
      id={"product_" + componentKey}
      key={"product_" + componentKey}
      // `product` kann bei einem desynchronisierten Rezept-Editor-State
      // (order-Eintrag ohne vollständigen entries-Eintrag) undefined sein —
      // hier defensiv absichern statt die ganze Seite abstürzen zu lassen
      // (CHUCHIPIRAT-H6). Der eigentliche Fix liegt in
      // `Recipe.repairPositionStructure`.
      value={product?.name ?? ""}
      onChange={(event, newValue, reason) => {
        onChange(
          event as unknown as React.ChangeEvent<HTMLInputElement>,
          newValue && typeof newValue !== "string"
            ? withoutDropdownGroup(newValue)
            : newValue,
          reason,
          "product_" + componentKey,
        );
      }}
      filterOptions={(options, params) =>
        buildDropdownOptions({
          filtered: productFilter(options, params),
          items: products,
          inputValue: params.inputValue,
          checkBase,
          createAddOption: allowCreateNewProduct
            ? (inputValue) => ({
                ...createEmptyProduct(),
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
      options={products}
      // Eindeutiger Key statt Standard-Fallback auf getOptionLabel (=Name):
      // Mehrere Produkte koennen denselben Namen haben (z.B. Datenqualitaets-
      // Duplikate), was sonst zu doppelten React-Keys in der Optionsliste
      // fuehrt. Das bricht Reacts Reconciliation beim Filtern durch Tippen —
      // veraltete DOM-Eintraege der gleichnamigen Produkte bleiben stehen,
      // unabhaengig vom eingegebenen Suchbegriff.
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
      renderInput={(params) => (
        <TextField {...params} label={label} size={size} />
      )}
    />
  );
};

export {ProductAutocomplete};
