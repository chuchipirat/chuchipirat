import {ProductNameWordDomain} from "../../Database/Repository/ProductNameWordRepository";
import {ProductSynonymDomain} from "../../Database/Repository/ProductSynonymRepository";
import {ItemAliasDomain} from "../../Database/Repository/ItemAliasRepository";
import {NameRulesChanges, NameRulesDraft} from "./nameRules.types";

/** Änderungen an der Wortliste, Teil von `NameRulesChanges`. */
type NameWordChanges = Pick<
  NameRulesChanges,
  "nameWordsToDelete" | "nameWordsToUpdate" | "nameWordsToInsert"
>;

/** Änderungen an den Synonymen, Teil von `NameRulesChanges`. */
type SynonymChanges = Pick<
  NameRulesChanges,
  "synonymsToDelete" | "synonymsToInsert"
>;

/** Änderungen an den Aliassen, Teil von `NameRulesChanges`. */
type AliasChanges = Pick<
  NameRulesChanges,
  "aliasesToDelete" | "aliasesToInsert"
>;

/**
 * Prüft, ob zwei Fassungen desselben Worts gleich sind.
 *
 * Vergleicht die gespeicherten Felder, nicht die Objekte: Ein kopierter,
 * unveränderter Eintrag ist keine Änderung. Die `uid` zählt nicht, beide
 * Fassungen haben dieselbe.
 *
 * @param savedWord Fassung aus dem gespeicherten Stand.
 * @param draftWord Fassung aus dem Entwurf.
 * @returns `true`, wenn Wort, Art, Eigenschaft und Begriff übereinstimmen.
 * @example
 * isSameNameWord(coop, {...coop}) // true
 * isSameNameWord(coop, {...coop, kind: NameWordKind.FILLER}) // false
 */
const isSameNameWord = (
  savedWord: ProductNameWordDomain,
  draftWord: ProductNameWordDomain,
): boolean =>
  savedWord.word === draftWord.word &&
  savedWord.kind === draftWord.kind &&
  savedWord.property === draftWord.property &&
  savedWord.genericTerm === draftWord.genericTerm;

/**
 * Prüft, ob zwei Fassungen desselben Synonyms gleich sind.
 *
 * @param savedSynonym Fassung aus dem gespeicherten Stand.
 * @param draftSynonym Fassung aus dem Entwurf.
 * @returns `true`, wenn beide Namen in derselben Schreibweise übereinstimmen.
 * @example
 * isSameSynonym(rueebli, {...rueebli, nameB: "Möhren"}) // false
 */
const isSameSynonym = (
  savedSynonym: ProductSynonymDomain,
  draftSynonym: ProductSynonymDomain,
): boolean =>
  savedSynonym.nameA === draftSynonym.nameA &&
  savedSynonym.nameB === draftSynonym.nameB;

/**
 * Vergleicht die Wortliste des Entwurfs mit der gespeicherten.
 *
 * Gelöscht ist, was im Entwurf fehlt; neu, was im gespeicherten Stand keine
 * gleiche `uid` hat; geändert, was dort steht, aber andere Felder hat.
 *
 * @param saved Gespeicherte Wörter.
 * @param draft Wörter im Entwurf.
 * @returns Zu löschende uids (Reihenfolge gespeichert), zu ändernde und neue
 * Wörter (Reihenfolge Entwurf).
 */
const diffNameWords = (
  saved: ProductNameWordDomain[],
  draft: ProductNameWordDomain[],
): NameWordChanges => {
  const savedByUid = new Map(saved.map((nameWord) => [nameWord.uid, nameWord]));
  const draftUids = new Set(draft.map((nameWord) => nameWord.uid));

  return {
    nameWordsToDelete: saved
      .filter((nameWord) => !draftUids.has(nameWord.uid))
      .map((nameWord) => nameWord.uid),
    nameWordsToUpdate: draft.filter((nameWord) => {
      // Nur gespeicherte Wörter können geändert sein; neue sind Einfügen
      const savedWord = savedByUid.get(nameWord.uid);
      return savedWord !== undefined && !isSameNameWord(savedWord, nameWord);
    }),
    nameWordsToInsert: draft.filter(
      (nameWord) => !savedByUid.has(nameWord.uid),
    ),
  };
};

/**
 * Vergleicht die Synonyme des Entwurfs mit den gespeicherten.
 *
 * Ein geändertes Paar ist ein anderes Paar: Es wird gelöscht und neu
 * eingefügt, nicht überschrieben.
 *
 * @param saved Gespeicherte Synonyme.
 * @param draft Synonyme im Entwurf.
 * @returns Zu löschende uids (Reihenfolge gespeichert) und einzufügende
 * Paare (Reihenfolge Entwurf).
 */
const diffSynonyms = (
  saved: ProductSynonymDomain[],
  draft: ProductSynonymDomain[],
): SynonymChanges => {
  const draftByUid = new Map(draft.map((synonym) => [synonym.uid, synonym]));
  const savedByUid = new Map(saved.map((synonym) => [synonym.uid, synonym]));

  return {
    synonymsToDelete: saved
      .filter((synonym) => {
        const draftSynonym = draftByUid.get(synonym.uid);
        return (
          draftSynonym === undefined || !isSameSynonym(synonym, draftSynonym)
        );
      })
      .map((synonym) => synonym.uid),
    synonymsToInsert: draft.filter((synonym) => {
      const savedSynonym = savedByUid.get(synonym.uid);
      return (
        savedSynonym === undefined || !isSameSynonym(savedSynonym, synonym)
      );
    }),
  };
};

/**
 * Vergleicht die Aliasse des Entwurfs mit den gespeicherten.
 *
 * Aliasse werden nie geändert, nur gelöscht oder neu angelegt: Gelöscht ist,
 * was im Entwurf fehlt; neu, was im gespeicherten Stand keine gleiche `uid` hat.
 *
 * @param saved Gespeicherte Aliasse.
 * @param draft Aliasse im Entwurf.
 * @returns Zu löschende uids (Reihenfolge gespeichert) und neue Aliasse
 * (Reihenfolge Entwurf).
 */
const diffAliases = (
  saved: ItemAliasDomain[],
  draft: ItemAliasDomain[],
): AliasChanges => {
  const savedUids = new Set(saved.map((alias) => alias.uid));
  const draftUids = new Set(draft.map((alias) => alias.uid));

  return {
    aliasesToDelete: saved
      .filter((alias) => !draftUids.has(alias.uid))
      .map((alias) => alias.uid),
    aliasesToInsert: draft.filter((alias) => !savedUids.has(alias.uid)),
  };
};

/**
 * Ermittelt, welche Schreibaufrufe den Entwurf speichern.
 *
 * Rein: erzeugt keine IDs und verändert weder Entwurf noch gespeicherten
 * Stand. Die Reihenfolge der Aufrufe (löschen, ändern, einfügen) legt das
 * Speichern fest, damit freigewordene Namen wieder vergeben werden können.
 *
 * @param saved Stand, wie er aus der Datenbank geladen wurde.
 * @param draft Entwurf im Dialog; neue Einträge tragen eine vorläufige `uid`.
 * @returns Zu löschende, zu ändernde und neue Wörter, Synonyme und Aliasse.
 * @example
 * diffNameRules(saved, {...saved, nameWords: [...saved.nameWords, gehackt]})
 * // {nameWordsToInsert: [gehackt], alle übrigen Listen leer}
 */
export const diffNameRules = (
  saved: NameRulesDraft,
  draft: NameRulesDraft,
): NameRulesChanges => ({
  ...diffNameWords(saved.nameWords, draft.nameWords),
  ...diffSynonyms(saved.synonyms, draft.synonyms),
  ...diffAliases(saved.aliases, draft.aliases),
});

/**
 * Zählt die geänderten Einträge, so wie ein Mensch sie sieht.
 *
 * Anders als die Zahl der Schreibaufrufe zählt ein geändertes Synonym nur
 * einmal, obwohl es gelöscht und neu eingefügt wird (gleiche uid in beiden
 * Listen).
 *
 * @param changes Ergebnis von `diffNameRules`.
 * @returns Anzahl neuer, geänderter und gelöschter Einträge aller drei Listen.
 * @example
 * countEntryChanges(diffNameRules(saved, draftWithOneEditedSynonym)) // 1
 */
export const countEntryChanges = (changes: NameRulesChanges): number => {
  const changedSynonymUids = new Set([
    ...changes.synonymsToDelete,
    ...changes.synonymsToInsert.map((synonym) => synonym.uid),
  ]);
  return (
    changes.nameWordsToDelete.length +
    changes.nameWordsToUpdate.length +
    changes.nameWordsToInsert.length +
    changedSynonymUids.size +
    changes.aliasesToDelete.length +
    changes.aliasesToInsert.length
  );
};
