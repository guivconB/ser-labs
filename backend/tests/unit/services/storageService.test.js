import { jest } from '@jest/globals';

const mockSend = jest.fn();
const MockS3Client = jest.fn();
const MockPutObjectCommand = jest.fn((input) => ({ type: 'PutObject', input }));
const MockGetObjectCommand = jest.fn((input) => ({ type: 'GetObject', input }));
const MockDeleteObjectCommand = jest.fn((input) => ({ type: 'DeleteObject', input }));

jest.unstable_mockModule('@aws-sdk/client-s3', () => ({
  S3Client: MockS3Client,
  PutObjectCommand: MockPutObjectCommand,
  GetObjectCommand: MockGetObjectCommand,
  DeleteObjectCommand: MockDeleteObjectCommand,
}));

const storageService = await import('../../../src/services/storageService.js');

describe('storageService', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.STORAGE_DRIVER;
    delete process.env.S3_BUCKET;
    delete process.env.S3_ENDPOINT;
    delete process.env.S3_REGION;
    delete process.env.S3_ACCESS_KEY_ID;
    delete process.env.S3_SECRET_ACCESS_KEY;
    storageService.resetStorageClient();
    mockSend.mockReset();
    MockS3Client.mockImplementation(() => ({ send: mockSend }));
    MockPutObjectCommand.mockImplementation((input) => ({ type: 'PutObject', input }));
    MockGetObjectCommand.mockImplementation((input) => ({ type: 'GetObject', input }));
    MockDeleteObjectCommand.mockImplementation((input) => ({ type: 'DeleteObject', input }));
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('usa driver db por padrão quando STORAGE_DRIVER não é s3', async () => {
    expect(storageService.getStorageDriver()).toBe('db');
    expect(storageService.isS3Enabled()).toBe(false);

    const buffer = Buffer.from('abc');
    const result = await storageService.uploadFile({
      key: 'paps/1/test.pdf',
      buffer,
      contentType: 'application/pdf',
    });

    expect(result).toEqual({ provider: 'db', key: null, buffer });
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('envia, lê (transformToByteArray e stream) e remove arquivo no S3 quando STORAGE_DRIVER=s3', async () => {
    process.env.STORAGE_DRIVER = 's3';
    process.env.S3_BUCKET = 'serlabs-bucket';
    process.env.S3_ENDPOINT = 'https://r2.example.com';
    process.env.S3_ACCESS_KEY_ID = 'key-id';
    process.env.S3_SECRET_ACCESS_KEY = 'secret-key';

    expect(storageService.getStorageDriver()).toBe('s3');
    expect(storageService.isS3Enabled()).toBe(true);

    mockSend.mockResolvedValueOnce({});
    const payload = Buffer.from('%PDF-1.4');
    const uploadResult = await storageService.uploadFile({
      key: 'paps/10/doc.pdf',
      buffer: payload,
      contentType: 'application/pdf',
    });

    expect(uploadResult).toEqual({ provider: 's3', key: 'paps/10/doc.pdf', buffer: null });
    expect(MockS3Client).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: 'https://r2.example.com',
        forcePathStyle: true,
        credentials: { accessKeyId: 'key-id', secretAccessKey: 'secret-key' },
      }),
    );
    expect(MockPutObjectCommand).toHaveBeenCalledWith({
      Bucket: 'serlabs-bucket',
      Key: 'paps/10/doc.pdf',
      Body: payload,
      ContentType: 'application/pdf',
    });

    // getFile via transformToByteArray
    mockSend.mockResolvedValueOnce({
      Body: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) },
    });
    const downloaded = await storageService.getFile('paps/10/doc.pdf');
    expect(downloaded).toEqual(Buffer.from([1, 2, 3]));

    // getFile via async iterable stream
    async function* fakeStream() {
      yield Buffer.from([4, 5]);
      yield new Uint8Array([6]);
    }
    mockSend.mockResolvedValueOnce({ Body: fakeStream() });
    const streamed = await storageService.getFile('paps/10/doc.pdf');
    expect(streamed).toEqual(Buffer.from([4, 5, 6]));

    // deleteFile
    mockSend.mockResolvedValueOnce({});
    await expect(storageService.deleteFile('paps/10/doc.pdf')).resolves.toBe(true);
    expect(MockDeleteObjectCommand).toHaveBeenCalledWith({
      Bucket: 'serlabs-bucket',
      Key: 'paps/10/doc.pdf',
    });
  });

  it('retorna null no getFile quando objeto não existe (NoSuchKey / 404) ou S3 desabilitado', async () => {
    await expect(storageService.getFile('paps/1/x.pdf')).resolves.toBeNull();
    await expect(storageService.deleteFile('paps/1/x.pdf')).resolves.toBe(false);

    process.env.STORAGE_DRIVER = 's3';
    process.env.S3_BUCKET = 'serlabs-bucket';

    const notFoundErr = new Error('Not found');
    notFoundErr.name = 'NoSuchKey';
    mockSend.mockRejectedValueOnce(notFoundErr);
    await expect(storageService.getFile('missing.pdf')).resolves.toBeNull();

    const err404 = new Error('Not found');
    err404.$metadata = { httpStatusCode: 404 };
    mockSend.mockRejectedValueOnce(err404);
    await expect(storageService.getFile('missing2.pdf')).resolves.toBeNull();
  });
});
