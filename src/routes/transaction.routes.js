import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { depositMoney, transferMoney } from "../controllers/transaction.controller.js";


const router = Router();

router.route("/depositMoney").post(verifyJWT, depositMoney);

router.route("/transfer").post(verifyJWT, transferMoney);

export default router;
