async function localData(key, update) {
  const db = await new Promise((resolve,reject) => {
    const req = indexedDB.open('village-lens', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('local');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise((resolve,reject) => {
      const tx = db.transaction('local', update ? 'readwrite' : 'readonly');
      const table = tx.objectStore('local');
      let read;
      if (update) {
        for (const [k,v] of Object.entries(update)) table.put(v, k);
      } else read = table.get(key);
      tx.oncomplete = () => resolve(read?.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
