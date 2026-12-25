/**
 * Unit-Tests für BudgetRepository.ts.
 *
 * Testet toRow/toDomain-Mapping sowie die Convenience-Methoden
 * getAllBudgets(), createBudget() und saveAllBudgets().
 */

import {BudgetRepository} from "../BudgetRepository";
import {
  BudgetDomain,
  BudgetIcon,
  BudgetRow,
  BudgetType,
} from "../../../Event/ExpenseTracking/Budget/budget.types";
import {STORAGE_OBJECT_PROPERTY} from "../../../Shared/sessionStorageHandler.class";
import {createSupabaseMock} from "../__mocks__/supabaseMock";
import {AuthUser} from "../../../Session/authUser.class";

// SessionStorageHandler mocken, damit Caching die Tests nicht beeinflusst
vi.mock("../../../Shared/sessionStorageHandler.class", async () => {
  const actual = await vi.importActual<
    typeof import("../../../Shared/sessionStorageHandler.class")
  >("../../../Shared/sessionStorageHandler.class");
  return {
    ...actual,
    SessionStorageHandler: {
      getDocument: vi.fn().mockReturnValue(null),
      upsertDocument: vi.fn(),
      deleteDocument: vi.fn(),
      updateDocumentField: vi.fn(),
      incrementFieldValue: vi.fn(),
    },
  };
});
/* =====================================================================
// Test-Daten
// ===================================================================== */

const testRow: BudgetRow = {
  id: "budget-uuid-001",
  event_id: "event-uuid-001",
  name: "Test Budget",
  budget_type: BudgetType.FIXED_AMOUNT,
  amount_in_cents: 10000,
  currency: "CHF",
  icon: BudgetIcon.KITCHEN,
};

const testDomain: BudgetDomain = {
  id: "budget-uuid-001",
  eventId: "event-uuid-001",
  name: "Test Budget",
  budgetType: BudgetType.FIXED_AMOUNT,
  amountInCents: 10000,
  currency: "CHF",
  icon: BudgetIcon.KITCHEN,
};

const authUser = {uid: "auth-uuid-123"} as AuthUser;

/* =====================================================================
// Tests
// ===================================================================== */
describe("BudgetRepository", () => {
  let repo: BudgetRepository;
  let supabaseMock: ReturnType<typeof createSupabaseMock>;

  beforeEach(() => {
    supabaseMock = createSupabaseMock();
    repo = new BudgetRepository();
    (repo as any).client = supabaseMock.client;
  });

  /* ------------------------------------------
  // Grundlegende Properties
  // ------------------------------------------ */
  test("tableName ist 'event_budgets'", () => {
    expect(repo.tableName).toBe("event_budgets");
  });

  test("getCacheConfig() gibt EVENT_BUDGETS zurück", () => {
    expect(repo.getCacheConfig()).toBe(STORAGE_OBJECT_PROPERTY.EVENT_BUDGETS);
  });

  /* ------------------------------------------
  // toRow / toDomain
  // ------------------------------------------ */
  describe("toRow() / toDomain()", () => {
    test("toRow(): Domain → DB-Zeile (ohne id)", () => {
      const row = repo.toRow(testDomain);
      expect(row.name).toBe("Test Budget");
      expect(row.event_id).toBe("event-uuid-001");
      expect(row.budget_type).toBe(BudgetType.FIXED_AMOUNT);
      expect(row.amount_in_cents).toBe(10000);
      expect(row.currency).toBe("CHF");
      // id darf nicht mitgesendet werden
      expect(row.id).toBeUndefined();
    });

    test("toDomain(): DB-Zeile → Domain (mit uid)", () => {
      const domain = repo.toDomain(testRow);
      expect(domain.id).toBe(testRow.id);
      expect(domain.name).toBe("Test Budget");
      expect(domain.eventId).toBe("event-uuid-001");
      expect(domain.budgetType).toBe(BudgetType.FIXED_AMOUNT);
      expect(domain.amountInCents).toBe(10000);
      expect(domain.currency).toBe("CHF");
    });

    test("Roundtrip: toRow → toDomain ergibt Ursprungswerte", () => {
      const row = repo.toRow(testDomain) as BudgetRow;
      row.id = testDomain.id;
      row.created_at = "2026-01-01T00:00:00Z";
      row.created_by = "";
      row.updated_at = "2026-01-01T00:00:00Z";
      row.updated_by = "";
      const domain = repo.toDomain(row);
      expect(domain).toEqual(testDomain);
    });
  });
  /* ------------------------------------------
  // getBudgetsForEvent()
  // ------------------------------------------ */
  describe("getBudgetsForEvent()", () => {
    test("Ruft alle Budgets eines Anlasses ab", async () => {
      // findMany() endet mit order() — order() muss thenable sein
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: [testRow],
        error: null,
      });

      const result = await repo.getBudgetsForEvent("event-uuid-001");

      expect(supabaseMock.queryMock.select).toHaveBeenCalled();
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "event_id",
        "event-uuid-001",
      );
      expect(result.length).toBe(1);
      expect(result[0].id).toBe("budget-uuid-001");
    });

    test("Fehler bei getBudgetsForEvent() werfen", async () => {
      supabaseMock.queryMock.order = vi.fn().mockResolvedValue({
        data: null,
        error: {message: "Select failed"},
      });

      await expect(repo.getBudgetsForEvent("event-uuid-001")).rejects.toEqual({
        message: "Select failed",
      });
    });
  });

  /* ------------------------------------------
  // createBudget()
  // ------------------------------------------ */
  describe("createBudget()", () => {
    test("Erstellt ein neues Budget", async () => {
      const insertedRow: BudgetRow = {
        ...testRow,
        id: "new-budget-uuid",
      };
      supabaseMock.queryMock.single.mockResolvedValue({
        data: insertedRow,
        error: null,
      });

      const result = await repo.createBudget(testDomain, authUser);

      expect(supabaseMock.queryMock.insert).toHaveBeenCalled();
      const insertArg = supabaseMock.queryMock.insert.mock.calls[0][0];
      expect(insertArg.name).toBe("Test Budget");
      expect(insertArg.event_id).toBe("event-uuid-001");
      expect(insertArg.budget_type).toBe(BudgetType.FIXED_AMOUNT);
      expect(insertArg.amount_in_cents).toBe(10000);
      expect(insertArg.currency).toBe("CHF");
      expect(result.id).toBe("new-budget-uuid");
    });

    test("Fehler bei createBudget() werfen", async () => {
      supabaseMock.queryMock.single.mockResolvedValue({
        data: null,
        error: {message: "Insert failed"},
      });

      await expect(repo.createBudget(testDomain, authUser)).rejects.toEqual({
        message: "Insert failed",
      });
    });
  });
  /* ------------------------------------------
  // updateBudget()
  // ------------------------------------------ */
  describe("updateBudget()", () => {
    test("Aktualisiert ein einzelnes Budget per update()", async () => {
      supabaseMock.queryMock.single.mockResolvedValue({
        data: testRow,
        error: null,
      });

      const result = await repo.updateBudget(testDomain, authUser);

      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "id",
        testDomain.id,
      );
      expect(result.id).toBe(testDomain.id);
      expect(result.name).toBe("Test Budget");
    });
  });
  /* ------------------------------------------
  // deleteBudget()
  // ------------------------------------------ */
  describe("deleteBudget", () => {
    it("should delete a budget by id", async () => {
      supabaseMock.queryMock.eq.mockResolvedValue({data: null, error: null});

      await repo.deleteBudget("budget-001");

      expect(supabaseMock.client.from).toHaveBeenCalledWith("event_budgets");
      expect(supabaseMock.queryMock.delete).toHaveBeenCalled();
      expect(supabaseMock.queryMock.eq).toHaveBeenCalledWith(
        "id",
        "budget-001",
      );
    });

    it("should throw on error", async () => {
      supabaseMock.queryMock.eq.mockResolvedValue({
        data: null,
        error: {message: "Delete failed"},
      });

      await expect(repo.deleteBudget("budget-001")).rejects.toEqual({
        message: "Delete failed",
      });
    });
  });
});

/* =====================================================================
// subscribeToBudgets
// ===================================================================== */
describe("BudgetRepository.subscribeToBudgets", () => {
  const EVENT_ID = "event-uuid-001";
  let repo: BudgetRepository;
  let supabaseMock: ReturnType<typeof createSupabaseMock>;

  /**
   * Chainbarer Channel-Mock: `on` und `subscribe` geben den Channel zurück,
   * wie beim echten Supabase-Client. So lassen sich die übergebenen
   * Callbacks später aus `mock.calls` auslesen und selbst aufrufen.
   */
  const createMockChannel = () => ({
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn().mockReturnThis(),
  });

  beforeEach(() => {
    supabaseMock = createSupabaseMock();
    repo = new BudgetRepository();
    (repo as any).client = supabaseMock.client;
  });

  // Das Reconnect-/Backoff-Verhalten selbst ist in realtimeSubscription.test.ts
  // getestet — hier wird nur geprüft, dass das Repository richtig verdrahtet ist.
  test("abonniert die Tabelle event_budgets, gefiltert auf das Event", () => {
    const channel = createMockChannel();
    supabaseMock.client.channel.mockReturnValue(channel);

    repo.subscribeToBudgets(EVENT_ID, vi.fn(), vi.fn());

    expect(supabaseMock.client.channel).toHaveBeenCalledWith(
      `budgets:${EVENT_ID}`,
    );
    expect(channel.on).toHaveBeenCalledWith(
      "postgres_changes",
      expect.objectContaining({
        event: "*",
        schema: "public",
        table: "event_budgets",
        filter: `event_id=eq.${EVENT_ID}`,
      }),
      expect.any(Function),
    );
    expect(channel.subscribe).toHaveBeenCalledTimes(1);
  });

  test("ruft onChange bei einer Änderung in der Tabelle auf", () => {
    const channel = createMockChannel();
    supabaseMock.client.channel.mockReturnValue(channel);
    const onChange = vi.fn();

    repo.subscribeToBudgets(EVENT_ID, onChange, vi.fn());

    // Der dritte Parameter von channel.on(...) ist der Handler für DB-Änderungen
    const changeHandler = channel.on.mock.calls[0][2];
    changeHandler({eventType: "UPDATE"});

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test("ruft onChange beim ersten Verbindungsaufbau nicht auf", () => {
    const channel = createMockChannel();
    supabaseMock.client.channel.mockReturnValue(channel);
    const onChange = vi.fn();

    repo.subscribeToBudgets(EVENT_ID, onChange, vi.fn());

    // Der Callback von channel.subscribe(...) meldet den Verbindungsstatus
    const statusCallback = channel.subscribe.mock.calls[0][0];
    statusCallback("SUBSCRIBED");

    expect(onChange).not.toHaveBeenCalled();
  });

  test("unsubscribe entfernt den Channel", () => {
    const channel = createMockChannel();
    supabaseMock.client.channel.mockReturnValue(channel);

    const {unsubscribe} = repo.subscribeToBudgets(EVENT_ID, vi.fn(), vi.fn());
    unsubscribe();

    expect(supabaseMock.client.removeChannel).toHaveBeenCalledWith(channel);
  });
});
