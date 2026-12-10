"use client";

// Điều chỉnh điểm hàng loạt cho barem tự luận: đặt mỗi ý một mức điểm,
// cộng/trừ cùng một lượng, nhân hệ số, hoặc chia đều giữ nguyên tổng.
// Dùng ở trang tạo phiên và trong khung "Sửa barem" của trang phiên.
import { useState } from "react";

type Step = { content: string; points: string };

const parse = (s: string) => parseFloat(String(s).replace(",", ".")) || 0;
const fmt = (v: number) => String(Math.round(v * 100) / 100).replace(".", ",");
// Làm tròn bước 0,25, tối thiểu 0,25 (điểm nhỏ nhất của một ý).
const snap = (v: number) => Math.max(0.25, Math.round(v / 0.25) * 0.25);

export default function BaremBulkAdjust({
  steps,
  onApply,
}: {
  steps: Step[];
  onApply: (steps: Step[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("0,25");
  const [msg, setMsg] = useState("");

  if (steps.length === 0) return null;

  const total = steps.reduce((a, s) => a + parse(s.points), 0);

  function apply(mode: "set" | "add" | "subtract" | "multiply" | "equal") {
    const v = parse(value);
    if (mode !== "equal" && !(v > 0)) {
      setMsg("Nhập số lớn hơn 0 (vd 0,25 hoặc 2).");
      return;
    }
    let next: number[];
    if (mode === "set") next = steps.map(() => snap(v));
    else if (mode === "add") next = steps.map((s) => snap(parse(s.points) + v));
    else if (mode === "subtract") next = steps.map((s) => snap(parse(s.points) - v));
    else if (mode === "multiply") next = steps.map((s) => snap(parse(s.points) * v));
    else {
      // Chia đều giữ nguyên tổng hiện tại, lệch làm tròn dồn từng 0,25 vòng tròn.
      const share = snap(total / steps.length);
      next = steps.map(() => share);
      let drift = Math.round((total - next.reduce((a, b) => a + b, 0)) * 100) / 100;
      let guard = 0;
      while (Math.abs(drift) >= 0.25 && guard++ < 100) {
        const step = drift > 0 ? 0.25 : -0.25;
        let moved = false;
        for (let j = 0; j < next.length && Math.abs(drift) >= 0.25; j++) {
          if (next[j] + step < 0.25) continue;
          next[j] = Math.round((next[j] + step) * 100) / 100;
          drift = Math.round((drift - step) * 100) / 100;
          moved = true;
        }
        if (!moved) break;
      }
    }
    onApply(steps.map((s, i) => ({ ...s, points: fmt(next[i]) })));
    const newTotal = next.reduce((a, b) => a + b, 0);
    setMsg(
      `Đã áp dụng cho ${steps.length} ý — tổng tự luận ${fmt(total)}đ → ${fmt(newTotal)}đ. Kiểm tra rồi lưu.`
    );
  }

  const btn =
    "rounded-lg border border-teal-700 px-3 py-1.5 text-sm font-semibold text-teal-700 hover:bg-teal-50";

  return (
    <div className="mt-2">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={btn}>
        ⚖ Điều chỉnh điểm hàng loạt
      </button>
      {open && (
        <div className="mt-2 rounded-lg border border-teal-700/30 bg-teal-50/50 p-3">
          <p className="text-xs text-slate-600">
            Áp dụng cho cả {steps.length} ý cùng lúc (tổng hiện tại {fmt(total)}đ). Điểm làm tròn
            bước 0,25, mỗi ý tối thiểu 0,25đ.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-label="Số điểm/hệ số điều chỉnh"
              className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-sm"
            />
            <button type="button" onClick={() => apply("set")} className={btn}>
              Đặt mỗi ý = số này
            </button>
            <button type="button" onClick={() => apply("add")} className={btn}>
              Cộng mỗi ý
            </button>
            <button type="button" onClick={() => apply("subtract")} className={btn}>
              Trừ mỗi ý
            </button>
            <button type="button" onClick={() => apply("multiply")} className={btn}>
              Nhân hệ số
            </button>
            <button type="button" onClick={() => apply("equal")} className={btn}>
              Chia đều giữ tổng
            </button>
          </div>
          {msg && <p className="mt-2 text-xs font-medium text-teal-800">{msg}</p>}
        </div>
      )}
    </div>
  );
}
