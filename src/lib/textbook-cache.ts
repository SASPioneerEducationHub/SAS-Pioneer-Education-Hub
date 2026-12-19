export type CachedChapter = {
  chapterKey: string;
  classLevel: string;
  subject: string;
  title: string;
  content: string;
  version: string;
  cachedAt: number;
  lastOpenedAt: number;
};

const DB_NAME = "sas-pioneer-textbooks";
const STORE_NAME = "chapters";
const CACHE_NAME = "sas-pioneer-textbook-chapters-v1";
const MAX_CACHED_CHAPTERS = 50;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE_NAME, {
        keyPath: "chapterKey",
      });
      store.createIndex("lastOpenedAt", "lastOpenedAt");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function cacheFallback(chapter: CachedChapter): Promise<void> {
  if (!("caches" in window)) {
    throw new Error("এই ব্রাউজারে অফলাইন সংরক্ষণ সমর্থিত নয়।");
  }
  const cache = await caches.open(CACHE_NAME);
  await cache.put(
    new Request(`${location.origin}/__textbook-cache__/${encodeURIComponent(chapter.chapterKey)}`),
    new Response(JSON.stringify(chapter), {
      headers: { "Content-Type": "application/json" },
    }),
  );
  const keys = await cache.keys();
  if (keys.length > MAX_CACHED_CHAPTERS) {
    const stored = await Promise.all(
      keys.map(async (request) => {
        const response = await cache.match(request);
        const chapter = response
          ? (await response.json()) as CachedChapter
          : null;
        return { request, lastOpenedAt: chapter?.lastOpenedAt ?? 0 };
      }),
    );
    await Promise.all(stored
      .sort((a, b) => a.lastOpenedAt - b.lastOpenedAt)
      .slice(0, stored.length - MAX_CACHED_CHAPTERS)
      .map(({ request }) => cache.delete(request)));
  }
}

export async function saveChapter(chapter: CachedChapter): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(chapter);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    await cleanupOldChapters(db);
    db.close();
  } catch {
    await cacheFallback(chapter);
  }
}

async function cleanupOldChapters(db: IDBDatabase): Promise<void> {
  const chapters = await new Promise<CachedChapter[]>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly")
      .objectStore(STORE_NAME)
      .getAll();
    request.onsuccess = () => resolve(request.result as CachedChapter[]);
    request.onerror = () => reject(request.error);
  });
  if (chapters.length <= MAX_CACHED_CHAPTERS) return;
  const oldest = chapters
    .sort((a, b) => a.lastOpenedAt - b.lastOpenedAt)
    .slice(0, chapters.length - MAX_CACHED_CHAPTERS);
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    oldest.forEach((chapter) => store.delete(chapter.chapterKey));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function getChapter(chapterKey: string): Promise<CachedChapter | null> {
  try {
    const db = await openDatabase();
    const chapter = await new Promise<CachedChapter | null>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(chapterKey);
      request.onsuccess = () => {
        const result = request.result as CachedChapter | undefined;
        if (!result) {
          resolve(null);
          return;
        }
        result.lastOpenedAt = Date.now();
        store.put(result);
        resolve(result);
      };
      request.onerror = () => reject(request.error);
    });
    db.close();
    if (chapter) return chapter;
  } catch {
    // Cache Storage is used when IndexedDB is unavailable or inaccessible.
  }

  if (!("caches" in window)) return null;
  const cache = await caches.open(CACHE_NAME);
  const response = await cache.match(
    `${location.origin}/__textbook-cache__/${encodeURIComponent(chapterKey)}`,
  );
  if (!response) return null;
  const chapter = (await response.json()) as CachedChapter;
  chapter.lastOpenedAt = Date.now();
  await cacheFallback(chapter);
  return chapter;
}

export async function getCachedChapterKeys(): Promise<string[]> {
  try {
    const db = await openDatabase();
    const chapters = await new Promise<CachedChapter[]>((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly")
        .objectStore(STORE_NAME)
        .getAll();
      request.onsuccess = () => resolve(request.result as CachedChapter[]);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return chapters.map((chapter) => chapter.chapterKey);
  } catch {
    if (!("caches" in window)) return [];
    const cache = await caches.open(CACHE_NAME);
    const keys = await cache.keys();
    return keys.map((request) => decodeURIComponent(new URL(request.url).pathname.split("/").pop() || ""));
  }
}
