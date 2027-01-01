import CabinOutlined from "@mui/icons-material/CabinOutlined";
import CategoryOutlined from "@mui/icons-material/CategoryOutlined";
import CelebrationOutlined from "@mui/icons-material/CelebrationOutlined";
import CleaningServicesOutlined from "@mui/icons-material/CleaningServicesOutlined";
import DirectionsBusOutlined from "@mui/icons-material/DirectionsBusOutlined";
import HandymanOutlined from "@mui/icons-material/HandymanOutlined";
import HealthAndSafetyOutlined from "@mui/icons-material/HealthAndSafetyOutlined";
import LocalBarOutlined from "@mui/icons-material/LocalBarOutlined";
import LocalGroceryStoreOutlined from "@mui/icons-material/LocalGroceryStoreOutlined";
import RestaurantOutlined from "@mui/icons-material/RestaurantOutlined";
import SportsSoccerOutlined from "@mui/icons-material/SportsSoccerOutlined";
import StorefrontOutlined from "@mui/icons-material/StorefrontOutlined";

import {BudgetIcon} from "./budget.types";

/**
 * Ordnet jedem {@link BudgetIcon} die passende MUI-Icon-Komponente zu.
 * Als `Record` typisiert, damit der Compiler eine fehlende Zuordnung meldet,
 * sobald dem Enum (und der DB) ein neues Icon hinzugefügt wird.
 */
export const BUDGET_ICON_MAP: Record<BudgetIcon, React.ElementType> = {
  [BudgetIcon.KITCHEN]: RestaurantOutlined,
  [BudgetIcon.GROCERIES]: LocalGroceryStoreOutlined,
  [BudgetIcon.BEVERAGES]: LocalBarOutlined,
  [BudgetIcon.KIOSK]: StorefrontOutlined,
  [BudgetIcon.THEME]: CelebrationOutlined,
  [BudgetIcon.MATERIAL]: HandymanOutlined,
  [BudgetIcon.TRANSPORT]: DirectionsBusOutlined,
  [BudgetIcon.ACCOMMODATION]: CabinOutlined,
  [BudgetIcon.ACTIVITIES]: SportsSoccerOutlined,
  [BudgetIcon.SAFETY]: HealthAndSafetyOutlined,
  [BudgetIcon.CLEANING]: CleaningServicesOutlined,
  [BudgetIcon.OTHER]: CategoryOutlined,
};
