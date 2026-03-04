import Redis from "ioredis";

const redisUri = process.env.REDIS_URI || "redis://localhost:6379";

const redisClient = new Redis(redisUri, {
    maxRetriesPerRequest: null,
    // THE FIX: If the URL is secure (rediss://), enable TLS. Otherwise, don't.
    tls: redisUri.startsWith("rediss://") ? { rejectUnauthorized: false } : undefined,
    retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
    }
});

redisClient.on("connect", () => {
    console.log("Redis Connection Established");
});

redisClient.on("error", (err) => {
    console.error("Redis Connection Error:", err.message || err);
});

export const disconnectRedis = async () => {
    await redisClient.quit();
}

export default redisClient;