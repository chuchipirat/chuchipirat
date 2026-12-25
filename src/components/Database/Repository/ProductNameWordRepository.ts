/**
 * ProductNameWordRepository — Repository für die Wortliste des Namensabgleichs.
 *
 * Verwaltet die Tabelle `product_name_words`: Detail-Wörter, Eigenschaften,
 * Marken, Kein-Produkt-Wörter und Füllwörter, die beim Anlegen von Produkten
 * und Materialien Hinweise auslösen. Lesen dürfen alle Angemeldeten, pflegen
 * nur Admins und Community-Leader (RLS).
 *
 * @example
 * const nameWords = await database.productNameWords.getAllNameWords();
 */
import {SupabaseClient} from "@supabase/supabase-js";
import {BaseRepository} from "./BaseRepository";
import {
  STORAGE_OBJECT_PROPERTY,
  StorageObjectProperty,
} from "../../Shared/sessionStorageHandler.class";
import {
  NameProperty,
  NameWordKind,
} from "../../Product/Matching/productMatching.types";
import {AuthUser} from "../../Session/authUser.class";

/**
 * Ein Eintrag der Wortliste (camelCase).
 *
 * Leere Felder sind `null` wie in der Tabelle; für die Abgleich-Logik werden
 * sie beim Bau der Regeln weggelassen.
 */
export type ProductNameWordDomain = {
  /** ID der Zeile. */
  uid: string;
  /** Wort in Originalschreibweise, darf mehrwortig sein («plant based»). */
  word: string;
  /** Art des Eintrags. */
  kind: NameWordKind;
  /** Ausgedrückte Eigenschaft, nur bei der Art `property`, sonst `null`. */
  property: NameProperty | null;
  /** Allgemeiner Begriff zu einer Marke, z.B. «Frischkäse»; sonst `null`. */
  genericTerm: string | null;
};

/**
 * Zeile der Tabelle `product_name_words` (snake_case), vollständig mit den
 * Audit-Spalten. Ohne Index-Signatur, damit vertippte Spalten auffallen.
 */
export type ProductNameWordRow = {
  id: string;
  word: string;
  kind: NameWordKind;
  property: NameProperty | null;
  generic_term: string | null;
  created_at: string;
  created_by: string | null;
  updated_at: string;
  updated_by: string | null;
};

/**
 * Lesen und Pflegen der Wortliste.
 *
 * Nicht gecacht, weil mehrere Admins dieselbe Liste pflegen. Fehler der
 * Datenbank (z.B. `23505`, wenn das Wort normalisiert schon existiert) werden
 * unverändert weitergeworfen; was sie bedeuten, entscheidet die Oberfläche.
 */
export class ProductNameWordRepository extends BaseRepository<
  ProductNameWordDomain,
  ProductNameWordRow
> {
  tableName = "product_name_words";

  /**
   * @param client Supabase-Client; ohne Angabe der Standard-Client (Tests geben einen Mock mit).
   */
  constructor(client?: SupabaseClient) {
    super(client);
  }

  /**
   * Wandelt einen Eintrag in eine Tabellenzeile um.
   *
   * Ohne `id` und Audit-Spalten: Die Datenbank setzt sie, und die
   * INSERT-Policy prüft `created_by` gegen die angemeldete Person.
   *
   * @param domain Eintrag (camelCase).
   * @returns Zeile mit `word`, `kind`, `property`, `generic_term`.
   */
  toRow(domain: ProductNameWordDomain): Partial<ProductNameWordRow> {
    return {
      word: domain.word,
      kind: domain.kind,
      property: domain.property,
      generic_term: domain.genericTerm,
    };
  }

  /**
   * Wandelt eine Tabellenzeile in einen Eintrag um; Audit-Spalten fallen weg.
   *
   * @param row Zeile aus `product_name_words`.
   * @returns Eintrag mit `uid` aus `id`.
   */
  toDomain(row: ProductNameWordRow): ProductNameWordDomain {
    return {
      uid: row.id,
      word: row.word,
      kind: row.kind,
      property: row.property,
      genericTerm: row.generic_term,
    };
  }

  /**
   * Die Wortliste wird nie gecacht.
   *
   * @returns `STORAGE_OBJECT_PROPERTY.NONE`.
   */
  getCacheConfig(): StorageObjectProperty {
    return STORAGE_OBJECT_PROPERTY.NONE;
  }

  /**
   * Lädt alle Einträge, alphabetisch nach Wort.
   *
   * @returns Alle Einträge der Wortliste.
   * @throws {PostgrestError} Wenn die Abfrage scheitert.
   * @example
   * const nameWords = await repo.getAllNameWords();
   */
  async getAllNameWords(): Promise<ProductNameWordDomain[]> {
    return this.findMany({
      orderBy: {field: "word", direction: "asc"},
    });
  }

  /**
   * Fügt einen neuen Eintrag ein.
   *
   * @param nameWord Eintrag ohne `uid` (die Datenbank vergibt sie).
   * @param authUser Angemeldete Person (nur für die Schnittstelle von `insert`).
   * @returns Der gespeicherte Eintrag mit neuer `uid`.
   * @throws {PostgrestError} Bei `23505`, wenn das Wort normalisiert schon
   * existiert, bei `23514`, wenn Art und Eigenschaft nicht zusammenpassen.
   * @example
   * await repo.insertNameWord(
   *   {word: "gehackt", kind: NameWordKind.DETAIL, property: null, genericTerm: null},
   *   authUser,
   * );
   */
  async insertNameWord(
    nameWord: Omit<ProductNameWordDomain, "uid">,
    authUser: AuthUser,
  ): Promise<ProductNameWordDomain> {
    const {value} = await this.insert({
      value: {...nameWord, uid: ""},
      authUser,
    });
    return value;
  }

  /**
   * Überschreibt Wort, Art, Eigenschaft und Begriff eines Eintrags.
   *
   * @param nameWord Eintrag mit `uid` der zu ändernden Zeile.
   * @param authUser Angemeldete Person (nur für die Schnittstelle von `update`).
   * @returns Der gespeicherte Eintrag.
   * @throws {PostgrestError} Wenn die Datenbank die Änderung ablehnt.
   * @example
   * await repo.updateNameWord({...nameWord, kind: NameWordKind.FILLER}, authUser);
   */
  async updateNameWord(
    nameWord: ProductNameWordDomain,
    authUser: AuthUser,
  ): Promise<ProductNameWordDomain> {
    return this.update({id: nameWord.uid, value: nameWord, authUser});
  }

  /**
   * Löscht einen Eintrag.
   *
   * @param nameWordUid `uid` des Eintrags.
   * @throws {PostgrestError} Wenn die Datenbank das Löschen ablehnt.
   * @example
   * await repo.deleteNameWord(nameWord.uid);
   */
  async deleteNameWord(nameWordUid: string): Promise<void> {
    return this.remove(nameWordUid);
  }
}
