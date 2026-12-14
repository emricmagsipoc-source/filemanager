const { MongoClient } = require('mongodb');
const { env } = require('./env');

const client = new MongoClient(env.mongoUri || 'mongodb://127.0.0.1:27017/docucore_dev');
let database;

async function connectMongo() {
  if (!database) {
    if (!env.mongoUri) throw new Error('MONGODB_URI is required. Add it to functions/.env.');
    await client.connect();
    database = client.db(env.mongoDatabase || undefined);
    await Promise.all([
      database.collection('users').createIndex({ email: 1 }, { unique: true, name: 'user_email_unique' }),
      database.collection('files').createIndex({ owner: 1, trashed: 1 }),
      database.collection('folders').createIndex({ owner: 1, trashed: 1 }),
      database.collection('shareLinks').createIndex({ token: 1 }, { unique: true, sparse: true }),
    ]);
  }
  return database;
}

function getDatabase() {
  if (!database) throw new Error('MongoDB is not connected. Start the API with `npm run start`.');
  return database;
}

function normalizeUpdate(update = {}) {
  const set = {};
  const inc = {};
  Object.entries(update).forEach(([key, value]) => {
    if (value && typeof value === 'object' && value.__mongoIncrement === true) {
      inc[key] = value.amount;
    } else {
      set[key] = value;
    }
  });
  return { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(inc).length ? { $inc: inc } : {}) };
}

function makeSnapshot(collection, doc) {
  const id = doc?._id === undefined ? null : String(doc._id);
  return {
    id,
    exists: Boolean(doc),
    ref: id ? documentReference(collection, id) : null,
    data: () => {
      if (!doc) return undefined;
      const { _id, ...fields } = doc;
      return fields;
    },
  };
}

function documentReference(collection, id, session = null) {
  const col = getDatabase().collection(collection);
  return {
    id: String(id),
    collection,
    async get() {
      const doc = await col.findOne({ _id: String(id) }, session ? { session } : {});
      return makeSnapshot(collection, doc);
    },
    async set(value, options = {}) {
      if (options.merge) {
        await col.updateOne({ _id: String(id) }, { $set: value }, { upsert: true, ...(session ? { session } : {}) });
      } else {
        await col.replaceOne({ _id: String(id) }, { ...value, _id: String(id) }, { upsert: true, ...(session ? { session } : {}) });
      }
    },
    async update(value) {
      const result = await col.updateOne({ _id: String(id) }, normalizeUpdate(value), session ? { session } : {});
      if (!result.matchedCount) throw new Error(`Document ${id} does not exist.`);
    },
    async delete() {
      await col.deleteOne({ _id: String(id) }, session ? { session } : {});
    },
  };
}

function querySnapshot(collection, documents) {
  const docs = documents.map((doc) => makeSnapshot(collection, doc));
  return {
    docs,
    size: docs.length,
    empty: docs.length === 0,
    forEach(callback) { docs.forEach(callback); },
  };
}

function queryBuilder(name, filters = [], sort = null, max = 0) {
  const builder = {
    where(field, operator, value) {
      return queryBuilder(name, [...filters, [field, operator, value]], sort, max);
    },
    orderBy(field, direction = 'asc') {
      return queryBuilder(name, filters, { [field]: direction === 'desc' ? -1 : 1 }, max);
    },
    limit(count) { return queryBuilder(name, filters, sort, Math.max(0, Number(count) || 0)); },
    async get() {
      const operators = { '==': '$eq', '!=': '$ne', '<': '$lt', '<=': '$lte', '>': '$gt', '>=': '$gte' };
      const query = {};
      filters.forEach(([key, op, operand]) => {
        if (!operators[op]) throw new Error(`Unsupported Mongo query operator: ${op}`);
        query[key] = { ...(query[key] || {}), [operators[op]]: operand };
      });
      let cursor = getDatabase().collection(name).find(query);
      if (sort) cursor = cursor.sort(sort);
      if (max) cursor = cursor.limit(max);
      return querySnapshot(name, await cursor.toArray());
    },
  };
  return builder;
}

function collectionReference(name) {
  return {
    doc(id) { return documentReference(name, id); },
    async add(value) {
      const { ObjectId } = require('mongodb');
      const id = new ObjectId().toHexString();
      await getDatabase().collection(name).insertOne({ ...value, _id: id });
      return documentReference(name, id);
    },
    where(field, operator, value) { return queryBuilder(name, [[field, operator, value]]); },
    orderBy(field, direction = 'asc') { return queryBuilder(name).orderBy(field, direction); },
    limit(count) { return queryBuilder(name).limit(count); },
    async get() {
      return querySnapshot(name, await getDatabase().collection(name).find({}).toArray());
    },
  };
}

const db = {
  collection: collectionReference,
  async runTransaction(callback) {
    const session = client.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await callback({
          get: async (ref) => makeSnapshot(ref.collection, await getDatabase().collection(ref.collection).findOne({ _id: ref.id }, { session })),
          set: (ref, value, options = {}) => documentReference(ref.collection, ref.id, session).set(value, options),
        });
      });
      return result;
    } finally {
      await session.endSession();
    }
  },
  batch() {
    const operations = [];
    return {
      update(ref, update) { operations.push({ collection: ref.collection, operation: { updateOne: { filter: { _id: ref.id }, update: normalizeUpdate(update) } } }); },
      delete(ref) { operations.push({ collection: ref.collection, operation: { deleteOne: { filter: { _id: ref.id } } } }); },
      async commit() {
        const grouped = new Map();
        operations.forEach(({ collection, operation }) => grouped.set(collection, [...(grouped.get(collection) || []), operation]));
        await Promise.all(Array.from(grouped, ([collection, writes]) => getDatabase().collection(collection).bulkWrite(writes)));
      },
    };
  },
};

const FieldValue = {
  increment: (amount) => ({ __mongoIncrement: true, amount: Number(amount) || 0 }),
};

module.exports = { client, connectMongo, getDatabase, db, FieldValue };
