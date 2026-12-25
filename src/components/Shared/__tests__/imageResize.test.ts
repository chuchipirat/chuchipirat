/**
 * Unit-Tests für imageResize.ts.
 *
 * Testet die Berechnung der skalierten Dimensionen und die Prüfung, ob der
 * Browser eine Bilddatei lesen kann. Der eigentliche Canvas-basierte Resize
 * wird nicht getestet, da jsdom kein Canvas unterstützt.
 */
import {calculateDimensions, canDecodeImage} from "../imageResize";

describe("calculateDimensions()", () => {
  test("Querformat: grösste Seite auf maxDimension skalieren", () => {
    const {width, height} = calculateDimensions(2000, 1000, 1200);

    expect(width).toBe(1200);
    expect(height).toBe(600);
  });

  test("Hochformat: grösste Seite auf maxDimension skalieren", () => {
    const {width, height} = calculateDimensions(1000, 2000, 1200);

    expect(width).toBe(600);
    expect(height).toBe(1200);
  });

  test("Quadratisch: auf maxDimension skalieren", () => {
    const {width, height} = calculateDimensions(3000, 3000, 1200);

    expect(width).toBe(1200);
    expect(height).toBe(1200);
  });

  test("Kein Upscaling wenn Bild kleiner als maxDimension", () => {
    const {width, height} = calculateDimensions(800, 600, 1200);

    expect(width).toBe(800);
    expect(height).toBe(600);
  });

  test("Kein Upscaling bei exakter maxDimension", () => {
    const {width, height} = calculateDimensions(1200, 900, 1200);

    expect(width).toBe(1200);
    expect(height).toBe(900);
  });

  test("Nur Höhe über maxDimension: proportional skalieren", () => {
    const {width, height} = calculateDimensions(800, 1600, 1200);

    expect(width).toBe(600);
    expect(height).toBe(1200);
  });

  test("Seitenverhältnis beibehalten", () => {
    const {width, height} = calculateDimensions(4000, 3000, 1200);
    const ratio = width / height;

    expect(ratio).toBeCloseTo(4 / 3, 1);
  });

  test("Ganzzahlige Dimensionen zurückgeben", () => {
    const {width, height} = calculateDimensions(1920, 1080, 1200);

    expect(Number.isInteger(width)).toBe(true);
    expect(Number.isInteger(height)).toBe(true);
  });
});

/**
 * Ersetzt `Image` durch eine Attrappe, die nach dem Setzen von `src`
 * je nach Vorgabe `onload` oder `onerror` auslöst. jsdom lädt keine Bilder.
 *
 * @param decodable `true`, wenn die Attrappe das Bild «lesen» kann.
 */
const stubImageDecoding = (decodable: boolean) => {
  class ImageStub {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_value: string) {
      setTimeout(() => (decodable ? this.onload?.() : this.onerror?.()), 0);
    }
  }
  Object.defineProperty(globalThis, "Image", {
    configurable: true,
    value: ImageStub,
  });
};

describe("canDecodeImage()", () => {
  const originalImage = globalThis.Image;

  beforeEach(() => {
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:test"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "Image", {
      configurable: true,
      value: originalImage,
    });
  });

  test("liefert true, wenn der Browser das Bild lesen kann", async () => {
    stubImageDecoding(true);

    await expect(
      canDecodeImage(new Blob(["x"], {type: "image/jpeg"})),
    ).resolves.toBe(true);
  });

  test("liefert false statt zu werfen, wenn das Bild nicht lesbar ist", async () => {
    stubImageDecoding(false);

    await expect(
      canDecodeImage(new Blob(["x"], {type: "image/jpeg"})),
    ).resolves.toBe(false);
  });

  test("gibt die Objekt-URL in beiden Fällen wieder frei", async () => {
    stubImageDecoding(false);

    await canDecodeImage(new Blob(["x"], {type: "image/jpeg"}));

    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  });
});
