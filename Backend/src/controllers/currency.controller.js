import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { getExchangeRate } from "../services/currency.service.js";

const convertCurrency = asyncHandler(async (req, res) => {
    const { from , to, amount } = req.query;

    if(!from || !to || !amount){
        throw new ApiError(400, "Missing required fields: from, to, amount");
    }

    const numericAmount = Number(amount);
    if(numericAmount <= 0){
        throw new ApiError(400, "Amount must be positive");
    }

    const rate = await getExchangeRate(from.toUpperCase(), to.toUpperCase());
    const convertAmount = numericAmount * rate;

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                from,
                to,
                rate,
                convertAmount
            },
            "Currency converted successfully"
        )
    );
});

export { convertCurrency }