import { Request, Response, NextFunction } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import jwt from "jsonwebtoken";
import { jwtSecret } from "../config";

export interface JwtPayload {
  userId: number;
  email: string;
  role: string;
}

export interface AuthenticatedRequest<
  Params extends ParamsDictionary = ParamsDictionary,
> extends Request<Params> {
  user?: JwtPayload;
}

export const authenticate = (roles: string[] = []) => {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    const authHeader = req.headers.authorization;
    const match = authHeader?.match(/^Bearer\s+(\S+)$/i);
    const token = match?.[1];

    if (!token) {
      res.status(401).json({ message: "A bearer access token is required." });
      return;
    }

    try {
      const decoded = jwt.verify(token, jwtSecret);
      if (
        typeof decoded === "string" ||
        decoded.type !== "access" ||
        typeof decoded.userId !== "number" ||
        typeof decoded.email !== "string" ||
        typeof decoded.role !== "string"
      ) {
        res.status(401).json({ message: "Invalid access token." });
        return;
      }

      if (roles.length > 0 && !roles.includes(decoded.role)) {
        res.status(403).json({ message: "Forbidden" });
        return;
      }

      req.user = {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
      };
      next();
    } catch {
      res.status(401).json({ message: "Invalid or expired access token." });
      return;
    }
  };
};
