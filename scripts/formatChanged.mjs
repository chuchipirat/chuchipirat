/**
 * Formatiert mit Prettier nur die Dateien, die seit dem letzten Commit neu oder
 * geändert sind (gestaged, ungestaged oder noch nicht in Git), also genau das,
 * was als Nächstes committet wird.
 *
 * Grund: Viele ältere Dateien folgen Prettier nicht; die ganze Codebasis zu
 * formatieren, gäbe riesige Diffs ohne inhaltliche Änderung. Das Speichern in
 * VS Code formatiert nur geänderte Zeilen und lässt dabei Fehler stehen (z.B.
 * falsche Einrückung in Funktionen); dieses Skript formatiert die berührten
 * Dateien ganz. Berührte ältere Dateien werden dabei vollständig formatiert;
 * `--check` zeigt sie vorher an. Bereits committete Dateien bleiben unberührt,
 * sonst kämen alle älteren Dateien zurück, die der Branch je geändert hat.
 *
 * JSON und Markdown bleiben bewusst aussen vor: lokale Konfigurationsdateien
 * sollen unverändert bleiben, und Prettier stellt Markdown-Hervorhebungen um.
 *
 * @example
 * npm run format:changed        // formatiert die Dateien
 * npm run format:changed:check  // prüft nur, z.B. vor einem Commit
 */
import {execFileSync} from "child_process";
import {existsSync} from "fs";
import process from "process";

const FORMATTED_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mjs"];

/**
 * Führt git aus und liefert die Ausgabe als Liste nicht leerer Zeilen.
 *
 * @param args Argumente für git.
 * @returns Zeilen der Ausgabe.
 */
const gitLines = (args) =>
  execFileSync("git", args, {encoding: "utf8"})
    .split("\n")
    .filter((line) => line.trim() !== "");

/**
 * Sammelt alle neuen und geänderten Dateien seit dem letzten Commit.
 *
 * @returns Dateipfade relativ zum Repo, ohne Duplikate und ohne gelöschte Dateien.
 */
const getChangedFiles = () => {
  const changedSinceCommit = gitLines(["diff", "--name-only", "HEAD"]);
  const untracked = gitLines(["ls-files", "--others", "--exclude-standard"]);
  return [...new Set([...changedSinceCommit, ...untracked])].filter(
    (file) =>
      existsSync(file) &&
      FORMATTED_EXTENSIONS.some((extension) => file.endsWith(extension)),
  );
};

const isCheckOnly = process.argv.includes("--check");
const files = getChangedFiles();

if (files.length === 0) {
  console.log("Keine geänderten Dateien zum Formatieren.");
} else {
  try {
    execFileSync(
      "npx",
      ["prettier", isCheckOnly ? "--check" : "--write", ...files],
      {stdio: "inherit"},
    );
  } catch {
    // Prettier hat die betroffenen Dateien bereits ausgegeben
    process.exit(1);
  }
}
