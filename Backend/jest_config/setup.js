import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { Transfer } from "../src/models/transfer.model.js";
import { User } from "../src/models/user.models.js";

const database = "wallet_test_" + randomUUID();
process.env.REDIS_URI = "redis://127.0.0.1:6379";
process.env.ACCESS_TOKEN_SECRET = randomUUID();
process.env.REFRESH_TOKEN_SECRET = randomUUID();
process.env.ACCESS_TOKEN_EXPIRY = "1d";
process.env.REFRESH_TOKEN_EXPIRY = "10d";
process.env.TEST_RATE_PREFIX = database;
const { disconnectRedis } = await import("../src/config/redis.js");

beforeAll(async () => {
    await mongoose.connect("mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true", {
        dbName: database, serverSelectionTimeoutMS: 4000
    });
    await Promise.all([Transfer.init(), User.init()]);
});

afterAll(async () => {
    try {
        if (mongoose.connection.name === database && mongoose.connection.readyState === 1) {
            await mongoose.connection.dropDatabase();
        }
    } finally {
        await mongoose.disconnect();
        await disconnectRedis();
    }
});
