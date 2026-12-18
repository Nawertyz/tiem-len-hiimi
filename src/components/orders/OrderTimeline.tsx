import { Check, Clock } from "lucide-react";
import { clsx } from "clsx";

export type StepState = "done" | "active" | "todo";
export type TimelineStep = { key: string; title: string; timeText?: string; subText?: string; state: StepState };

function Circle({ state }: { state: StepState }) {
  if (state === "done") {
    return (
      <div className="h-11 w-11 rounded-full bg-emerald-700 grid place-items-center text-white">
        <Check className="h-6 w-6" />
      </div>
    );
  }
  if (state === "active") {
    return (
      <div className="h-11 w-11 rounded-full bg-hiimi-600 grid place-items-center text-white">
        <Clock className="h-6 w-6" />
      </div>
    );
  }
  return <div className="h-11 w-11 rounded-full bg-stone-200" />;
}

export function OrderTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <div className="w-full max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-semibold">Theo dõi đơn hàng</h3></div>

      <div className="relative">
        {steps.map((s, idx) => {
          const isLast = idx === steps.length - 1;
          const lineColor = s.state === "done" ? "bg-emerald-700" : "bg-stone-200";
          return (
            <div key={s.key} className="flex gap-4">
              <div className="flex flex-col items-center">
                <Circle state={s.state} />
                {!isLast ? <div className={clsx("w-1 flex-1", lineColor)} /> : null}
              </div>

              <div className="pb-10">
                <div className={clsx("text-lg font-semibold", s.state === "todo" && "text-stone-600")}>{s.title}</div>
                {s.timeText ? (
                  <div className={clsx("text-sm mt-1", s.state === "todo" ? "text-stone-600" : "text-stone-600")}>
                    {s.timeText}
                  </div>
                ) : null}
                {s.subText ? (
                  <div className={clsx("text-sm mt-1", s.state === "todo" ? "text-stone-600" : "text-stone-600")}>
                    {s.subText}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
