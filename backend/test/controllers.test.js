import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parsePagination } from "../src/utils/pagination.js";
import { serializeUser } from "../src/utils/serializeUser.js";

process.env.MONGO_URI ??= "mongodb://127.0.0.1:27017/bachelor_meal_test";
process.env.JWT_ACCESS_SECRET ??= "test_secret_not_for_production";

const [{ registerSchema, loginSchema }, { addCostSchema }, { upsertMealSchema }, { inviteMemberSchema }] =
  await Promise.all([
    import("../src/controllers/authController.js"),
    import("../src/controllers/costController.js"),
    import("../src/controllers/mealController.js"),
    import("../src/controllers/groupController.js")
  ]);

describe("pagination and serialization helpers", () => {
  it("parses valid pagination and falls back safely on invalid values", () => {
    assert.deepEqual(parsePagination({ page: "3", limit: "20" }), {
      page: 3,
      limit: 20,
      skip: 40
    });
    assert.deepEqual(parsePagination({ page: "abc", limit: "999" }), {
      page: 1,
      limit: 50,
      skip: 0
    });
    assert.deepEqual(parsePagination({ page: "-2", limit: "1" }), {
      page: 1,
      limit: 5,
      skip: 0
    });
  });

  it("serializes user documents with id and omits passwordHash", () => {
    const serialized = serializeUser({
      _id: "user123",
      name: "Dipu",
      email: "dipu@example.com",
      phone: "01700000000",
      passwordHash: "secret-hash"
    });
    assert.deepEqual(serialized, {
      id: "user123",
      name: "Dipu",
      email: "dipu@example.com",
      phone: "01700000000",
      groupId: null
    });
    assert.equal("passwordHash" in serialized, false);
  });
});

describe("controller validation schemas", () => {
  it("rejects whitespace-only register and login fields", () => {
    assert.equal(
      registerSchema.safeParse({
        body: { name: "   ", email: "a@b.com", phone: "01700000", password: "secret" }
      }).success,
      false
    );
    assert.equal(
      loginSchema.safeParse({
        body: { identifier: "  ", password: "secret" }
      }).success,
      false
    );
  });

  it("rejects negative or non-finite cost amounts and meal counts", () => {
    assert.equal(
      addCostSchema.safeParse({ body: { date: "2026-12-13", amount: -5 } }).success,
      false
    );
    assert.equal(
      addCostSchema.safeParse({ body: { date: "2026-12-13", amount: Number.POSITIVE_INFINITY } }).success,
      false
    );
    assert.equal(
      upsertMealSchema.safeParse({ body: { date: "2026-12-13", lunch: -1 } }).success,
      false
    );
    assert.equal(
      inviteMemberSchema.safeParse({ body: { phone: "   123   " } }).success,
      false
    );
  });
});
