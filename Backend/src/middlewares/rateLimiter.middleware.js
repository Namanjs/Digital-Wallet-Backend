import fs from "fs";
import path from "path";
import { fileURLToPath } from "url"; //In mordern js __dirname does not exist by default, this creates it manually
import redisClient from "../config/redis.js";

// 1. Get the path to the Lua file
const __filename = fileURLToPath(import.meta.url); //convert the url into node redable file path
const __dirname = path.dirname(__filename); //strips the name of the file only keep the upto the folder it's int
const luaScriptPath = path.join(__dirname, "../utils/rateLimiter.lua"); //go out of middleware folder and connect utils/rateLimiter.lua

// 2. Read the Lua script from the file system
const luaScript = fs.readFileSync(luaScriptPath, "utf8");

// 3. Define the custom command "rateLimit"
// This tells Redis: "Here is a script. Remember it as 'rateLimit'."
redisClient.defineCommand("rateLimit", {
  numberOfKeys: 1,//redis accepts two types of inputs, KEYS & ARGS; 1 tells that at function call take the first item and put it into the KEYS array, put everything else in ARGS
  lua: luaScript,//telling redis here is the actual program i want you to run 
});

export const rateLimiter = async (req, res, next) => {
  try {
    // 4. Identify the User (IP Address)
    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
    const key = `rate_limit:${ip}`;

    // 5. The Rules (Capacity: 10, Refill Rate: 1/sec)
    const capacity = 10;
    const refillRate = 1;
    const now = Math.floor(Date.now() / 1000); // Current time in ms
    const requested = 1;    // Cost of this request

    // 6. Call our custom Lua script
    // syntax: .rateLimit(key, capacity, rate, now, requested)
    const result = await redisClient.rateLimit(
      key,
      capacity,
      refillRate,
      now,
      requested
    );

    console.log("REDIS RESPONSE:", result);

    console.log(`Sending to Redis -> key: ${key}, Now: ${now}`)

    // Result comes back as [allowed, remaining]
    const allowed = result[0];
    const remaining = result[1];

    // 7. Add headers (Good practice so frontend knows limits)
    res.set("X-RateLimit-Limit", capacity);
    res.set("X-RateLimit-Remaining", remaining);

    // 8. The Decision
    if (allowed === 0) {
      return res.status(429).json({
        error: "Too Many Requests",
        message: "You are being rate limited. Slow down!",
        retryAfter: "Try again in a few seconds",
      });
    }

    // Pass!
    next();
  } catch (error) {
    console.error("Rate Limiter Error:", error);
    // If Redis fails, we usually allow the request (Fail Open) so we don't block users due to a bug.
    next();
  }
};