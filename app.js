import express from "express";
import cors from "cors";
import { errorHandler } from "./src/middlewares/error.middleware.js";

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

app.use(errorHandler);


export {app};