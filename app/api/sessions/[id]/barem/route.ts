// PATCH /api/sessions/[id]/barem — sửa barem tự luận và/hoặc điểm mỗi câu
// trắc nghiệm SAU khi đã duyệt/lưu phiên (vd GV phát hiện barem thiếu ý,
// sai điểm, hoặc đề 20 câu thang 10 cần 0,5đ/câu thay vì 0,25).
// Chỉ thay phần được gửi trong answer_key + criteria; điểm các bài đã
// chấm giữ nguyên cho đến khi GV bấm chấm lại để áp tiêu chí mới.
import { getSupabase } from "@/lib/supabase";
import { requireApiUser, checkSessionAccess, forbiddenResponse } from "@/lib/auth";
import type { AnswerKey, EssayBaremStep } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireApiUser();
    if ("response" in auth) return auth.response;
    const { user } = auth;
    const { id: sessionId } = await params;
    const access = await checkSessionAccess(sessionId, user);
    if (!access.allowed) return forbiddenResponse();

    const body = (await req.json().catch(() => ({}))) as {
      essayBarem?: Array<{ content?: unknown; points?: unknown }>;
      /** Điểm mỗi câu trắc nghiệm theo phần, áp dụng cho mọi câu của phần. */
      mcqPoints?: Partial<Record<"P1" | "P2" | "P3", unknown>>;
    };
    if (!Array.isArray(body.essayBarem) && !body.mcqPoints) {
      return Response.json({ ok: false, error: "Thiếu danh sách ý barem hoặc điểm trắc nghiệm." }, { status: 400 });
    }
    // Chuẩn hoá: bỏ ý trống, điểm làm tròn về bội số 0,25 (thang nhỏ nhất),
    // tối thiểu 0,25đ/ý; đánh id b1, b2... như lúc tạo phiên.
    const essayBarem: EssayBaremStep[] | undefined = Array.isArray(body.essayBarem)
      ? body.essayBarem
          .map((s) => ({
            content: typeof s.content === "string" ? s.content.trim() : "",
            points: typeof s.points === "number" ? s.points : parseFloat(String(s.points ?? "").replace(",", ".")) || 0,
          }))
          .filter((s) => s.content)
          .map((s, i) => ({
            id: `b${i + 1}`,
            content: s.content,
            points: Math.max(0.25, Math.round(s.points * 4) / 4),
          }))
      : undefined;
    // Điểm trắc nghiệm: chỉ nhận số dương hợp lí (0 < điểm ≤ 10).
    const mcqPoints: Partial<Record<"P1" | "P2" | "P3", number>> = {};
    if (body.mcqPoints) {
      for (const part of ["P1", "P2", "P3"] as const) {
        const raw = body.mcqPoints[part];
        if (raw === undefined) continue;
        const v = typeof raw === "number" ? raw : parseFloat(String(raw).replace(",", "."));
        if (!Number.isFinite(v) || v <= 0 || v > 10) {
          return Response.json({ ok: false, error: `Điểm mỗi câu ${part} không hợp lệ.` }, { status: 400 });
        }
        mcqPoints[part] = Math.round(v * 100) / 100;
      }
      if (Object.keys(mcqPoints).length === 0) {
        return Response.json({ ok: false, error: "Chưa có điểm trắc nghiệm nào để lưu." }, { status: 400 });
      }
    }

    const db = getSupabase();
    const { data: session, error: sErr } = await db
      .from("cdtn_sessions")
      .select("answer_key, criteria")
      .eq("id", sessionId)
      .single();
    if (sErr || !session) return Response.json({ ok: false, error: "Không tìm thấy phiên." }, { status: 404 });

    const oldKey = (session.answer_key ?? session.criteria) as AnswerKey | null;
    if (!oldKey) return Response.json({ ok: false, error: "Phiên chưa có tiêu chí chấm." }, { status: 400 });
    const newKey: AnswerKey = {
      ...oldKey,
      ...(essayBarem ? { essayBarem } : {}),
      ...(Object.keys(mcqPoints).length > 0
        ? {
            questions: (oldKey.questions ?? []).map((q) =>
              q.part === "P1" || q.part === "P2" || q.part === "P3"
                ? { ...q, points: mcqPoints[q.part] ?? q.points }
                : q
            ),
          }
        : {}),
    };
    const { error } = await db
      .from("cdtn_sessions")
      .update({ answer_key: newKey, criteria: newKey })
      .eq("id", sessionId);
    if (error) throw new Error(error.message);
    return Response.json({ ok: true, essayBarem: newKey.essayBarem, mcqPoints });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Lỗi không xác định";
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
