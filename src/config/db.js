import mongoose from "mongoose";

async function ConnectDB() {
    try {
        const connectionInstance = await mongoose.connect(`${process.env.MONGODB_URI}`);
        console.log(`\nMongo DB connected !! DB Host: ${connectionInstance.connection.host}`)
    } catch (error) {
        console.log("MongoDB connection failed", error.message);
        process.exit(1);
    }
}

export {ConnectDB}