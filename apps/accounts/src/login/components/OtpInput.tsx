import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "@docflow/ui";

/**
 * One box per digit. The value is posted as a single hidden field (`name`). Typing moves to the next box, Backspace to
 * the previous one, arrows move between boxes, and pasting (or the phone's one-time-code autofill) fills all boxes.
 * `onComplete` runs when the last digit is entered.
 */
export function OtpInput(props: {
  name: string;
  length: number;
  labelId: string;
  describedBy?: string;
  invalid?: boolean;
  autoFocus?: boolean;
  digitLabel: (index: number) => string;
  onComplete?: () => void;
}) {
  const { name, length, labelId, describedBy, invalid, autoFocus, digitLabel, onComplete } = props;
  const [digits, setDigits] = useState<string[]>(() => Array(length).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const focus = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const fill = (start: number, text: string) => {
    const chars = text.replace(/\D/g, "").slice(0, length - start).split("");
    if (chars.length === 0) return;
    const next = [...digits];
    chars.forEach((c, k) => (next[start + k] = c));
    setDigits(next);
    const last = start + chars.length;
    focus(last >= length ? length - 1 : last);
    if (next.every(Boolean)) window.setTimeout(() => onComplete?.(), 0);
  };

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...digits];
      if (next[i]) {
        next[i] = "";
        setDigits(next);
      } else if (i > 0) {
        next[i - 1] = "";
        setDigits(next);
        focus(i - 1);
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focus(document.documentElement.dir === "rtl" ? i + 1 : i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focus(document.documentElement.dir === "rtl" ? i - 1 : i + 1);
    }
  };

  const onPaste = (i: number, e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    fill(i, e.clipboardData.getData("text"));
  };

  return (
    <div role="group" aria-labelledby={labelId} aria-describedby={describedBy} className="flex justify-between gap-2 sm:gap-3" dir="ltr">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={el => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={i === 0 ? length : 1}
          autoFocus={autoFocus && i === 0}
          aria-label={digitLabel(i)}
          aria-invalid={invalid ? true : undefined}
          value={d}
          onChange={e => {
            const v = e.target.value;
            if (v.length > 1) fill(i, v); // autofill / paste into one box
            else if (/^\d$/.test(v)) fill(i, v);
            else if (v === "") {
              const next = [...digits];
              next[i] = "";
              setDigits(next);
            }
          }}
          onKeyDown={e => onKeyDown(i, e)}
          onPaste={e => onPaste(i, e)}
          onFocus={e => e.target.select()}
          className={cn(
            "h-14 w-full min-w-0 rounded-xl border bg-background text-center text-2xl font-medium text-foreground caret-primary transition sm:h-16",
            "focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring/40",
            invalid ? "border-destructive" : d ? "border-primary/60" : "border-input"
          )}
        />
      ))}
      <input type="hidden" name={name} value={digits.join("")} />
    </div>
  );
}
