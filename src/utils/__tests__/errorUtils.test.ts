import type {Mock} from "vitest";
import * as Sentry from "@sentry/react";
import {
  captureUnexpectedError,
  isChunkLoadError,
  isForeignKeyViolationError,
  isForeignKeyViolationOn,
  isJwtExpiredError,
  isMissingSessionError,
  isInvalidCredentialsError,
  isUserAlreadyRegisteredError,
  isRlsViolationError,
  isTransientNetworkError,
  isUniqueViolationError,
  redactSupabaseErrorDetails,
  toError,
} from "../errorUtils";

vi.mock("@sentry/react", () => ({captureException: vi.fn()}));

/* ===================================================================
// ======================== Test-Helfer ==============================
// =================================================================== */

/**
 * Setzt `navigator.onLine` für die Dauer eines Tests und stellt danach den
 * ursprünglichen Wert wieder her.
 *
 * @param online - Gewünschter `navigator.onLine`-Wert.
 * @returns Aufräumfunktion, die den Originalzustand wiederherstellt.
 */
const setNavigatorOnLine = (online: boolean): (() => void) => {
  const original = Object.getOwnPropertyDescriptor(window.navigator, "onLine");
  Object.defineProperty(window.navigator, "onLine", {
    configurable: true,
    get: () => online,
  });
  return () => {
    if (original) {
      Object.defineProperty(window.navigator, "onLine", original);
    } else {
      delete (window.navigator as {onLine?: boolean}).onLine;
    }
  };
};

/* ===================================================================
// ======================== isTransientNetworkError ==================
// =================================================================== */

describe("isTransientNetworkError", () => {
  test("erkennt ein Supabase-Fehlerobjekt mit 'Failed to fetch' in message", () => {
    const supabaseError = {
      code: "",
      details: "TypeError: Failed to fetch\n    at https://chuchipirat.ch/x.js",
      hint: "",
      message: "TypeError: Failed to fetch (api.chuchipirat.ch)",
    };

    expect(isTransientNetworkError(supabaseError)).toBe(true);
  });

  test("erkennt ein Supabase-Fehlerobjekt, das den Netzfehler nur in details trägt", () => {
    const supabaseError = {
      code: "",
      details: "TypeError: Failed to fetch",
      hint: "",
      message: "",
    };

    expect(isTransientNetworkError(supabaseError)).toBe(true);
  });

  test("erkennt einen nativen TypeError('Failed to fetch')", () => {
    expect(isTransientNetworkError(new TypeError("Failed to fetch"))).toBe(
      true,
    );
  });

  test("erkennt 'NetworkError when attempting to fetch resource'", () => {
    expect(
      isTransientNetworkError(
        new Error("NetworkError when attempting to fetch resource."),
      ),
    ).toBe(true);
  });

  test("liefert true, wenn navigator.onLine === false ist (auch bei unspezifischem Fehler)", () => {
    const restore = setNavigatorOnLine(false);
    try {
      expect(isTransientNetworkError(new Error("irgendein Fehler"))).toBe(true);
    } finally {
      restore();
    }
  });

  test("liefert false für einen normalen Anwendungsfehler", () => {
    expect(isTransientNetworkError(new Error("PGRST116"))).toBe(false);
    expect(isTransientNetworkError(new Error("boom"))).toBe(false);
  });

  test("liefert false für einen Supabase-Constraint-Fehler", () => {
    const constraintError = {
      code: "23505",
      details: "Key (id)=(default) already exists.",
      hint: "",
      message: "duplicate key value violates unique constraint",
    };

    expect(isTransientNetworkError(constraintError)).toBe(false);
  });

  test("liefert false für null, undefined und leere Werte", () => {
    expect(isTransientNetworkError(null)).toBe(false);
    expect(isTransientNetworkError(undefined)).toBe(false);
    expect(isTransientNetworkError({})).toBe(false);
    expect(isTransientNetworkError("")).toBe(false);
  });
});

/* ===================================================================
// ======================== toError =================================
// =================================================================== */

describe("toError", () => {
  test("gibt eine echte Error-Instanz unverändert zurück", () => {
    const original = new Error("original");

    expect(toError(original)).toBe(original);
  });

  test("verpackt ein Supabase-Fehlerobjekt in einen Error mit übernommener message", () => {
    const supabaseError = {
      code: "23505",
      details: "Key already exists.",
      hint: "",
      message: "duplicate key value violates unique constraint",
    };

    const result = toError(supabaseError);

    expect(result).toBeInstanceOf(Error);
    expect(result.message).toBe(
      "duplicate key value violates unique constraint",
    );
    expect(result.cause).toBe(supabaseError);
    expect(result.name).toBe("SupabaseError");
  });

  test("nutzt einen Fallback-Text, wenn das Objekt keine message hat", () => {
    const result = toError({foo: "bar"});

    expect(result).toBeInstanceOf(Error);
    expect(result.message).toBe("Unbekannter Fehler (Objekt ohne message)");
    expect(result.name).toBe("Error");
  });

  test("verpackt einen String in einen Error", () => {
    const result = toError("kaputt");

    expect(result).toBeInstanceOf(Error);
    expect(result.message).toBe("kaputt");
  });

  test("liefert einen generischen Error für null/undefined", () => {
    expect(toError(null).message).toBe("Unbekannter Fehler");
    expect(toError(undefined).message).toBe("Unbekannter Fehler");
  });
});

/* ===================================================================
// ======================== isRlsViolationError =====================
// =================================================================== */

describe("isRlsViolationError", () => {
  test("erkennt ein Supabase-Objekt mit code 42501", () => {
    expect(
      isRlsViolationError({
        code: "42501",
        details: null,
        hint: null,
        message:
          'new row violates row-level security policy for table "events"',
      }),
    ).toBe(true);
  });

  test("erkennt die Meldung auch ohne code", () => {
    expect(
      isRlsViolationError(
        new Error(
          'new row violates row-level security policy for table "events"',
        ),
      ),
    ).toBe(true);
  });

  test("liefert false für andere Postgres-Fehler", () => {
    expect(isRlsViolationError({code: "23505", message: "duplicate key"})).toBe(
      false,
    );
    expect(isRlsViolationError(new Error("Failed to fetch"))).toBe(false);
    expect(isRlsViolationError(null)).toBe(false);
  });
});

/* ===================================================================
// ======================== isJwtExpiredError =======================
// =================================================================== */

describe("isJwtExpiredError", () => {
  test("erkennt ein Supabase-Objekt mit code PGRST301", () => {
    expect(
      isJwtExpiredError({
        code: "PGRST301",
        details: null,
        hint: null,
        message: "JWT expired",
      }),
    ).toBe(true);
  });

  test("erkennt die Meldung auch ohne code (z.B. AuthApiError)", () => {
    expect(isJwtExpiredError(new Error("JWT expired"))).toBe(true);
  });

  // Genau die Form aus CHUCHIPIRAT-J2 und -H4: erster Aufruf nach dem
  // Auffrischen des Tokens, der nächste klappt
  test("erkennt «JWT issued at future» als selbstheilend", () => {
    expect(
      isJwtExpiredError({
        code: "PGRST303",
        details: null,
        hint: null,
        message: "JWT issued at future",
      }),
    ).toBe(true);
    expect(isMissingSessionError(new Error("JWT issued at future"))).toBe(true);
  });

  test("liefert false für andere Postgres-/Auth-Fehler", () => {
    expect(
      isJwtExpiredError({code: "42501", message: "row-level security"}),
    ).toBe(false);
    expect(isJwtExpiredError(new Error("Failed to fetch"))).toBe(false);
    expect(isJwtExpiredError(null)).toBe(false);
  });
});

/* ===================================================================
// ======================== isForeignKeyViolationError ================
// =================================================================== */

describe("isUniqueViolationError", () => {
  test("erkennt ein Supabase-Objekt mit code 23505", () => {
    expect(
      isUniqueViolationError({
        code: "23505",
        details: "Key (normalize_name(name))=(zimt) already exists.",
        hint: null,
        message:
          'duplicate key value violates unique constraint "products_name_normalized_key"',
      }),
    ).toBe(true);
  });

  test("erkennt den code auch mit anderer Meldung", () => {
    expect(isUniqueViolationError({code: "23505", message: "doppelt"})).toBe(
      true,
    );
  });

  test("erkennt die Meldung auch ohne code", () => {
    expect(
      isUniqueViolationError(
        new Error(
          'duplicate key value violates unique constraint "materials_name_normalized_key"',
        ),
      ),
    ).toBe(true);
  });

  test("andere Fehler sind keine Verletzung der Eindeutigkeit", () => {
    expect(isUniqueViolationError({code: "23503", message: "fk"})).toBe(false);
    expect(isUniqueViolationError(new Error("Netzwerkfehler"))).toBe(false);
    expect(isUniqueViolationError(null)).toBe(false);
  });
});

describe("isForeignKeyViolationError", () => {
  test("erkennt ein Supabase-Objekt mit code 23503", () => {
    expect(
      isForeignKeyViolationError({
        code: "23503",
        details: 'Key is still referenced from table "event_menue_products".',
        hint: null,
        message:
          'update or delete on table "products" violates foreign key constraint "event_menue_products_product_id_fkey" on table "event_menue_products"',
      }),
    ).toBe(true);
  });

  test("erkennt die Meldung auch ohne code", () => {
    expect(
      isForeignKeyViolationError(
        new Error(
          'update or delete on table "materials" violates foreign key constraint "event_menue_materials_material_id_fkey" on table "event_menue_materials"',
        ),
      ),
    ).toBe(true);
  });

  test("liefert false für andere Postgres-Fehler", () => {
    expect(
      isForeignKeyViolationError({code: "23505", message: "duplicate key"}),
    ).toBe(false);
    expect(isForeignKeyViolationError(new Error("Failed to fetch"))).toBe(
      false,
    );
    expect(isForeignKeyViolationError(null)).toBe(false);
  });
});

/* ===================================================================
// ======================== isForeignKeyViolationOn ==================
// =================================================================== */

describe("isForeignKeyViolationOn", () => {
  /** Fehlerform von PostgREST, wie sie in Sentry ankam (CHUCHIPIRAT-JM). */
  const listGoneError = {
    code: "23503",
    details:
      'Key (list_id)=(list-1) is not present in table "event_shopping_lists".',
    hint: null,
    message:
      'insert or update on table "event_shopping_list_items" violates foreign key constraint "event_shopping_list_items_list_id_fkey"',
  };

  test("erkennt die Verletzung des genannten Fremdschlüssels", () => {
    expect(
      isForeignKeyViolationOn(
        listGoneError,
        "event_shopping_list_items_list_id_fkey",
      ),
    ).toBe(true);
  });

  test("liefert false für einen anderen Fremdschlüssel", () => {
    expect(
      isForeignKeyViolationOn(listGoneError, "event_expenses_budget_id_fkey"),
    ).toBe(false);
  });

  test("liefert false, wenn der Name nur zufällig in einem anderen Fehler vorkommt", () => {
    expect(
      isForeignKeyViolationOn(
        {
          code: "23505",
          message: "duplicate key event_shopping_list_items_list_id_fkey",
        },
        "event_shopping_list_items_list_id_fkey",
      ),
    ).toBe(false);
    expect(
      isForeignKeyViolationOn(null, "event_shopping_list_items_list_id_fkey"),
    ).toBe(false);
  });
});

/* ===================================================================
// ======================== isMissingSessionError ====================
// =================================================================== */

describe("isMissingSessionError", () => {
  test("erkennt 'permission denied for view' (42501, CHUCHIPIRAT-H4)", () => {
    expect(
      isMissingSessionError({
        code: "42501",
        message: "permission denied for view feeds_view",
      }),
    ).toBe(true);
  });

  test("erkennt eine RLS-Verletzung und einen abgelaufenen JWT", () => {
    expect(
      isMissingSessionError({code: "42501", message: "row-level security"}),
    ).toBe(true);
    expect(isMissingSessionError({code: "PGRST301"})).toBe(true);
    expect(isMissingSessionError(new Error("JWT expired"))).toBe(true);
  });

  test("liefert false für Netzfehler und andere Postgres-Fehler", () => {
    expect(isMissingSessionError(new Error("Failed to fetch"))).toBe(false);
    expect(
      isMissingSessionError({code: "23505", message: "duplicate key"}),
    ).toBe(false);
    expect(isMissingSessionError(null)).toBe(false);
  });
});

/* ===================================================================
// ======================== isChunkLoadError =========================
// =================================================================== */

describe("isChunkLoadError", () => {
  test("erkennt die Safari-Meldung (CHUCHIPIRAT-HK)", () => {
    expect(
      isChunkLoadError(new TypeError("Importing a module script failed.")),
    ).toBe(true);
  });

  test("erkennt die Chrome/Edge-Meldung", () => {
    expect(
      isChunkLoadError(
        new TypeError(
          "Failed to fetch dynamically imported module: https://chuchipirat.ch/assets/recipe-abc123.js",
        ),
      ),
    ).toBe(true);
  });

  test("erkennt die Firefox-Meldung", () => {
    expect(
      isChunkLoadError(
        new TypeError("error loading dynamically imported module"),
      ),
    ).toBe(true);
  });

  test("liefert false für andere Fehler", () => {
    expect(isChunkLoadError(new Error("Failed to fetch"))).toBe(false);
    expect(isChunkLoadError(new Error("boom"))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });
});

describe("captureUnexpectedError", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // Regression CHUCHIPIRAT-HX: postgrest-js-Wrapper eines fehlgeschlagenen
  // fetch() auf iOS Safari (Stacktrace in `details`, leerer `code`)
  test("meldet einen vorübergehenden Netzfehler nicht", () => {
    captureUnexpectedError(
      {
        code: "",
        details:
          "CC@https://chuchipirat.ch/assets/index-CyeMH6l_.js:773:16647\nSS@",
        hint: "",
        message: "TypeError: Load failed (api.chuchipirat.ch)",
      },
      {context: "RecipeComments – Kommentare laden fehlgeschlagen"},
    );

    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("meldet eine abgelaufene Sitzung nicht", () => {
    captureUnexpectedError({code: "PGRST301", message: "JWT expired"});

    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test("meldet einen echten Fehler normalisiert und mit Zusatzkontext", () => {
    const supabaseError = {code: "42P01", message: "relation does not exist"};

    captureUnexpectedError(supabaseError, {context: "Test", recipeId: "r-1"});

    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    const [reported, hint] = (Sentry.captureException as Mock).mock.calls[0];
    expect(reported).toBeInstanceOf(Error);
    expect(reported.name).toBe("SupabaseError");
    expect(hint).toEqual({extra: {context: "Test", recipeId: "r-1"}});
  });

  test("übergibt ohne Zusatzkontext keinen Hint", () => {
    const error = new Error("boom");

    captureUnexpectedError(error);

    expect(Sentry.captureException).toHaveBeenCalledWith(error, undefined);
  });
});

/* ===================================================================
// ======================== isInvalidCredentialsError ================
// =================================================================== */

describe("isInvalidCredentialsError", () => {
  // Genau die Form aus CHUCHIPIRAT-J5 (Reauthentifizierung, falsches Passwort)
  test("erkennt den Supabase-AuthApiError mit code invalid_credentials", () => {
    const error = Object.assign(new Error("Invalid login credentials"), {
      name: "AuthApiError",
      code: "invalid_credentials",
      status: 400,
    });

    expect(isInvalidCredentialsError(error)).toBe(true);
  });

  test("erkennt die Meldung auch ohne code", () => {
    expect(
      isInvalidCredentialsError(new Error("Invalid login credentials")),
    ).toBe(true);
  });

  test("liefert false für andere Fehler", () => {
    expect(isInvalidCredentialsError(new Error("Failed to fetch"))).toBe(false);
    expect(isInvalidCredentialsError({code: "email_not_confirmed"})).toBe(
      false,
    );
    expect(isInvalidCredentialsError(null)).toBe(false);
  });
});

/* ===================================================================
// ======================== isUserAlreadyRegisteredError =============
// =================================================================== */

describe("isUserAlreadyRegisteredError", () => {
  // Genau die Form aus CHUCHIPIRAT-J3 (Registrierung mit bestehender Adresse)
  test("erkennt den Supabase-AuthApiError mit code user_already_exists", () => {
    const error = Object.assign(new Error("User already registered"), {
      name: "AuthApiError",
      code: "user_already_exists",
      status: 422,
    });

    expect(isUserAlreadyRegisteredError(error)).toBe(true);
  });

  test("erkennt die Meldung auch ohne code", () => {
    expect(
      isUserAlreadyRegisteredError(new Error("User already registered")),
    ).toBe(true);
  });

  test("liefert false für andere Fehler", () => {
    expect(isUserAlreadyRegisteredError(new Error("Failed to fetch"))).toBe(
      false,
    );
    expect(isUserAlreadyRegisteredError({code: "weak_password"})).toBe(false);
    expect(isUserAlreadyRegisteredError(null)).toBe(false);
  });
});

/* ===================================================================
// ======================== redactSupabaseErrorDetails ===============
// =================================================================== */

describe("redactSupabaseErrorDetails", () => {
  test("entfernt details und hint, behält code und message", () => {
    const event = {
      extra: {
        __serialized__: {
          code: "23514",
          message: 'new row violates check constraint "iban_check"',
          details: "Failing row contains (uid, Teststrasse 1, CH93 0076)",
          hint: "irgendein Hinweis",
        },
      },
    };

    const result = redactSupabaseErrorDetails(event);

    expect(result.extra.__serialized__).toEqual({
      code: "23514",
      message: 'new row violates check constraint "iban_check"',
      details: "[entfernt]",
      hint: "[entfernt]",
    });
  });

  test("lässt leere Felder unverändert (null bleibt sichtbar)", () => {
    const event = {
      extra: {__serialized__: {code: "42P01", details: null, hint: null}},
    };

    redactSupabaseErrorDetails(event);

    expect(event.extra.__serialized__).toEqual({
      code: "42P01",
      details: null,
      hint: null,
    });
  });

  test("lässt Events ohne serialisiertes Objekt unverändert", () => {
    const withoutExtra: {message: string; extra?: Record<string, unknown>} = {
      message: "boom",
    };
    const withOtherExtra = {extra: {context: "Test"}};

    expect(redactSupabaseErrorDetails(withoutExtra)).toEqual({
      message: "boom",
    });
    expect(redactSupabaseErrorDetails(withOtherExtra)).toEqual({
      extra: {context: "Test"},
    });
  });
});
