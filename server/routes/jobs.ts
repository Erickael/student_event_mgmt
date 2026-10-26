import { Router, type Response } from "express";
import { AppDataSource } from "../data-source";
import { AlumniProfile } from "../entities/AlumniProfile";
import { JobPost } from "../entities/JobPost";
import { User } from "../entities/User";
import { authenticate, type AuthenticatedRequest } from "../middleware/auth";

const router = Router();

router.get("/", authenticate(), async (req, res: Response) => {
  const page = typeof req.query.page === "string" ? Number(req.query.page) : 1;
  if (!Number.isSafeInteger(page) || page < 1) {
    return res.status(400).json({ message: "Page must be a positive integer." });
  }
  try {
    const query = AppDataSource.getRepository(JobPost)
      .createQueryBuilder("job")
      .innerJoinAndSelect("job.alumni", "profile")
      .innerJoinAndSelect("profile.user", "user")
      .where("profile.is_approved = :approved", { approved: true })
      .andWhere("user.is_active = :active", { active: true })
      .andWhere("user.role = :role", { role: "alumni" });
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
    if (q) {
      query.andWhere(
        "(job.title LIKE :q OR job.company LIKE :q OR job.location LIKE :q)",
        { q: `%${q}%` },
      );
    }
    const pageSize = 12;
    const [jobs, total] = await query
      .orderBy("job.posted_at", "DESC")
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return res.status(200).json({
      jobs: jobs.map((job) => ({
        id: job.job_id,
        title: job.title,
        company: job.company,
        location: job.location,
        description: job.description,
        deadline: job.deadline,
        postedAt: job.posted_at,
        postedBy: job.alumni.user.name,
      })),
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    console.error("List Jobs Error:", error);
    return res.status(500).json({ message: "Unable to load job listings." });
  }
});

router.post(
  "/",
  authenticate(["alumni"]),
  async (req: AuthenticatedRequest, res: Response) => {
    const { title, company, location, description, deadline } = req.body ?? {};
    const deadlineDate = typeof deadline === "string" ? new Date(deadline) : null;
    if (
      typeof title !== "string" ||
      title.trim().length < 3 ||
      title.trim().length > 200 ||
      typeof company !== "string" ||
      company.trim().length < 2 ||
      company.trim().length > 150 ||
      typeof location !== "string" ||
      location.trim().length < 2 ||
      location.trim().length > 150 ||
      typeof description !== "string" ||
      description.trim().length < 10 ||
      description.trim().length > 10000 ||
      !deadlineDate ||
      Number.isNaN(deadlineDate.getTime()) ||
      deadlineDate.getTime() < Date.now()
    ) {
      return res.status(400).json({ message: "Provide valid job details and a future deadline." });
    }
    try {
      const profile = await AppDataSource.getRepository(AlumniProfile).findOneBy({
        user_id: req.user!.userId,
      });
      if (!profile?.is_approved) {
        return res.status(403).json({ message: "An approved alumni profile is required to post jobs." });
      }
      const job = AppDataSource.getRepository(JobPost).create({
        alumni_id: profile.alumni_id,
        title: title.trim(),
        company: company.trim(),
        location: location.trim(),
        description: description.trim(),
        deadline: deadlineDate,
      });
      await AppDataSource.getRepository(JobPost).save(job);
      return res.status(201).json({ message: "Job listing published.", id: job.job_id });
    } catch (error) {
      console.error("Create Job Listing Error:", error);
      return res.status(500).json({ message: "Unable to publish the job listing." });
    }
  },
);

export default router;
