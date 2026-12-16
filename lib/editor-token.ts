// The editing token stays local to this browser profile.
const databaseName = 'career-radar-editor';
const storeName = 'credentials';
const slot = 'Navv6/career-radar';
const context = new TextEncoder().encode('/career-radar-web/ Navv6/career-radar');

type EncryptedToken = {
  key: CryptoKey;
  iv: ArrayBuffer;
  ciphertext: ArrayBuffer;
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const write = database.transaction(storeName, mode);
      const request = operation(write.objectStore(storeName));
      write.oncomplete = () => resolve(request.result);
      write.onabort = () => reject(write.error || request.error);
      write.onerror = () => reject(write.error || request.error);
    });
  } finally {
    database.close();
  }
}

export async function rememberEditorToken(token: string) {
  const key = await crypto.subtle.generateKey({name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    {name: 'AES-GCM', iv, additionalData: context},
    key,
    new TextEncoder().encode(token),
  );
  const record: EncryptedToken = {key, iv: iv.buffer, ciphertext};
  await transaction('readwrite', store => store.put(record, slot));
}

export async function readEditorToken(): Promise<string | null> {
  const record = await transaction<EncryptedToken | undefined>('readonly', store => store.get(slot));
  if (!record) return null;
  const clear = await crypto.subtle.decrypt(
    {name: 'AES-GCM', iv: record.iv, additionalData: context},
    record.key,
    record.ciphertext,
  );
  return new TextDecoder().decode(clear);
}

export async function forgetEditorToken() {
  await transaction('readwrite', store => store.delete(slot));
}
