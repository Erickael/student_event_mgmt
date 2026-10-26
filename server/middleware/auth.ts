import { Request, Response, NextFunction } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import jwt from "jsonwebtoken";
import { jwtSecret } from "../config";
import { AppDataSource } from "../data-source";
import { User } from "../entities/User";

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

    let decoded: jwt.JwtPayload;
    try {
      const payload = jwt.verify(token, jwtSecret);
      if (
        typeof payload === "string" ||
        payload.type !== "access" ||
        typeof payload.userId !== "number" ||
        typeof payload.email !== "string" ||
        typeof payload.role !== "string"
      ) {
        res.status(401).json({ message: "Invalid access token." });
        return;
      }
      decoded = payload;
    } catch {
      res.status(401).json({ message: "Invalid or expired access token." });
      return;
    }

    void AppDataSource.getRepository(User)
      .findOneBy({ user_id: decoded.userId })
      .then((user) => {
        if (!user || !user.is_active) {
          res.status(403).json({ message: "This account is unavailable." });
          return;
        }
        if (user.role !== decoded.role) {
          res.status(403).json({ message: "Your account permissions changed. Sign in again." });
          return;
        }
        if (roles.length > 0 && !roles.includes(user.role)) {
          res.status(403).json({ message: "You do not have permission to perform this action." });
          return;
        }
        req.user = {
          userId: user.user_id,
          email: user.email,
          role: user.role,
        };
        next();
      })
      .catch((error: unknown) => {
        console.error("Authentication User Lookup Error:", error);
        res.status(500).json({ message: "Unable to verify your account." });
      });
  };
};
