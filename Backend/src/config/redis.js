import Redis from "ioredis";

// 1. Define the connection URL
// 'redis://redis:6379' explanation:
// - Protocol: redis://
// - Host: "redis" (This matches the service name in your docker-compose.yml)
// - Port: 6379 (Default Redis port)
const redisUri = process.env.REDIS_URI || "redis://redis:6379";

// 2. Create the client instance
const redisClient = new Redis(redisUri, {
    maxRetriesPerRequest: null, // Required for some advanced use cases
    retryStrategy: (times) => {
        // If connection fails, wait 50ms, then 100ms, maxing at 2 seconds
        const delay = Math.min(times * 50, 2000);
        return delay;
    } // In case redis container hasen't started yet
});

// 3. Event Listeners (So we know it's working)
redisClient.on("connect", () => {
    console.log("Redis Connection Established");
});

redisClient.on("error", (err) => {
    console.error("Redis Connection Error:", err);
});

export const disconnectRedis = async () => {
    await redisClient.quit();
}

// 4. Export it so other files (like the middleware) can use it
export default redisClient;