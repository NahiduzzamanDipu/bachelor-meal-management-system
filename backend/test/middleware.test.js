import { describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { z } from "zod";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { notFound } from "../src/middleware/notFound.js";
import { validate } from "../src/middleware/validate.js";
import { ApiError } from "../src/utils/apiError.js";

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
  return res;
}

describe("backend middleware", () => {
  it("formats ApiError with statusCode and details", () => {
    const res = mockRes();
    errorHandler(new ApiError("Not a member", 403, { role: "guest" }), {}, res, () => {});
    assert.equal(res.statusCode, 403);
    assert.deepEqual(res.body, {
      success: false,
      message: "Not a member",
      details: { role: "guest" }
    });
  });

  it("formats ZodError as 422 validation error", () => {
    const schema = z.object({ body: z.object({ name: z.string().min(2) }) });
    let caught;
    try {
      validate(schema)({ body: { name: "a" }, query: {}, params: {} }, {}, () => {});
    } catch (err) {
      caught = err;
    }
    const res = mockRes();
    errorHandler(caught, {}, res, () => {});
    assert.equal(res.statusCode, 422);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, "Validation error");
    assert.equal(res.body.details[0].path, "body.name");
  });

  it("formats Mongoose CastError as 400 Bad Request", () => {
    const res = mockRes();
    const err = new mongoose.Error.CastError("ObjectId", "bad-id", "_id");
    errorHandler(err, {}, res, () => {});
    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, {
      success: false,
      message: "Invalid _id"
    });
  });

  it("formats malformed JSON SyntaxError as 400 Bad Request without stack", () => {
    const res = mockRes();
    const err = new SyntaxError("Unexpected token");
    err.status = 400;
    err.body = "{";
    errorHandler(err, {}, res, () => {});
    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, {
      success: false,
      message: "Invalid JSON payload"
    });
  });

  it("formats Mongo duplicate key error as 409 Conflict", () => {
    const res = mockRes();
    errorHandler({ code: 11000, keyValue: { email: "a@b.com" } }, {}, res, () => {});
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.message, "Duplicate key error");
  });

  it("returns 404 payload from notFound middleware", () => {
    const res = mockRes();
    notFound({ method: "GET", originalUrl: "/api/missing" }, res);
    assert.equal(res.statusCode, 404);
    assert.deepEqual(res.body, {
      success: false,
      message: "Route not found: GET /api/missing"
    });
  });
});
