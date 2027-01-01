/**
 * Test-Ersatz für supabaseClient.ts.
 *
 * Vitest leitet jeden Import, der auf "/supabaseClient" endet, per
 * `test.alias` (vite.config.ts) auf diese Datei um. So erzeugt kein Test
 * einen echten Supabase-Client mit Netzwerkzugriff.
 */
export const supabase = {
  from: vi.fn(),
  rpc: vi.fn(),
  channel: vi.fn(),
  removeChannel: vi.fn(),
  storage: {
    from: vi.fn(() => ({
      upload: vi
        .fn()
        .mockResolvedValue({data: {path: "users/test.jpg"}, error: null}),
      remove: vi.fn().mockResolvedValue({data: null, error: null}),
      getPublicUrl: vi.fn((path: string) => ({
        data: {
          publicUrl: `https://mock.supabase.co/storage/v1/object/public/media/${path}`,
        },
      })),
    })),
  },
};
