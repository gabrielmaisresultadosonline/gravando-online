import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { hashPassword, requireMember, requireUser, verifyPassword } from "./auth.server";
import { query, queryOne } from "./db.server";
import { getSetting } from "./settings.server";
import { passwordProblem, type FaqItem } from "./types";
import { resolveVideo } from "./videos.server";

export const getCourse = createServerFn({ method: "GET" }).handler(async () => {
  const user = await requireUser();
  const access = user.role === "admin" || user.status === "active";
  const pending = access
    ? null
    : await queryOne<{ order_number: string; product_name: string; amount_cents: number }>(
        `SELECT o.order_number, p.name AS product_name, o.amount_cents FROM orders o JOIN products p ON p.id = o.product_id
          WHERE o.user_id = $1 AND o.status = 'pending' ORDER BY o.created_at DESC LIMIT 1`,
        [user.id],
      );
  const modules = access
    ? await query<{ id: string; title: string; description: string; position: number }>(
        `SELECT m.id, m.title, m.description, m.position FROM modules m JOIN courses c ON c.id = m.course_id
          WHERE m.active AND c.active ORDER BY m.position, m.title`,
      )
    : [];
  const lessons = access
    ? await query<{ id: string; module_id: string; title: string; done: boolean }>(
        `SELECT l.id, l.module_id, l.title, (lp.id IS NOT NULL) AS done
           FROM lessons l LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = $1 AND lp.completed
          WHERE l.active ORDER BY l.position, l.title`,
        [user.id],
      )
    : [];
  return {
    user: { name: user.name, email: user.email, phone: user.phone, status: user.status, role: user.role },
    access,
    pending,
    modules: modules.map((m) => ({ ...m, lessons: lessons.filter((l) => l.module_id === m.id) })),
  };
});

export const getLesson = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const user = await requireMember();
    const lesson = await queryOne<{
      id: string;
      module_id: string;
      title: string;
      content: string;
      video_url: string | null;
      video_id: string | null;
      attachment_url: string | null;
      module_title: string;
    }>(
      `SELECT l.id, l.module_id, l.title, l.content, l.video_url, l.video_id, l.attachment_url, m.title AS module_title
         FROM lessons l JOIN modules m ON m.id = l.module_id WHERE l.id = $1 AND l.active AND m.active`,
      [data.id],
    );
    if (!lesson) return null;
    const order = await query<{ id: string }>(
      `SELECT l.id FROM lessons l JOIN modules m ON m.id = l.module_id
        WHERE l.active AND m.active ORDER BY m.position, m.title, l.position, l.title`,
    );
    const idx = order.findIndex((l) => l.id === lesson.id);
    const done = await queryOne("SELECT 1 FROM lesson_progress WHERE user_id = $1 AND lesson_id = $2 AND completed", [user.id, lesson.id]);
    return {
      id: lesson.id,
      title: lesson.title,
      moduleTitle: lesson.module_title,
      content: lesson.content,
      attachmentUrl: lesson.attachment_url,
      video: await resolveVideo(lesson.video_id, lesson.video_url),
      done: !!done,
      prevId: order[idx - 1]?.id ?? null,
      nextId: order[idx + 1]?.id ?? null,
    };
  });

export const setLessonDone = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid(), done: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const user = await requireMember();
    if (data.done) {
      await query(
        `INSERT INTO lesson_progress (user_id, lesson_id) VALUES ($1, $2)
         ON CONFLICT (user_id, lesson_id) DO UPDATE SET completed = true, completed_at = now()`,
        [user.id, data.id],
      );
    } else {
      await query("DELETE FROM lesson_progress WHERE user_id = $1 AND lesson_id = $2", [user.id, data.id]);
    }
    return { ok: true };
  });

export const getPlatforms = createServerFn({ method: "GET" }).handler(async () => {
  await requireMember();
  return query<{
    id: string;
    name: string;
    description: string;
    logo_url: string | null;
    official_url: string;
    countries: string;
    task_type: string;
    signup_steps: string;
    requirements: string;
    how_to_find: string;
    payment_information: string;
    notes: string;
  }>(
    `SELECT id, name, description, logo_url, official_url, countries, task_type, signup_steps, requirements,
            how_to_find, payment_information, notes FROM platforms WHERE active ORDER BY position, name`,
  );
});

export const getMemberFaq = createServerFn({ method: "GET" }).handler(async () => {
  await requireMember();
  return getSetting<FaqItem[]>("faq", []);
});

export const updateAccount = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ name: z.string().trim().min(3).max(120), phone: z.string().trim().max(20) }).parse(d))
  .handler(async ({ data }) => {
    const user = await requireUser();
    await query("UPDATE users SET name = $2, phone = $3, updated_at = now() WHERE id = $1", [
      user.id,
      data.name,
      data.phone.replace(/\D/g, ""),
    ]);
    return { ok: true };
  });

export const changePassword = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ current: z.string().max(100), next: z.string().min(8).max(100) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const user = await requireUser();
    const problem = passwordProblem(data.next);
    if (problem) return { ok: false, error: problem };
    const row = await queryOne<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [user.id]);
    if (!row || !(await verifyPassword(data.current, row.password_hash))) return { ok: false, error: "A senha atual está incorreta." };
    await query("UPDATE users SET password_hash = $2, must_change_password = false, updated_at = now() WHERE id = $1", [
      user.id,
      await hashPassword(data.next),
    ]);
    return { ok: true };
  });
