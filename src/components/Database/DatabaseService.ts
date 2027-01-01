import {AuthService} from "./AuthService";
import {UserRepository} from "./Repository/UserRepository";
import {UserPaymentDetailsRepository} from "./Repository/UserPaymentDetailsRepository";
import {UserStorageRepository} from "./Repository/UserStorageRepository";
import {EventStorageRepository} from "./Repository/EventStorageRepository";
import {GlobalSettingsRepository} from "./Repository/GlobalSettingsRepository";
import {SystemMessageRepository} from "./Repository/SystemMessageRepository";
import {DepartmentRepository} from "./Repository/DepartmentRepository";
import {UnitRepository} from "./Repository/UnitRepository";
import {MaterialRepository} from "./Repository/MaterialRepository";
import {ProductRepository} from "./Repository/ProductRepository";
import {ProductSynonymRepository} from "./Repository/ProductSynonymRepository";
import {UnitConversionBasicRepository} from "./Repository/UnitConversionBasicRepository";
import {UnitConversionProductRepository} from "./Repository/UnitConversionProductRepository";
import {RecipeRepository} from "./Repository/RecipeRepository";
import {RecipeIngredientRepository} from "./Repository/RecipeIngredientRepository";
import {RecipePreparationStepRepository} from "./Repository/RecipePreparationStepRepository";
import {RecipeMaterialRepository} from "./Repository/RecipeMaterialRepository";
import {RecipeRatingRepository} from "./Repository/RecipeRatingRepository";
import {RecipeCommentRepository} from "./Repository/RecipeCommentRepository";
import {EventRepository} from "./Repository/EventRepository";
import {EventGroupConfigRepository} from "./Repository/EventGroupConfigRepository";
import {MenuplanRepository} from "./Repository/MenuplanRepository";
import {UsedRecipeListRepository} from "./Repository/UsedRecipeListRepository";
import {ShoppingListRepository} from "./Repository/ShoppingListRepository";
import {MaterialListRepository} from "./Repository/MaterialListRepository";
import {ExpenseRepository} from "./Repository/ExpenseRepository";
import {BudgetRepository} from "./Repository/BudgetRepository";
import {RequestRepository} from "./Repository/RequestRepository";
import {RequestCommentRepository} from "./Repository/RequestCommentRepository";
import {FeedRepository} from "./Repository/FeedRepository";
import {DonationRepository} from "./Repository/DonationRepository";
import {StatsRepository} from "./Repository/StatsRepository";
import {AdminOperationsRepository} from "./Repository/AdminOperationsRepository";
import {CronJobLogRepository} from "./Repository/CronJobLogRepository";
import {MailLogRepository} from "./Repository/MailLogRepository";
import {ExpenseStorageRepository} from "./Repository/ExpenseStorageRepository";
import {ItemCreationLogRepository} from "./Repository/ItemCreationLogRepository";
import {ItemDecisionLogRepository} from "./Repository/ItemDecisionLogRepository";
import {ProductNameWordRepository} from "./Repository/ProductNameWordRepository";
import {ItemAliasRepository} from "./Repository/ItemAliasRepository";
/* =====================================================================
// DatabaseService — Zentraler Einstiegspunkt für Datenbankzugriff
// Bündelt alle Repository-Instanzen und den AuthService.
// Admin-Operationen laufen über SECURITY DEFINER Funktionen in der DB.
// ===================================================================== */

/**
 * Zentraler Service für den Zugriff auf die Supabase/Postgres-Datenbank.
 *
 * Bündelt alle Repository-Instanzen und den AuthService und wird über
 * den DatabaseContext in der App bereitgestellt. Entspricht dem
 * Firebase-Pendant `firebase.user`, `firebase.event` usw. — nur mit
 * Repository-Pattern.
 *
 * @property auth - Service für Supabase Auth Operationen
 * @property users - Repository für Benutzer-CRUD-Operationen (RLS aktiv)
 * @property userPaymentDetails - Repository für Zahlungsdetails eines Benutzers
 * @property globalSettings - Repository für globale Einstellungen
 * @property systemMessages - Repository für Systemmeldungen
 * @property departments - Repository für Abteilungen
 * @property units - Repository für Einheiten
 * @property materials - Repository für Materialien
 * @property products - Repository für Produkte
 * @property productSynonyms - Repository für Produkt-Synonyme
 * @property productNameWords - Repository für Wortliste für den Namensabgleich
 * @property itemAliases - Repository für Aliasse von Produkten und Materialien
 * @property itemCreationLogs - Repository für das Anlegen-Protokoll (Produkte und Materialien)
 * @property itemDecisionLogs - Repository für die Historie der Admin-Entscheide (nur lesen)
 * @property unitConversionBasic - Repository für Standard-Einheitenumrechnungen
 * @property unitConversionProducts - Repository für produktspezifische Einheitenumrechnungen
 * @property recipes - Repository für Rezept-Kopfdaten
 * @property recipeIngredients - Repository für Rezept-Zutaten und Abschnitts-Trennzeilen
 * @property recipePreparationSteps - Repository für Zubereitungsschritte
 * @property recipeMaterials - Repository für Materialpositionen
 * @property recipeRatings - Repository für Rezeptbewertungen
 * @property recipeComments - Repository für Rezeptkommentare
 * @property events - Repository für Events (Kopfdaten, Köche, Zeitscheiben)
 * @property eventGroupConfig - Repository für die Gruppenconfig eines Events
 * @property menuplan - Repository für den Menuplan eines Events
 * @property usedRecipeLists - Repository für benannte Rezeptlisten eines Events
 * @property shoppingLists - Repository für Einkaufslisten eines Events
 * @property materialLists - Repository für Materiallisten eines Events
 * @property expenses - Repository für Ausgaben eines Events
 * @property budgets - Repository für Budgets eines Events
 * @property requests - Repository für Anträge (Rezept-Veröffentlichung, Fehlermeldungen)
 * @property requestComments - Repository für Antrags-Kommentare
 * @property feeds - Repository für Feed-Einträge (Aktivitätsübersicht)
 * @property donations - Repository für Spenden (Payrexx-Integration)
 * @property stats - Repository für Plattform-Statistiken (KPIs)
 * @property adminOps - Repository für Admin-Operationen (Merge, Convert, Where-Used)
 * @property storage - Storage-Repositories für Datei-Uploads (Bilder etc.)
 */
export class DatabaseService {
  auth: AuthService;
  users: UserRepository;
  userPaymentDetails: UserPaymentDetailsRepository;
  globalSettings: GlobalSettingsRepository;
  systemMessages: SystemMessageRepository;
  departments: DepartmentRepository;
  units: UnitRepository;
  materials: MaterialRepository;
  products: ProductRepository;
  productSynonyms: ProductSynonymRepository;
  productNameWords: ProductNameWordRepository;
  itemAliases: ItemAliasRepository;
  itemCreationLogs: ItemCreationLogRepository;
  itemDecisionLogs: ItemDecisionLogRepository;
  unitConversionBasic: UnitConversionBasicRepository;
  unitConversionProducts: UnitConversionProductRepository;
  recipes: RecipeRepository;
  recipeIngredients: RecipeIngredientRepository;
  recipePreparationSteps: RecipePreparationStepRepository;
  recipeMaterials: RecipeMaterialRepository;
  recipeRatings: RecipeRatingRepository;
  recipeComments: RecipeCommentRepository;
  events: EventRepository;
  eventGroupConfig: EventGroupConfigRepository;
  menuplan: MenuplanRepository;
  usedRecipeLists: UsedRecipeListRepository;
  shoppingLists: ShoppingListRepository;
  materialLists: MaterialListRepository;
  expenses: ExpenseRepository;
  budgets: BudgetRepository;
  requests: RequestRepository;
  requestComments: RequestCommentRepository;
  feeds: FeedRepository;
  donations: DonationRepository;
  stats: StatsRepository;
  adminOps: AdminOperationsRepository;
  cronJobLog: CronJobLogRepository;
  mailLog: MailLogRepository;
  storage: {
    users: UserStorageRepository;
    events: EventStorageRepository;
    expenses: ExpenseStorageRepository;
  };

  constructor() {
    this.auth = new AuthService();
    this.users = new UserRepository();
    this.userPaymentDetails = new UserPaymentDetailsRepository();
    this.globalSettings = new GlobalSettingsRepository();
    this.systemMessages = new SystemMessageRepository();
    this.departments = new DepartmentRepository();
    this.units = new UnitRepository();
    this.materials = new MaterialRepository();
    this.products = new ProductRepository();
    this.productSynonyms = new ProductSynonymRepository();
    this.productNameWords = new ProductNameWordRepository();
    this.itemAliases = new ItemAliasRepository();
    this.itemCreationLogs = new ItemCreationLogRepository();
    this.itemDecisionLogs = new ItemDecisionLogRepository();
    this.unitConversionBasic = new UnitConversionBasicRepository();
    this.unitConversionProducts = new UnitConversionProductRepository();
    this.recipes = new RecipeRepository();
    this.recipeIngredients = new RecipeIngredientRepository();
    this.recipePreparationSteps = new RecipePreparationStepRepository();
    this.recipeMaterials = new RecipeMaterialRepository();
    this.recipeRatings = new RecipeRatingRepository();
    this.recipeComments = new RecipeCommentRepository();
    this.events = new EventRepository();
    this.eventGroupConfig = new EventGroupConfigRepository();
    this.menuplan = new MenuplanRepository();
    this.usedRecipeLists = new UsedRecipeListRepository();
    this.shoppingLists = new ShoppingListRepository();
    this.materialLists = new MaterialListRepository();
    this.expenses = new ExpenseRepository();
    this.budgets = new BudgetRepository();
    this.requests = new RequestRepository();
    this.requestComments = new RequestCommentRepository();
    this.feeds = new FeedRepository();
    this.donations = new DonationRepository();
    this.stats = new StatsRepository();
    this.adminOps = new AdminOperationsRepository();
    this.cronJobLog = new CronJobLogRepository();
    this.mailLog = new MailLogRepository();
    this.storage = {
      users: new UserStorageRepository(),
      events: new EventStorageRepository(),
      expenses: new ExpenseStorageRepository(),
    };
  }
}

export default DatabaseService;
