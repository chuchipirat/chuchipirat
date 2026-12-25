/**
 * Unit-Tests für DatabaseService.
 *
 * Testet die zentrale Service-Klasse, die alle Repository-Instanzen bündelt:
 * Konstruktion, Property-Initialisierung und bedingtes Admin-Client-Verhalten.
 */

/* ===================================================================
// ======================== Mock-Setup ================================
// =================================================================== */

/** Dummy-Klassen, um die echten Importe abzufangen.
 * `vi.hoisted`, weil die `vi.mock`-Factories vor den Importen laufen. */
const {
  MockAuthService,
  MockUserRepository,
  MockGlobalSettingsRepository,
  MockSystemMessageRepository,
  MockDepartmentRepository,
  MockUnitRepository,
  MockMaterialRepository,
  MockProductRepository,
  MockUnitConversionBasicRepository,
  MockUnitConversionProductRepository,
  MockUserStorageRepository,
} = vi.hoisted(() => ({
  MockAuthService: vi.fn(),
  MockUserRepository: vi.fn(),
  MockGlobalSettingsRepository: vi.fn(),
  MockSystemMessageRepository: vi.fn(),
  MockDepartmentRepository: vi.fn(),
  MockUnitRepository: vi.fn(),
  MockMaterialRepository: vi.fn(),
  MockProductRepository: vi.fn(),
  MockUnitConversionBasicRepository: vi.fn(),
  MockUnitConversionProductRepository: vi.fn(),
  MockUserStorageRepository: vi.fn(),
}));

vi.mock("../AuthService", () => ({
  AuthService: MockAuthService,
}));
vi.mock("../Repository/UserRepository", () => ({
  UserRepository: MockUserRepository,
}));
vi.mock("../Repository/GlobalSettingsRepository", () => ({
  GlobalSettingsRepository: MockGlobalSettingsRepository,
}));
vi.mock("../Repository/SystemMessageRepository", () => ({
  SystemMessageRepository: MockSystemMessageRepository,
}));
vi.mock("../Repository/DepartmentRepository", () => ({
  DepartmentRepository: MockDepartmentRepository,
}));
vi.mock("../Repository/UnitRepository", () => ({
  UnitRepository: MockUnitRepository,
}));
vi.mock("../Repository/MaterialRepository", () => ({
  MaterialRepository: MockMaterialRepository,
}));
vi.mock("../Repository/ProductRepository", () => ({
  ProductRepository: MockProductRepository,
}));
vi.mock("../Repository/UnitConversionBasicRepository", () => ({
  UnitConversionBasicRepository: MockUnitConversionBasicRepository,
}));
vi.mock("../Repository/UnitConversionProductRepository", () => ({
  UnitConversionProductRepository: MockUnitConversionProductRepository,
}));
vi.mock("../Repository/UserStorageRepository", () => ({
  UserStorageRepository: MockUserStorageRepository,
}));

vi.mock("../supabaseClient", () => ({supabase: undefined}));

import {DatabaseService} from "../DatabaseService";

/* ===================================================================
// ======================== Tests =====================================
// =================================================================== */

beforeEach(() => {
  vi.clearAllMocks();
});

describe("DatabaseService", () => {
  describe("Konstruktor — Repositories initialisieren", () => {
    test("AuthService wird instanziiert", () => {
      const service = new DatabaseService();

      expect(MockAuthService).toHaveBeenCalledTimes(1);
      expect(service.auth).toBeDefined();
    });

    test("UserRepository wird instanziiert", () => {
      const service = new DatabaseService();

      expect(MockUserRepository).toHaveBeenCalledTimes(1);
      expect(service.users).toBeDefined();
    });

    test("GlobalSettingsRepository wird instanziiert", () => {
      const service = new DatabaseService();

      expect(MockGlobalSettingsRepository).toHaveBeenCalledTimes(1);
      expect(service.globalSettings).toBeDefined();
    });

    test("SystemMessageRepository wird instanziiert", () => {
      const service = new DatabaseService();

      expect(MockSystemMessageRepository).toHaveBeenCalledTimes(1);
      expect(service.systemMessages).toBeDefined();
    });

    test("DepartmentRepository wird instanziiert", () => {
      const service = new DatabaseService();

      expect(MockDepartmentRepository).toHaveBeenCalledTimes(1);
      expect(service.departments).toBeDefined();
    });

    test("UnitRepository wird instanziiert", () => {
      const service = new DatabaseService();

      expect(MockUnitRepository).toHaveBeenCalledTimes(1);
      expect(service.units).toBeDefined();
    });

    test("MaterialRepository wird instanziiert", () => {
      const service = new DatabaseService();

      expect(MockMaterialRepository).toHaveBeenCalledTimes(1);
      expect(service.materials).toBeDefined();
    });

    test("ProductRepository wird instanziiert", () => {
      const service = new DatabaseService();

      expect(MockProductRepository).toHaveBeenCalledTimes(1);
      expect(service.products).toBeDefined();
    });

    test("UnitConversionBasicRepository wird instanziiert", () => {
      const service = new DatabaseService();

      expect(MockUnitConversionBasicRepository).toHaveBeenCalledTimes(1);
      expect(service.unitConversionBasic).toBeDefined();
    });

    test("UnitConversionProductRepository wird instanziiert", () => {
      const service = new DatabaseService();

      expect(MockUnitConversionProductRepository).toHaveBeenCalledTimes(1);
      expect(service.unitConversionProducts).toBeDefined();
    });

    test("UserStorageRepository wird für storage.users instanziiert", () => {
      const service = new DatabaseService();

      // Einmal für regulären Client
      expect(MockUserStorageRepository).toHaveBeenCalled();
      expect(service.storage).toBeDefined();
      expect(service.storage.users).toBeDefined();
    });
  });

});
