import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { depositMoney, getDashboardStats, getTransactionHistory, transferMoney } from "../controllers/transaction.controller.js";


const router = Router();

router.route("/depositMoney").post(verifyJWT, depositMoney);

router.route("/transfer").post(verifyJWT, transferMoney);

router.route("/history").get(verifyJWT, getTransactionHistory);

router.route("/dashboard").get(verifyJWT, getDashboardStats);

export default router;
