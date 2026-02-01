import mongoose from "mongoose";
import { ApiError } from "../utils/ApiError.js";

const errorHandler = (err, req, res, next) => { //error handlers are the expection, they have 4 arguments
    let error = err; //Creating a copy as we don't wish to mutate the original error

    if(!(error instanceof ApiError)){ //Checking if error is already formatted using our custom class
        const statusCode = error.statusCode || error instanceof mongoose.Error ? 400 : 500;
        const message = error.message || "Something went wrong";
        error = new ApiError(statusCode, message, error?.errors || [], err.stack)
    }

    const response = {
        ...error,
        message: error.message,//message doesn't show up when we do (...error), we force it to show up
        ...(process.env.NODE_ENV === "development" ? {stack: error.stack} : {})
    };

    return res.status(error.statusCode).json(response);
};

export {errorHandler}

