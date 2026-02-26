import mongoose from "mongoose";
import { ConnectDB } from "../src/config/db.js";
import { disconnectRedis } from "../src/config/redis.js";

beforeAll(async () => {
    // Override .env variables for the test environment
    process.env.MONGODB_URI = "mongodb://localhost:27017/digital_wallet_test";
    process.env.REDIS_URI = "redis://localhost:6379";
    
    await ConnectDB();
});

afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
         await mongoose.connection.db.dropDatabase();
         await mongoose.disconnect();
    }
    await disconnectRedis();
});