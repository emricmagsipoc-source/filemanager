const stores = new Map();

function getStore(name) {
  if (!stores.has(name)) stores.set(name, new Map());
  return stores.get(name);
}

function makeSnapshot(collection, id, value) {
  return {
    id: String(id),
    exists: value !== undefined,
    data: () => value,
    ref: makeDocumentReference(collection, id),
  };
}

function makeDocumentReference(collection, id) {
  const store = getStore(collection);
  return {
    id: String(id),
    collection,
    async get() { return makeSnapshot(collection, id, store.get(String(id))); },
    async set(value, options = {}) {
      const current = store.get(String(id)) || {};
      store.set(String(id), options.merge ? { ...current, ...value } : value);
    },
    async update(value) {
      if (!store.has(String(id))) throw new Error(`Document ${id} does not exist.`);
      const next = { ...store.get(String(id)) };
      Object.entries(value).forEach(([key, item]) => {
        if (item && item.__mongoIncrement) next[key] = (Number(next[key]) || 0) + item.amount;
        else next[key] = item;
      });
      store.set(String(id), next);
    },
    async delete() { store.delete(String(id)); },
  };
}

function makeQuery(collection, filters = [], order = null, max = 0) {
  const builder = {
    where(field, operator, value) { return makeQuery(collection, [...filters, { field, operator, value }], order, max); },
    orderBy(field, direction = 'asc') { return makeQuery(collection, filters, { field, direction }, max); },
    limit(count) { return makeQuery(collection, filters, order, count); },
    async get() {
      let entries = Array.from(getStore(collection).entries()).filter(([, data]) => filters.every((f) => {
        if (f.operator === '==') return data[f.field] === f.value;
        if (f.operator === '<=') return data[f.field] <= f.value;
        if (f.operator === '>=') return data[f.field] >= f.value;
        return false;
      }));
      if (order) {
        entries.sort((a, b) => {
          const diff = (a[1][order.field] || 0) - (b[1][order.field] || 0);
          return order.direction === 'desc' ? -diff : diff;
        });
      }
      if (max > 0) entries = entries.slice(0, max);
      const docs = entries.map(([id, data]) => makeSnapshot(collection, id, data));
      return { docs, size: docs.length, empty: docs.length === 0, forEach: (callback) => docs.forEach(callback) };
    },
  };
  return builder;
}

const db = {
  collection(name) {
    return {
      doc: (id) => makeDocumentReference(name, id),
      where: (field, operator, value) => makeQuery(name, [{ field, operator, value }]),
      async add(value) {
        const id = `${name}-${getStore(name).size + 1}`;
        getStore(name).set(id, value);
        return makeDocumentReference(name, id);
      },
      async get() {
        const entries = Array.from(getStore(name).entries());
        const docs = entries.map(([id, data]) => makeSnapshot(name, id, data));
        return { docs, size: docs.length, empty: !docs.length, forEach: (callback) => docs.forEach(callback) };
      },
    };
  },
  async runTransaction(callback) {
    return callback({
      get: (reference) => reference.get(),
      set: (reference, value, options) => reference.set(value, options),
    });
  },
  batch() {
    const operations = [];
    return {
      update: (reference, value) => operations.push(() => reference.update(value)),
      delete: (reference) => operations.push(() => reference.delete()),
      async commit() { await Promise.all(operations.map((operation) => operation())); },
    };
  },
};

function reset() { stores.clear(); }

module.exports = {
  db,
  stores,
  getStore,
  reset,
  client: { close: async () => {} },
  connectMongo: async () => {},
  getDatabase: () => ({ collection: () => ({}) }),
  FieldValue: { increment: (amount) => ({ __mongoIncrement: true, amount }) },
};
