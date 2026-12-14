import Redis from "ioredis";

const redisUri = process.env.REDIS_URI || "redis://localhost:6379";

// Check if we are using an Upstash/Cloud URI
const isCloud = redisUri.includes("upstash") || redisUri.startsWith("rediss://");

const redisClient = new Redis(redisUri, {
    keyPrefix: process.env.NODE_ENV === "test" ? process.env.TEST_RATE_PREFIX + ":" : "",
    // These specific settings stop Upstash from dropping the connection
    family: 4, // Force IPv4
    tls: isCloud ? { rejectUnauthorized: false } : undefined,
    // Disable offline queueing so requests don't hang if Redis restarts
    enableOfflineQueue: false,
    maxRetriesPerRequest: null,
    retryStrategy: (times) => {
        const delay = Math.min(times * 100, 3000);
        return delay;
    }
});

redisClient.on("connect", () => {
    console.log("Redis Connection Established");
});

redisClient.on("error", (err) => {
    console.error("Redis Connection Error:", err.message);
});

export const disconnectRedis = async () => {
    await redisClient.quit();
};

export default redisClient;