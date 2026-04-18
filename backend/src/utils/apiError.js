import { StatusCodes } from "http-status-codes";

export class ApiError extends Error {
  constructor(message, statusCode = StatusCodes.BAD_REQUEST, details) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

