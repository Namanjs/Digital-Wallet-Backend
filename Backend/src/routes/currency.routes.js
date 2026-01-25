import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { convertCurrency } from "../controllers/currency.controller.js";

const router = Router();

router.route("/convert").get(verifyJWT, convertCurrency);

export default router;