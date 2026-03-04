import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";
import express from "express";
import cors from "cors";
import { errorHandler } from "./src/middlewares/error.middleware.js";
import cookieParser from "cookie-parser";
import { rateLimiter } from "./src/middlewares/rateLimiter.middleware.js";
import userRouter from "./src/routes/user.routes.js";
import transactionRouter from "./src/routes/transaction.routes.js";
import currecyRouter from "./src/routes/currency.routes.js"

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

app.use(cookieParser());

app.use(rateLimiter);

const swaggerOptions = {
    definition: {
        openapi: "3.0.0",
        // ... info and servers ...
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: "http",
                    scheme: "bearer",
                    bearerFormat: "JWT",
                },
            },
        },
    },
    apis: ["./src/docs/*.yaml"],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

// Redirect base URL to the API documentation
app.get("/", (req, res) => {
    res.redirect("/api-docs");
});

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/api/v1/users", userRouter);

app.use("/api/v1/transaction", transactionRouter);

app.use("/api/v1/currency", currecyRouter);

app.get("/api/v1/healthcheck", (req, res) => {
    res.status(200).json({ success: true, message: "OK" });
});

app.use(errorHandler);

export { app };