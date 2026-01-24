import express from "express";
import cors from "cors";
import { errorHandler } from "./src/middlewares/error.middleware.js";
import cookieParser from "cookie-parser";

const app = express();

app.use(express.json({
    limit: "16kb"
}));

app.use(express.urlencoded({
    extended: true,
    limit: "16kb"
})); //Handles data from HTML Forms or Postman's x-www-form-urlencoded

app.use(cors({
    origin: process.env.CORS_ORIGIN,    
    credentials: true, //Allows the browser to send cookies
}));

app.use(cookieParser())

app.use(errorHandler);

app.use(rateLimiter);

import userRouter from "./src/routes/user.routes.js";

app.use("/api/v1/users", userRouter);

import transactionRouter from "./src/routes/transaction.routes.js";
import { rateLimiter } from "./src/middlewares/rateLimiter.middleware.js";

app.use("/api/v1/transaction", transactionRouter);

export {app};