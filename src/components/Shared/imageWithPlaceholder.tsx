/**
 * Gemeinsames Bild für Karten und Listen, das auch bei fehlender oder defekter
 * Adresse etwas zeigt.
 */
import CardMedia, {CardMediaProps} from "@mui/material/CardMedia";
import {useState} from "react";
import {ImageRepository} from "../../constants/imageRepository";

/**
 * Eigenschaften von {@link ImageWithPlaceholder}.
 *
 * @param src Adresse des Bilds, leer wenn keines erfasst ist.
 * @param alt Alternativtext, gilt auch für den Platzhalter.
 * @param title Text beim Überfahren mit der Maus.
 * @param sx Masse und Darstellung des Bilds.
 */
type ImageWithPlaceholderProps = Pick<CardMediaProps, "sx" | "title"> & {
  src: string;
  alt: string;
};

/**
 * Bild, an dessen Stelle der Platzhalter steht, wenn keines erfasst ist oder es
 * sich nicht laden lässt. Rezeptbilder sind meist Links auf fremde Seiten und
 * können jederzeit wegfallen.
 *
 * @param props Eigenschaften gemäss {@link ImageWithPlaceholderProps}.
 * @returns Das Bild oder der Platzhalter.
 * @example
 * <ImageWithPlaceholder src={recipe.pictureSrc} alt={recipe.name} sx={{aspectRatio: "16 / 9"}} />
 */
export const ImageWithPlaceholder = ({
  src,
  alt,
  sx,
  title,
}: ImageWithPlaceholderProps) => {
  // Die Adresse statt nur «Fehler» merken: Ein neues Bild wird so wieder versucht
  const [failedSrc, setFailedSrc] = useState("");

  const isUsable = src !== "" && src !== failedSrc;

  return (
    <CardMedia
      component="img"
      loading="lazy"
      onError={() => setFailedSrc(src)}
      sx={sx}
      title={title}
      image={
        isUsable
          ? src
          : ImageRepository.getEnvironmentRelatedPicture()
              .CARD_PLACEHOLDER_MEDIA
      }
      alt={alt}
    />
  );
};
