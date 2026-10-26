import { Router, type Response } from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { AppDataSource } from "../data-source";
import { AlumniProfile } from "../entities/AlumniProfile";
import { User } from "../entities/User";
import { authenticate, type AuthenticatedRequest } from "../middleware/auth";

const router = Router();
const profileDirectory = path.resolve(process.cwd(), "uploads", "profiles");
fs.mkdirSync(profileDirectory, { recursive: true });

const imageExtensions: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const profileUpload = multer({
  storage: multer.diskStorage({
    destination: profileDirectory,
    filename: (req: AuthenticatedRequest, file, callback) => {
      const extension = imageExtensions[file.mimetype];
      callback(
        extension ? null : new Error("Only JPEG, PNG, and WebP images are allowed."),
        `${req.user?.userId ?? "profile"}-${Date.now()}${extension ?? ""}`,
      );
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    callback(
      null,
      Object.hasOwn(imageExtensions, file.mimetype),
    );
  },
});

function publicProfile(profile: AlumniProfile) {
  return {
    userId: profile.user.user_id,
    name: profile.user.name,
    graduationYear: profile.graduation_year,
    degree: profile.degree,
    company: profile.company,
    designation: profile.designation,
    linkedinUrl: profile.linkedin_url,
    bio: profile.bio,
    workHistory: profile.work_history,
    profilePicUrl: profile.profile_pic_url
      ? `${(process.env.API_URL || "http://localhost:5000").replace(/\/+$/, "")}${profile.profile_pic_url}`
      : null,
  };
}

router.get("/", authenticate(), async (req: AuthenticatedRequest, res: Response) => {
  const pageValue = typeof req.query.page === "string" ? Number(req.query.page) : 1;
  if (!Number.isSafeInteger(pageValue) || pageValue < 1) {
    return res.status(400).json({ message: "Page must be a positive integer." });
  }

  try {
    const query = AppDataSource.getRepository(AlumniProfile)
      .createQueryBuilder("profile")
      .innerJoinAndSelect("profile.user", "user")
      .where("profile.is_approved = :approved", { approved: true })
      .andWhere("user.is_active = :active", { active: true });
    query.andWhere("user.role = :role", { role: "alumni" });
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
    const degree = typeof req.query.degree === "string" ? req.query.degree.trim().slice(0, 100) : "";
    const company = typeof req.query.company === "string" ? req.query.company.trim().slice(0, 100) : "";
    const year =
      typeof req.query.year === "string" && /^\d{4}$/.test(req.query.year)
        ? Number(req.query.year)
        : null;
    if (req.query.year !== undefined && year === null) {
      return res.status(400).json({ message: "Graduation year must be a four-digit year." });
    }
    if (q) query.andWhere("user.name LIKE :q", { q: `%${q}%` });
    if (degree) query.andWhere("profile.degree LIKE :degree", { degree: `%${degree}%` });
    if (company) query.andWhere("profile.company LIKE :company", { company: `%${company}%` });
    if (year !== null) query.andWhere("profile.graduation_year = :year", { year });

    const pageSize = 12;
    const [profiles, total] = await query
      .orderBy("user.name", "ASC")
      .skip((pageValue - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return res.status(200).json({
      alumni: profiles.map(publicProfile),
      pagination: { page: pageValue, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    console.error("Alumni Directory Error:", error);
    return res.status(500).json({ message: "Unable to load the alumni directory." });
  }
});

router.get(
  "/profile",
  authenticate(["alumni"]),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const profile = await AppDataSource.getRepository(AlumniProfile).findOne({
        where: { user_id: req.user!.userId },
        relations: { user: true },
      });
      if (!profile) return res.status(404).json({ message: "Alumni profile not found." });
      return res.status(200).json({ profile: publicProfile(profile), isApproved: profile.is_approved });
    } catch (error) {
      console.error("Get Alumni Profile Error:", error);
      return res.status(500).json({ message: "Unable to load your profile." });
    }
  },
);

router.put(
  "/profile",
  authenticate(["alumni"]),
  async (req: AuthenticatedRequest, res: Response) => {
    const { graduationYear, degree, company, designation, linkedinUrl, bio, workHistory } =
      req.body ?? {};
    const year = Number(graduationYear);
    const currentYear = new Date().getFullYear();
    if (
      !Number.isInteger(year) ||
      year < 1950 ||
      year > currentYear + 10 ||
      typeof degree !== "string" ||
      degree.trim().length < 2 ||
      degree.trim().length > 100 ||
      [company, designation].some(
        (value) => value !== undefined && value !== null && typeof value !== "string",
      ) ||
      [bio, workHistory].some(
        (value) => value !== undefined && value !== null && typeof value !== "string",
      ) ||
      (linkedinUrl &&
        (typeof linkedinUrl !== "string" ||
          !/^https:\/\/(www\.)?linkedin\.com\//i.test(linkedinUrl)))
    ) {
      return res.status(400).json({ message: "Provide valid alumni profile details." });
    }

    try {
      const repository = AppDataSource.getRepository(AlumniProfile);
      const profile = await repository.findOneBy({ user_id: req.user!.userId });
      if (!profile) return res.status(404).json({ message: "Alumni profile not found." });
      profile.graduation_year = year;
      profile.degree = degree.trim();
      profile.company = typeof company === "string" ? company.trim().slice(0, 150) || null : null;
      profile.designation =
        typeof designation === "string" ? designation.trim().slice(0, 150) || null : null;
      profile.linkedin_url =
        typeof linkedinUrl === "string" ? linkedinUrl.trim().slice(0, 255) || null : null;
      profile.bio = typeof bio === "string" ? bio.trim().slice(0, 5000) || null : null;
      profile.work_history =
        typeof workHistory === "string" ? workHistory.trim().slice(0, 10000) || null : null;
      await repository.save(profile);
      return res.status(200).json({ message: "Profile updated." });
    } catch (error) {
      console.error("Update Alumni Profile Error:", error);
      return res.status(500).json({ message: "Unable to update your profile." });
    }
  },
);

router.put(
  "/profile/picture",
  authenticate(["alumni"]),
  profileUpload.single("profilePic"),
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.file) {
      return res.status(400).json({ message: "Select a JPEG, PNG, or WebP image under 2 MB." });
    }
    try {
      const repository = AppDataSource.getRepository(AlumniProfile);
      const profile = await repository.findOneBy({ user_id: req.user!.userId });
      if (!profile) {
        await fs.promises.unlink(req.file.path);
        return res.status(404).json({ message: "Alumni profile not found." });
      }
      profile.profile_pic_url = `/uploads/profiles/${req.file.filename}`;
      await repository.save(profile);
      return res.status(200).json({
        profilePicUrl: `${(process.env.API_URL || "http://localhost:5000").replace(/\/+$/, "")}${profile.profile_pic_url}`,
      });
    } catch (error) {
      await fs.promises.unlink(req.file.path).catch((unlinkError: unknown) => {
        console.error("Failed to clean up an unsuccessful profile upload:", unlinkError);
      });
      console.error("Update Profile Picture Error:", error);
      return res.status(500).json({ message: "Unable to update your profile picture." });
    }
  },
);

export default router;
