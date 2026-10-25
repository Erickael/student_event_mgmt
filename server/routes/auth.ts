import { Router, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { AppDataSource } from "../data-source";
import { User } from "../entities/User";

const router = Router();
const userRepository = AppDataSource.getRepository(User);

interface VerificationJwtPayload {
  email: string;
  userId: number;
}

router.get(
  "/verify/:token",
  async (req: Request<{ token: string }>, res: Response) => {
    const frontendUrl = process.env.CLIENT_URL || "http://localhost:5173";

    try {
      const { token } = req.params;
      const jwtSecret = process.env.JWT_SECRET || "your_jwt_secret_key";

      const decoded = jwt.verify(token, jwtSecret) as VerificationJwtPayload;

      const user = await userRepository.findOneBy({ email: decoded.email });

      if (!user) {
        return res.redirect(`${frontendUrl}?error=user_not_found`);
      }

      if (!user.is_verified) {
        user.is_verified = true;
        await userRepository.save(user);
      }

      return res.redirect(`${frontendUrl}?verified=true`);
    } catch (error) {
      console.error("Verification Error:", error);
      return res.redirect(`${frontendUrl}?error=invalid_token`);
    }
  },
);

export default router;
