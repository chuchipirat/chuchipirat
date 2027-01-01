import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import {ReferenceCount} from "./useReferenceCounts";

/** Anzeige, wenn die Anzahl nicht geladen werden konnte. */
const UNKNOWN_COUNT = "—";

/**
 * Text für eine geladene oder gescheiterte Abfrage.
 *
 * @param referenceCount - Stand der Abfrage (nicht `loading`).
 * @returns Die Anzahl oder ein Strich, wenn sie unbekannt ist.
 * @example
 * formatReferenceCount({status: "failed"}) // "—"
 */
const formatReferenceCount = (referenceCount: ReferenceCount): string =>
  referenceCount.status === "loaded"
    ? String(referenceCount.count)
    : UNKNOWN_COUNT;

/**
 * Props für {@link ReferenceCountLine}.
 *
 * @param label - Beschriftung vor der Zahl, zum Beispiel «Referenzen».
 * @param referenceCount - Stand der Abfrage aus `useReferenceCounts`.
 */
type ReferenceCountLineProps = {
  label: string;
  referenceCount: ReferenceCount;
};

/**
 * Zeile «Referenzen: n» in den Merge-Dialogen.
 *
 * Solange die Zahl lädt, steht anstelle der Zahl ein Skeleton. So sieht man,
 * dass noch etwas kommt, und die Zeile springt nicht, wenn die Zahl erscheint.
 * Ist die Abfrage gescheitert, steht ein Strich.
 *
 * @param props - Siehe {@link ReferenceCountLineProps}.
 * @returns Die Textzeile.
 * @example
 * <ReferenceCountLine label="Referenzen" referenceCount={{status: "loaded", count: 3}} />
 */
export const ReferenceCountLine = ({
  label,
  referenceCount,
}: ReferenceCountLineProps) => {
  const isLoading = referenceCount.status === "loading";

  return (
    <Typography
      variant="body2"
      aria-busy={isLoading}
      sx={{color: "text.secondary"}}
    >
      {label}:{" "}
      {isLoading ? (
        <Skeleton
          data-testid="reference-count-skeleton"
          variant="text"
          width="2em"
          sx={{display: "inline-block"}}
        />
      ) : (
        formatReferenceCount(referenceCount)
      )}
    </Typography>
  );
};
