import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

let cachedClient = null;
let cachedConfigKey = null;

/**
 * Retorna o driver de storage configurado ('s3' ou 'db').
 */
export function getStorageDriver() {
  const driver = (process.env.STORAGE_DRIVER || 'db').trim().toLowerCase();
  return driver === 's3' ? 's3' : 'db';
}

/**
 * Indica se o armazenamento em S3/R2 está habilitado e minimamente configurado.
 */
export function isS3Enabled() {
  return getStorageDriver() === 's3' && Boolean(process.env.S3_BUCKET?.trim());
}

function getS3Client() {
  const endpoint = process.env.S3_ENDPOINT?.trim() || '';
  const region = process.env.S3_REGION?.trim() || 'auto';
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim() || '';
  const configKey = `${endpoint}|${region}|${accessKeyId}|${secretAccessKey}`;

  if (!cachedClient || cachedConfigKey !== configKey) {
    const config = { region };
    if (endpoint) {
      config.endpoint = endpoint;
      config.forcePathStyle = true;
    }
    if (accessKeyId && secretAccessKey) {
      config.credentials = { accessKeyId, secretAccessKey };
    }
    cachedClient = new S3Client(config);
    cachedConfigKey = configKey;
  }

  return cachedClient;
}

/**
 * Limpa o cliente S3 em cache (útil em testes quando variáveis de ambiente mudam).
 */
export function resetStorageClient() {
  cachedClient = null;
  cachedConfigKey = null;
}

async function bodyToBuffer(body) {
  if (!body) return null;
  if (Buffer.isBuffer(body)) return body;
  if (typeof body.transformToByteArray === 'function') {
    const bytes = await body.transformToByteArray();
    return Buffer.from(bytes);
  }
  const chunks = [];
  for await (const chunk of body) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

/**
 * Envia um arquivo para o Object Storage quando S3 estiver habilitado,
 * ou retorna provider 'db' com o buffer para persistência em banco.
 */
export async function uploadFile({ key, buffer, contentType }) {
  if (!isS3Enabled()) {
    return { provider: 'db', key: null, buffer };
  }

  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET.trim(),
      Key: key,
      Body: buffer,
      ContentType: contentType || 'application/octet-stream',
    }),
  );

  return { provider: 's3', key, buffer: null };
}

/**
 * Baixa um arquivo do Object Storage pela chave. Retorna null se não existir ou se S3 não estiver ativo.
 */
export async function getFile(key) {
  if (!key || !isS3Enabled()) {
    return null;
  }

  const client = getS3Client();
  try {
    const response = await client.send(
      new GetObjectCommand({
        Bucket: process.env.S3_BUCKET.trim(),
        Key: key,
      }),
    );
    return await bodyToBuffer(response.Body);
  } catch (error) {
    if (error?.name === 'NoSuchKey' || error?.$metadata?.httpStatusCode === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Remove um arquivo do Object Storage pela chave.
 */
export async function deleteFile(key) {
  if (!key || !isS3Enabled()) {
    return false;
  }

  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: process.env.S3_BUCKET.trim(),
      Key: key,
    }),
  );
  return true;
}
