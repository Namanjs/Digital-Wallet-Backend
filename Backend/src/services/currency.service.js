import axios from 'axios';
import redisClient from "../config/redis.js";
import { ApiError } from "../utils/ApiError.js";

const getExchangeRate = async (fromCurrency, toCurrency) => {

    const key = `rate:${fromCurrency}:${toCurrency}`; //a key to first check redisClient before api request

    try {
    
        const cachedRate = await redisClient.get(key);
        if(cachedRate){
            return Number(cachedRate);
        }
        
    } catch (error) {
        console.log("Redis is down, ignoring cache")
    }

    try {
        const response = await axios.get(`https://api.freecurrencyapi.com/v1/latest?apikey=${process.env.CURRENCY_API_KEY}&base_currency=${fromCurrency}&currencies=${toCurrency}`);

        const rate = response.data.data[toCurrency] //axios always wrapped the response in data; thus two data

        if(!rate){
            throw new ApiError(400, "Invalid Currency Code");
        }

        await redisClient.set(key, rate, "EX", 3600); //expire in 1 hr

        return rate;
    } catch (error) {
        console.error("REDIS/Api Error:", error.response?.data || error.message);
        throw new ApiError(503, "Currency Service Unavailable");
    }
};

export { getExchangeRate }