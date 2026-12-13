import { StatusCodes } from "http-status-codes";
import mongoose from "mongoose";
import { ApiError } from "../utils/apiError.js";

export function errorHandler(err, _req, res, _next) {
  const isProd = process.env.NODE_ENV === "production";

  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      details: err.details
    });
  }

  if (err?.name === "ZodError") {
    return res.status(StatusCodes.UNPROCESSABLE_ENTITY).json({
      success: false,
      message: "Validation error",
      details: err.issues?.map((i) => ({
        path: i.path?.join("."),
        message: i.message
      }))
    });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(StatusCodes.UNPROCESSABLE_ENTITY).json({
      success: false,
      message: "Validation error",
      details: Object.values(err.errors).map((e) => e.message)
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: `Invalid ${err.path || "identifier"}`
    });
  }

  if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && err?.status === 400 && "body" in err)) {
    return res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: "Invalid JSON payload"
    });
  }

  if (err?.code === 11000) {
    return res.status(StatusCodes.CONFLICT).json({
      success: false,
      message: "Duplicate key error",
      details: err.keyValue
    });
  }

  const status = err?.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
  return res.status(status).json({
    success: false,
    message: err?.message ?? "Server error",
    ...(isProd ? {} : { stack: err?.stack })
  });
}

