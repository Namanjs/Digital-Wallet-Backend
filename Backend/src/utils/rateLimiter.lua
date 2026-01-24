-- 1. Inputs (The Setup)local key = KEYS[1]                  -- "user:123"
local key = KEYS[1]
local capacity = tonumber(ARGV[1])   -- "Bucket Size" (e.g., 10)
local rate = tonumber(ARGV[2])       -- "Refill Rate" (e.g., 1 token/sec)
local now = tonumber(ARGV[3])        -- "Current Time"
local requested = tonumber(ARGV[4])  -- "Cost" (1 token)

-- 2. Fetch State (Look inside the bucket)
local last_refilled = tonumber(redis.call("HGET", key, "last_refilled")) --Hash Get(like js object), get the value of last_refilled and tokens from obj at key
local tokens = tonumber(redis.call("HGET", key, "tokens"))

-- 3. First Time Visitor? (Initialize)
if last_refilled == nil then
  tokens = capacity
  last_refilled = now
end

-- 4.Lazy Refill (Calculus)
-- We calculate how many tokens *would have* appeared since the last visit.
local delta = math.max(0, now - last_refilled)        -- Time passed
local filled_tokens = math.min(capacity, tokens + (delta * rate)) -- Add drops

local allowed = 0
local remaining = filled_tokens

-- 5. The Check: Can they afford it?
if filled_tokens >= requested then
  allowed = 1
  remaining = filled_tokens - requested
  
  -- 6. Save the new state
  redis.call("HSET", key, "last_refilled", now, "tokens", remaining)
  redis.call("EXPIRE", key, 3600) -- Clean up after 1 hour
end

-- 7. Return Result
return { allowed, remaining }