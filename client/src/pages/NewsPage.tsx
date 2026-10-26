import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import PortalHeader from "../components/PortalHeader";
import {
  addNewsComment,
  ApiError,
  getNews,
  getNewsComments,
  publishNews,
} from "../lib/api";
import { useAuth } from "../lib/auth-context";

interface NewsItem {
  id: number;
  title: string;
  body: string;
  createdAt: string;
  author: string;
}

interface NewsCommentItem {
  id: number;
  body: string;
  createdAt: string;
  author: string;
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export default function NewsPage() {
  const { user } = useAuth();
  const [news, setNews] = useState<NewsItem[]>([]);
  const [commentsByNews, setCommentsByNews] = useState<Record<number, NewsCommentItem[]>>({});
  const [commentPages, setCommentPages] = useState<
    Record<number, { page: number; totalPages: number }>
  >({});
  const [commentText, setCommentText] = useState<Record<number, string>>({});
  const [announcement, setAnnouncement] = useState({ title: "", body: "" });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadComments = useCallback(async (newsId: number, page: number) => {
    const result = await getNewsComments(newsId, page);
    setCommentsByNews((current) => ({ ...current, [newsId]: result.comments }));
    setCommentPages((current) => ({
      ...current,
      [newsId]: {
        page: result.pagination.page,
        totalPages: result.pagination.totalPages,
      },
    }));
  }, []);

  const loadNews = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const result = await getNews();
      setNews(result.news);
      const commentResults = await Promise.all(
        result.news.map(async (item) => ({
          id: item.id,
          result: await getNewsComments(item.id),
        })),
      );
      setCommentsByNews(Object.fromEntries(commentResults.map(({ id, result: comments }) => [id, comments.comments])));
      setCommentPages(
        Object.fromEntries(
          commentResults.map(({ id, result: comments }) => [
            id,
            {
              page: comments.pagination.page,
              totalPages: comments.pagination.totalPages,
            },
          ]),
        ),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load announcements.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadNews());
  }, [loadNews]);

  const handlePublish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const result = await publishNews(announcement);
      setNotice(result.message);
      setAnnouncement({ title: "", body: "" });
      await loadNews();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to publish the announcement.");
    }
  };

  const handleComment = async (event: FormEvent<HTMLFormElement>, newsId: number) => {
    event.preventDefault();
    const body = commentText[newsId]?.trim() ?? "";
    if (!body) return;
    setError("");
    setNotice("");
    try {
      const result = await addNewsComment(newsId, body);
      setNotice(result.message);
      setCommentText((current) => ({ ...current, [newsId]: "" }));
      await loadComments(newsId, commentPages[newsId]?.page ?? 1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to add your comment.");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <PortalHeader />
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-accent">Campus community</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">News & announcements</h1>
          <p className="mt-2 text-muted-foreground">Updates from your college community.</p>
        </header>
        {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="mb-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {user?.role === "admin" && (
          <form onSubmit={(event) => void handlePublish(event)} className="mb-6 space-y-4 rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10">
            <h2 className="text-lg font-semibold">Publish announcement</h2>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Title
              <Input required minLength={3} maxLength={200} value={announcement.title} onChange={(event) => setAnnouncement((current) => ({ ...current, title: event.target.value }))} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Announcement
              <textarea required minLength={10} maxLength={20000} className="min-h-28 rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" value={announcement.body} onChange={(event) => setAnnouncement((current) => ({ ...current, body: event.target.value }))} />
            </label>
            <Button type="submit">Publish update</Button>
          </form>
        )}
        {isLoading ? (
          <p role="status" className="py-12 text-center text-muted-foreground">Loading announcements...</p>
        ) : news.length === 0 ? (
          <section className="rounded-2xl bg-card px-6 py-16 text-center shadow-sm ring-1 ring-foreground/10">
            <h2 className="text-lg font-semibold">No announcements yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">College news and updates will appear here.</p>
          </section>
        ) : (
          <div className="space-y-5">
            {news.map((item) => (
              <article key={item.id} className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10 sm:p-6">
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">{dateFormatter.format(new Date(item.createdAt))} · {item.author}</p>
                <h2 className="mt-2 text-xl font-semibold">{item.title}</h2>
                <p className="mt-3 whitespace-pre-wrap leading-relaxed text-muted-foreground">{item.body}</p>
                <section aria-label={`Comments on ${item.title}`} className="mt-6 border-t pt-5">
                  <h3 className="text-sm font-semibold">Alumni discussion</h3>
                  {(commentsByNews[item.id] ?? []).length > 0 ? (
                    <ul className="mt-3 space-y-3">
                      {(commentsByNews[item.id] ?? []).map((comment) => (
                        <li key={comment.id} className="rounded-xl bg-muted/60 p-3">
                          <p className="whitespace-pre-wrap text-sm">{comment.body}</p>
                          <p className="mt-2 text-xs text-muted-foreground">{comment.author} · {dateFormatter.format(new Date(comment.createdAt))}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">No comments yet.</p>
                  )}
                  {(commentPages[item.id]?.totalPages ?? 1) > 1 && (
                    <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                      <Button
                        type="button"
                        variant="outline"
                        isDisabled={(commentPages[item.id]?.page ?? 1) <= 1}
                        onPress={() =>
                          void loadComments(
                            item.id,
                            (commentPages[item.id]?.page ?? 1) - 1,
                          )
                        }
                      >
                        Previous comments
                      </Button>
                      <span className="text-muted-foreground">
                        Page {commentPages[item.id]?.page ?? 1} of {commentPages[item.id]?.totalPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        isDisabled={(commentPages[item.id]?.page ?? 1) >= (commentPages[item.id]?.totalPages ?? 1)}
                        onPress={() =>
                          void loadComments(
                            item.id,
                            (commentPages[item.id]?.page ?? 1) + 1,
                          )
                        }
                      >
                        Next comments
                      </Button>
                    </div>
                  )}
                  {user?.role === "alumni" && (
                    <form onSubmit={(event) => void handleComment(event, item.id)} className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <Input
                        aria-label="Write a comment"
                        maxLength={5000}
                        value={commentText[item.id] ?? ""}
                        onChange={(event) => setCommentText((current) => ({ ...current, [item.id]: event.target.value }))}
                        placeholder="Share a thoughtful comment"
                        required
                      />
                      <Button type="submit" className="sm:min-w-28">Comment</Button>
                    </form>
                  )}
                </section>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
