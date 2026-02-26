import request from "supertest";
import { app } from "../app.js";
import { User } from "../src/models/user.models.js";

describe("Transaction Endpoints", () => {
    let aliceToken;
    let aliceId;
    let bobId;

    beforeEach(async () => {
        const aliceRes = await request(app)
            .post("/api/v1/users/registerUser")
            .send({
                username: "alice",
                email: "alice@test.com",
                password: "password123"
            });

        const loginRes = await request(app)
            .post("/api/v1/users/login")
            .send({
                username: "alice",
                password: "password123"
            });

        console.log("LOGIN RESPONSE BODY:", loginRes.body);

        const cookies = loginRes.headers['set-cookie'];
        aliceToken = cookies.find(c => c.startsWith('accessToken')).split(';')[0].split('=')[1];
        aliceId = loginRes.body.data.user._id;

        const bobRes = await request(app)
            .post("/api/v1/users/registerUser")
            .send({
                username: "bob",
                email: "bob@test.com",
                password: "password123"
            });
        bobId = bobRes.body.data._id;
    });

    it("Should successfully transfer money and update both balances", async () => {
        const depositRes = await request(app)
            .post("/api/v1/transaction/depositMoney")
            .set("Cookie", `accessToken=${aliceToken}`)
            .send({
                money: 1000,
                idempotencyKey: 10001
            });

        // DEBUG: Check if deposit actually worked
        if (depositRes.statusCode !== 200) {
            console.error("DEPOSIT FAILED:", depositRes.body);
        }
        expect(depositRes.statusCode).toBe(200); // Stop test here if deposit fails

        const transferRes = await request(app)
            .post("/api/v1/transaction/transfer")
            .set("Cookie", `accessToken=${aliceToken}`)
            .send({
                money: 200,
                receiverId: bobId,
                idempotencyKey: 10002
            });

        if (transferRes.statusCode !== 200) {
            console.error("TRANSFER FAILED:", transferRes.body);
        }

        expect(transferRes.statusCode).toBe(200);

        const aliceInDb = await User.findById(aliceId);
        const bobInDb = await User.findById(bobId);

        expect(aliceInDb.balance).toBe(800); // 1000 - 200
        expect(bobInDb.balance).toBe(200);   // 0 + 200
    });
});