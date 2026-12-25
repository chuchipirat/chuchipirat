/**
 * Mock-Hilfsfunktionen für Storage-Repository-Tests.
 *
 * Erstellt einen vollständig gemockten Supabase-Storage-Client,
 * der in Tests anstelle des echten Clients injiziert wird.
 */

/** Erstellt einen Mock des Supabase Storage-Clients. */
export function createStorageMock() {
  const storageBucketMock = {
    upload: vi.fn().mockResolvedValue({
      data: {path: "users/test.jpg"},
      error: null,
    }),
    remove: vi.fn().mockResolvedValue({
      data: null,
      error: null,
    }),
    // Standard: leerer Ordner. Tests setzen pro Ebene eigene Einträge.
    list: vi.fn().mockResolvedValue({
      data: [],
      error: null,
    }),
    createSignedUrl: vi.fn((path: string) =>
      Promise.resolve({
        data: {
          signedUrl: `https://mock.supabase.co/storage/v1/object/sign/${path}?token=test`,
        },
        error: null,
      }),
    ),
    getPublicUrl: vi.fn((path: string, options?: any) => ({
      data: {
        publicUrl: options?.transform
          ? `https://mock.supabase.co/storage/v1/render/image/public/media/${path}?width=${options.transform.width}`
          : `https://mock.supabase.co/storage/v1/object/public/media/${path}`,
      },
    })),
  };

  const client = {
    storage: {
      from: vi.fn().mockReturnValue(storageBucketMock),
    },
  };

  return {client, storageBucketMock};
}
