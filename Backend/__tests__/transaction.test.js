import request from "supertest";
import { app } from "../app.js";
import { User } from "../src/models/user.models.js";
import { Transfer } from "../src/models/transfer.model.js";

async function register(username) {
    const client = request.agent(app).set("X-Forwarded-For", username);
    const credentials = { username, password: "password123" };
    const user = await client.post("/api/v1/users/registerUser")
        .send({ ...credentials, email: username + "@test.com" }).expect(201);
    await client.post("/api/v1/users/login").send(credentials).expect(200);
    return { client, id: user.body.data._id };
}

const path = "/api/v1/transaction/";
const deposit = (user, money, idempotencyKey) =>
    user.client.post(path + "depositMoney").send({ money, idempotencyKey });

it("counts deposits as credits and returns recipient details", async () => {
    const alice = await register("alice");
    const bob = await register("bob");
    await deposit(alice, 1000, 1).expect(200);
    await alice.client.post(path + "transfer")
        .send({ receiverId: bob.id, money: 200, idempotencyKey: 2 }).expect(200);
    const { body } = await alice.client.get(path + "dashboard").expect(200);
    expect(body.data).toMatchObject({
        totalSent: 200, totalReceived: 1000, currentBalance: 800,
        recentTransaction: [
            { type: "Debit", otherParty: { username: "bob" } },
            { type: "Credit", amount: 1000 }
        ]
    });
    expect((await User.findById(bob.id)).balance).toBe(200);
});

it("allows the same key for different users only", async () => {
    const alice = await register("alice2");
    const bob = await register("bob2");
    await deposit(alice, 100, 1).expect(200);
    await deposit(bob, 200, 1).expect(200);
    await deposit(alice, 100, 1).expect(409);
    expect((await User.findById(alice.id)).balance).toBe(100);
});

it("rejects an overdraft during concurrent transfers without losing funds", async () => {
    const alice = await register("alice3");
    const bob = await register("bob3");
    await deposit(alice, 800, 1).expect(200);
    const results = await Promise.all([2, 3].map(idempotencyKey =>
        alice.client.post(path + "transfer").send({ receiverId: bob.id, money: 500, idempotencyKey })
    ));
    expect(results.map(r => r.status).sort()).toEqual([200, 400]);
    expect((await User.findById(alice.id)).balance).toBe(300);
    expect((await User.findById(bob.id)).balance).toBe(500);
    expect(await Transfer.countDocuments({ senderId: alice.id })).toBe(2);
});

it("rolls back the debit and releases the key if the recipient is missing", async () => {
    const alice = await register("alice4");
    await deposit(alice, 100, 1).expect(200);
    await alice.client.post(path + "transfer")
        .send({ receiverId: "000000000000000000000000", money: 50, idempotencyKey: 2 }).expect(404);
    expect((await User.findById(alice.id)).balance).toBe(100);
    await deposit(alice, 50, 2).expect(200);
});

it("commits simultaneous transfers when funds cover both", async () => {
    const alice = await register("alice5");
    const bob = await register("bob5");
    await deposit(alice, 1000, 1).expect(200);
    await Promise.all([2, 3].map(idempotencyKey =>
        alice.client.post(path + "transfer").send({ receiverId: bob.id, money: 500, idempotencyKey }).expect(200)
    ));
    expect((await User.findById(alice.id)).balance).toBe(0);
    expect((await User.findById(bob.id)).balance).toBe(1000);
});
