import { AppError } from '@shared/errors/app-error.js';
import { FilesService } from '@modules/core/services/files.service.js';
import type { FilesRepository } from '@modules/core/repositories/files.repository.js';
import type { StorageProvider } from '@shared/providers/storage.provider.js';

describe('FilesService (rules)', () => {
  const stored: unknown[] = [];
  const repo = {
    insert: async (row: Record<string, unknown>) => ({
      ...row,
      id: 'f1',
      created_at: new Date(),
    }),
  } as unknown as FilesRepository;
  const storage = {
    put: async (...args: unknown[]) => void stored.push(args),
  } as unknown as StorageProvider;
  const service = new FilesService(repo, storage);

  it('stores an allowed file with its sha256', async () => {
    const file = await service.upload({
      file_name: 'Raport.pdf',
      mime_type: 'application/pdf',
      body: Buffer.from('abc'),
      uploaded_by: null,
    });
    expect(file.sha256).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(file.size_bytes).toBe(3);
  });

  it('rejects a disallowed type', async () => {
    await expect(
      service.upload({
        file_name: 'virus.exe',
        mime_type: 'application/octet-stream',
        body: Buffer.from('x'),
        uploaded_by: null,
      }),
    ).rejects.toMatchObject({ code: 'FILE_TYPE_NOT_ALLOWED' });
  });

  it('rejects a mismatched extension and MIME type', async () => {
    await expect(
      service.upload({
        file_name: 'a.pdf',
        mime_type: 'image/png',
        body: Buffer.from('x'),
        uploaded_by: null,
      }),
    ).rejects.toBeInstanceOf(AppError);
  });

  it('rejects a file over FILE_MAX_MB', async () => {
    const big = Buffer.alloc(20 * 1024 * 1024 + 1);
    await expect(
      service.upload({
        file_name: 'a.pdf',
        mime_type: 'application/pdf',
        body: big,
        uploaded_by: null,
      }),
    ).rejects.toMatchObject({
      code: 'FILE_TOO_LARGE',
    });
  });
});
