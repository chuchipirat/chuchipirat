/**
 * UI-Textkonstanten für Stammdaten: Produkte, Materialien,
 * Einheiten und Abteilungen.
 */

/* =====================================================================
// Produkte
// ===================================================================== */
export const PRODUCT_CREATED = (product: string) =>
  `Produkt «${product}» wurde angelegt.`;
export const PRODUCT_ADD = "Neue Zutat erstellen";
export const PRODUCT_EDIT = "Produkt anpassen";
export const WARNING_PRODUCT_1 =
  "Die Änderungen sind global und gelten für alle! ";
export const WARNING_PRODUCT_2 =
  " Korrigiere beim Produktname allfällige Schreibfehler. ";
export const WARNING_PRODUCT_3 =
  " Aber mach aus einem Apfel keine Peperoni! Sonst schmecken die Öpfelchüechli dann doch eher ungewohnt.";
export const SHOPPING_UNIT_INFO = "Für die Einheit «Stück» Feld leer lassen";
export const ERROR_PRODUCT_UNKNOWN = (productName: string) =>
  `Das Produkt «${productName}» ist nicht mehr verfügbar. ` +
  "Bitte ersetze die Zutat durch ein anderes Produkt.";
/**
 * Meldung beim Speichern eines Rezepts mit einem deaktivierten Produkt, mit
 * dem, was der Admin beim Deaktivieren festgehalten hat.
 *
 * @example
 * ERROR_PRODUCT_DEACTIVATED("Philadelphia", {reasonLabel: "Marke", replacementName: "Frischkäse"})
 * // "Das Produkt «Philadelphia» ist nicht mehr verfügbar (Grund: Marke). Ersetze die Zutat durch «Frischkäse»."
 */
export const ERROR_PRODUCT_DEACTIVATED = (
  productName: string,
  {
    reasonLabel,
    note,
    replacementName,
  }: {
    reasonLabel?: string | null;
    note?: string | null;
    replacementName?: string | null;
  },
): string =>
  [
    `Das Produkt «${productName}» ist nicht mehr verfügbar${
      reasonLabel ? ` (Grund: ${reasonLabel})` : ""
    }.`,
    note,
    replacementName
      ? `Ersetze die Zutat durch «${replacementName}».`
      : "Bitte ersetze die Zutat durch ein anderes Produkt.",
  ]
    .filter(Boolean)
    .join(" ");
export const ERROR_PRODUCT_WITH_THIS_NAME_ALREADY_EXISTS =
  "Es existiert bereits ein Produkt mit diesen Namen. Bitte wähle das gewünschte Produkt aus dem Dropdown aus.";
export const ERROR_MATERIAL_WITH_THIS_NAME_ALREADY_EXISTS =
  "Es existiert bereits ein Material mit diesen Namen. Bitte wähle das gewünschte Produkt aus dem Dropdown aus.";
/** «Produkt» oder «Material» als Subjekt einer Meldung. */
const ITEM_WITH_ARTICLE: Record<"product" | "material", string> = {
  product: "Ein Produkt",
  material: "Ein Material",
};

/**
 * Feldfehler im Anlegen-Dialog: Den Namen hat inzwischen jemand anderes
 * angelegt, die geladene Liste kennt ihn noch nicht.
 */
export const ITEM_NAME_TAKEN_MEANWHILE = (
  itemType: "product" | "material",
): string =>
  `${ITEM_WITH_ARTICLE[itemType]} mit diesem Namen wurde gerade angelegt. Lade die Seite neu und wähle es aus der Liste.`;

/** «Produkt» oder «Material» mit bestimmtem Artikel als Subjekt einer Meldung. */
const ITEM_WITH_DEFINITE_ARTICLE: Record<"product" | "material", string> = {
  product: "Das Produkt",
  material: "Das Material",
};

/**
 * Fehlermeldung im Anlegen-Dialog, wenn das Speichern aus einem anderen Grund
 * als dem Namen scheitert, meist wegen der Verbindung.
 *
 * @example
 * ITEM_CREATE_FAILED("material")
 * // "Das Material konnte nicht angelegt werden. Prüfe deine Internetverbindung und versuche es nochmals."
 */
export const ITEM_CREATE_FAILED = (itemType: "product" | "material"): string =>
  `${ITEM_WITH_DEFINITE_ARTICLE[itemType]} konnte nicht angelegt werden. Prüfe deine Internetverbindung und versuche es nochmals.`;

/**
 * Titel des Dialogs, wenn sich ein Produkt oder Material nicht löschen lässt.
 *
 * @example
 * ITEM_IN_USE_TITLE("Zimt") // "«Zimt» wird noch verwendet"
 */
export const ITEM_IN_USE_TITLE = (name: string): string =>
  `«${name}» wird noch verwendet`;

/**
 * Erklärung, warum sich ein Eintrag nicht löschen lässt, mit dem Ausweg.
 * Auch die Übersetzung der DB-Meldung, falls er inzwischen verwendet wird.
 */
export const ITEM_IN_USE_TEXT = (itemType: "product" | "material"): string =>
  itemType === "product"
    ? "Ein Produkt lässt sich erst löschen, wenn es nirgends mehr vorkommt. Führe es mit einem anderen Produkt zusammen oder deaktiviere es."
    : "Ein Material lässt sich erst löschen, wenn es nirgends mehr vorkommt. Führe es mit einem anderen Material zusammen oder deaktiviere es.";

/** Meldung beim Umbenennen oder Umwandeln auf einen bestehenden Namen. */
export const ITEM_NAME_EXISTS = (itemType: "product" | "material"): string =>
  `${ITEM_WITH_ARTICLE[itemType]} mit diesem Namen gibt es schon. Führe die beiden zusammen oder wähle einen anderen Namen.`;

export const DIALOG_INFO_DIET_PROPERTIES =
  "Falls du nicht sicher bist, kann du die Checkboxen auch leer lassen. Unsere Community-Leader werden die Einstellungen gegenprüfen.";
export const SHOW_ONLY_NEWEST_PRODUCTS = "Zeige nur Neuste Produkte";
export const NO_NEWEST_PRODUCTS_FOUND =
  "Es wurden keine Produkte gefunden, die die letzten 10 Tage angelegt wurden.";
export const SHOW_ALL_PRODUCTS = "Zeige alle Produkte";

/* =====================================================================
// Einheiten
// ===================================================================== */
export const UNIT_CREATED = (unit: string) => {
  return `Einheit «${unit}» wurde angelegt.`;
};
export const UNIT_DELETION_CONFIRMATION_TEXT =
  "Bestätige, dass du diese Einheit löschen möchtest. Gib dazu die Einheit ein:";
export const UNIT_DELETED = (unit: string) =>
  `Einheit «${unit}» wurde gelöscht.`;
export const BASIC = "Basic";
export const PRODUCT_SPECIFIC = "Produktspezifisch";
export const UNIT_CREATE = "Neue Einheit anlegen";
export const UNIT_CREATE_EXPLANATION =
  "Erfasse die neue Einheit gleich mit den nötigen Infos.";
export const ERROR_UNIT_CONVERSION_TYPE_MISSING =
  "Kein Typ gewählt. Speichern nicht möglich.";
export const CREATE_NEW_UNIT_CONVERSION = "Neue Einheitenumrechnung anlegen";
export const METRIC_SYSTEM = "Metrisches System";
export const HINT_CREATE_IN_METRIC_SYSTEM =
  "Bitte erfasse die Umrechung mit einer Zieleinheit im metrischen Einheitssystem.";
export const UNIT = "Einheit";
export const UNITS = "Einheiten";
export const DIMENSION = "Dimension";
export const UNIT_ABREVIATION = "Einheit (Abkürzung)";
export const UID = "UID";
export const DENOMINATOR = "Menge von";
export const NUMERATOR = "Menge nach";
export const UNIT_FROM = "Einheit Von";
export const UNIT_TO = "Einheit Nach";

/* =====================================================================
// Abteilungen
// ===================================================================== */
export const CREATE_DEPARTMENT = "Abteilung anlegen";
export const DEPARTMENT_ALREADY_EXISTS =
  "Eine Abteilung mit diesem Namen existiert bereits.";
export const DEPARTMENT_CREATED = (department: string) => {
  return `Abteilung «${department}» wurde angelegt.`;
};

/* =====================================================================
// Material
// ===================================================================== */
export const DIALOG_TITLE_MATERIAL_ADD = "Neues Material anlegen";
export const DIALOG_TITLE_MATERIAL_EDIT = "Material anpassen";
export const DIALOG_TEXT_MATERIAL =
  "Erfasse das neue Material gleich mit den nötigen Eigenschaften.";
export const CHOOSE_MATERIAL_TYPE = "Wähle den Materialtyp aus.";
export const DIALOG_EXPLANATION_MATERIAL_TYPE_CONSUMABLE =
  "Verbrauchsmaterial: Dieses Material ist nach der Zubereitung nicht mehr nutzbar. Beispiel Alupapier, Holzspiesse usw. Dieses Material kann auf die Einkaufsliste übernommen werden. ";
export const DIALOG_EXPLANATION_MATERIAL_TYPE_USAGE =
  "Gebrauchsmaterial: Dieses Material ist üblicherweise in der Küche vorhanden oder kann von zu Hause mitgenommen werden. Diese Art von Material zeichnet sich darin aus, dass es nach einer Verwendung erneut genutzt werden kann. Beispiel Cakeform, Waffeleisen usw. Dieses Material landet auf die Materialliste.";
export const MATERIAL_CREATED = (material: string) =>
  `Material «${material}» wurde angelegt.`;
export const PRODUCT_CONVERTED_TO_MATERIAL = (productName: string) =>
  `Product «${productName}» wurde in ein Material umgewandelt.`;
export const CONVERT_TO_MATERIAL = "Zu Material umwandeln";
export const MATERIAL_TYPE_CONSUMABLE = "Verbrauchsmaterial";
export const MATERIAL_TYPE_USAGE = "Gebrauchsmaterial";
