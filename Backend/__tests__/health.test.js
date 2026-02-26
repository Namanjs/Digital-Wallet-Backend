import request from "supertest";
import { app } from "../app.js";

describe("Health Check Endpoint", () => {
  it("should return 200 OK", async () => {
    // 1. Arrange (Supertest wraps the app)
    const res = await request(app).get("/api/v1/healthcheck"); 
    
    // 2. Act (Wait for response)
    
    // 3. Assert (Check expectation)
    expect(res.statusCode).toEqual(200);
    expect(res.body.success).toBe(true);
  });
});