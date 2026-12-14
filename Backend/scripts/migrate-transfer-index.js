import "dotenv/config";
import mongoose from "mongoose";
import { Transfer } from "../src/models/transfer.model.js";

try {
    await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false });
    await Transfer.collection.createIndex({ senderId: 1, idempotencyKey: 1 }, { unique: true });
    const indexes = await Transfer.collection.indexes();
    if (indexes.some(i => i.name === "idempotencyKey_1" && i.unique)) {
        await Transfer.collection.dropIndex("idempotencyKey_1");
    }
    console.log("Per-sender transfer index ready.");
} finally {
    await mongoose.disconnect();
}
