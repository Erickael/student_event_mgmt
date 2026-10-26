import { Router, type Response } from "express";
import { AppDataSource } from "../data-source";
import { NewsComment } from "../entities/NewsComment";
import { NewsPost } from "../entities/NewsPost";
import { User } from "../entities/User";
import { authenticate, type AuthenticatedRequest } from "../middleware/auth";

const router = Router();
const PAGE_SIZE = 10;

router.get("/", authenticate(), async (_req, res: Response) => {
  try {
    const posts = await AppDataSource.getRepository(NewsPost)
      .createQueryBuilder("news")
      .innerJoin(User, "author", "author.user_id = news.author_id")
      .select([
        "news.news_id AS id",
        "news.title AS title",
        "news.body AS body",
        "news.created_at AS createdAt",
        "author.name AS author",
      ])
      .orderBy("news.created_at", "DESC")
      .getRawMany();
    return res.status(200).json({ news: posts });
  } catch (error) {
    console.error("List News Error:", error);
    return res.status(500).json({ message: "Unable to load announcements." });
  }
});

router.post(
  "/",
  authenticate(["admin"]),
  async (req: AuthenticatedRequest, res: Response) => {
    const { title, body } = req.body ?? {};
    if (
      typeof title !== "string" ||
      title.trim().length < 3 ||
      title.trim().length > 200 ||
      typeof body !== "string" ||
      body.trim().length < 10 ||
      body.trim().length > 20000
    ) {
      return res.status(400).json({ message: "Provide a title and announcement body." });
    }
    try {
      const post = AppDataSource.getRepository(NewsPost).create({
        title: title.trim(),
        body: body.trim(),
        author_id: req.user!.userId,
      });
      await AppDataSource.getRepository(NewsPost).save(post);
      return res.status(201).json({ message: "Announcement published.", id: post.news_id });
    } catch (error) {
      console.error("Create News Post Error:", error);
      return res.status(500).json({ message: "Unable to publish the announcement." });
    }
  },
);

router.get("/:id/comments", authenticate(), async (req, res: Response) => {
  const newsId = Number(req.params.id);
  const page = typeof req.query.page === "string" ? Number(req.query.page) : 1;
  if (!Number.isSafeInteger(newsId) || newsId < 1 || !Number.isSafeInteger(page) || page < 1) {
    return res.status(400).json({ message: "Provide valid news and page identifiers." });
  }
  try {
    const query = AppDataSource.getRepository(NewsComment)
      .createQueryBuilder("comment")
      .innerJoin(User, "user", "user.user_id = comment.user_id")
      .select([
        "comment.comment_id AS id",
        "comment.body AS body",
        "comment.created_at AS createdAt",
        "user.name AS author",
      ])
      .where("comment.news_id = :newsId", { newsId });
    const [comments, total] = await Promise.all([
      query
        .orderBy("comment.created_at", "DESC")
        .skip((page - 1) * PAGE_SIZE)
        .take(PAGE_SIZE)
        .getRawMany(),
      AppDataSource.getRepository(NewsComment).countBy({ news_id: newsId }),
    ]);
    return res.status(200).json({
      comments,
      pagination: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
    });
  } catch (error) {
    console.error("List News Comments Error:", error);
    return res.status(500).json({ message: "Unable to load announcement comments." });
  }
});

router.post(
  "/:id/comments",
  authenticate(["alumni"]),
  async (req: AuthenticatedRequest, res: Response) => {
    const newsId = Number(req.params.id);
    const { body } = req.body ?? {};
    if (
      !Number.isSafeInteger(newsId) ||
      newsId < 1 ||
      typeof body !== "string" ||
      body.trim().length < 1 ||
      body.trim().length > 5000
    ) {
      return res.status(400).json({ message: "Provide valid comment text." });
    }
    try {
      const postExists = await AppDataSource.getRepository(NewsPost).existsBy({
        news_id: newsId,
      });
      if (!postExists) return res.status(404).json({ message: "Announcement not found." });
      const comment = AppDataSource.getRepository(NewsComment).create({
        news_id: newsId,
        user_id: req.user!.userId,
        body: body.trim(),
      });
      await AppDataSource.getRepository(NewsComment).save(comment);
      return res.status(201).json({ message: "Comment added." });
    } catch (error) {
      console.error("Create News Comment Error:", error);
      return res.status(500).json({ message: "Unable to add the comment." });
    }
  },
);

export default router;
