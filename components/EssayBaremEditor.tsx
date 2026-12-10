"use client";

// Danh sách ý barem tự luận sửa trực tiếp: nội dung + điểm từng ý,
// thêm/xóa ý, tổng điểm, nút điều chỉnh điểm hàng loạt.
import BaremBulkAdjust from "@/components/BaremBulkAdjust";

type Step = { content: string; points: string };

export default function EssayBaremEditor({
  steps,
  onChange,
}: {
  steps: Step[];
  onChange: (steps: Step[]) => void;
}) {
  const total = steps.reduce((a, s) => a + (parseFloat(s.points.replace(",", ".")) || 0), 0);

  return (
    <div>
      <div className="mt-2 space-y-2">
        {steps.map((s, i) => (
          <div key={i} className="flex items-start gap-2">
            <textarea
              value={s.content}
              onChange={(e) =>
                onChange(steps.map((x, j) => (j === i ? { ...x, content: e.target.value } : x)))
              }
              rows={2}
              placeholder="Nội dung ý (vd: Viết đúng phương trình)"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              inputMode="decimal"
              value={s.points}
              onChange={(e) =>
                onChange(steps.map((x, j) => (j === i ? { ...x, points: e.target.value } : x)))
              }
              title="Điểm của ý này"
              className="w-16 rounded-lg border border-slate-300 px-2 py-2 text-center text-sm"
            />
            <button
              type="button"
              onClick={() => onChange(steps.filter((_, j) => j !== i))}
              title="Xóa ý này"
              className="rounded-lg border border-slate-300 px-2 py-2 text-sm text-slate-500 hover:bg-red-50 hover:text-red-600"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onChange([...steps, { content: "", points: "0,25" }])}
          className="rounded-lg border border-teal-700 px-3 py-1.5 text-sm font-semibold text-teal-700 hover:bg-teal-50"
        >
          + Thêm ý
        </button>
        <span className="text-xs text-slate-500">
          Tổng điểm tự luận: <b>{Number(total.toFixed(2))}đ</b> ({steps.length} ý)
        </span>
      </div>
      <BaremBulkAdjust steps={steps} onApply={onChange} />
    </div>
  );
}
