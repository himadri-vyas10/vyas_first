import { MongoClient } from "mongodb";
import { MONGODB_DB, MONGODB_URI } from "../config/env.js";

const USERS_COLLECTION = "users";
const PENDING_SIGNUPS_COLLECTION = "pending_signups";

let usersCollection;
let pendingSignupsCollection;

export async function initDb() {
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI is required");
  }
  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const db = client.db(MONGODB_DB);
  usersCollection = db.collection(USERS_COLLECTION);
  await usersCollection.createIndex({ email: 1 }, { unique: true });
  pendingSignupsCollection = db.collection(PENDING_SIGNUPS_COLLECTION);
  await pendingSignupsCollection.createIndex({ email: 1 }, { unique: true });
}

export function getUsersCollection() {
  if (!usersCollection) {
    throw new Error("Database not initialized");
  }
  return usersCollection;
}

export function getPendingSignupsCollection() {
  if (!pendingSignupsCollection) {
    throw new Error("Database not initialized");
  }
  return pendingSignupsCollection;
}
