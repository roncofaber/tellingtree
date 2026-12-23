import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import type { DatePrecision } from "@/lib/dates";

const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1).padStart(2, "0"),
  label: new Date(2000, i, 1).toLocaleDateString(undefined, { month: "long" }),
}));

function isValid(date: string): boolean {
  const [y, m, d] = date.split("-").map(Number);
  return y > 0 && d > 0 && d <= new Date(Date.UTC(2000 + (y % 400), m, 0)).getUTCDate();
}

interface Props {
  date: string;
  precision: DatePrecision;
  onChange: (date: string, precision: DatePrecision) => void;
}

/**
 * Date input where the day, or the month and day, can be left out.
 * An incomplete date such as "-05-01" is passed on as is, so the server rejects it instead of it being dropped.
 */
export function FlexDateInput({ date, precision, onChange }: Props) {
  const [y = "", m = "", d = ""] = date.split("-");
  const year = y && String(Number(y));
  const month = precision === "year" ? "" : m;
  const day = precision === "day" && d ? String(Number(d)) : "";

  const update = (nextYear: string, nextMonth: string, nextDay: string) => {
    if (!nextYear && !nextMonth) { onChange("", "day"); return; }
    const known = nextMonth && nextDay;
    onChange(
      [nextYear && nextYear.padStart(4, "0"), nextMonth || "01", known ? nextDay.padStart(2, "0") : "01"].join("-"),
      known ? "day" : nextMonth ? "month" : "year",
    );
  };
  const digits = (value: string, max: number) => value.replace(/\D/g, "").slice(-max);

  return (
    <div className="flex-1 basis-56 min-w-0">
      <div className="flex gap-1.5">
        <Input
          aria-label="Day" inputMode="numeric" placeholder="Day" className="w-14 shrink-0"
          value={day} disabled={!month}
          onChange={e => update(year, month, digits(e.target.value, 2))}
        />
        <Select value={month || "none"} onValueChange={v => { if (v !== null) update(year, v === "none" ? "" : v, day); }}>
          <SelectTrigger aria-label="Month" className="flex-1 min-w-0">
            <span className={month ? "truncate" : "text-muted-foreground"}>{MONTHS.find(o => o.value === month)?.label ?? "Month"}</span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Not known</SelectItem>
            {MONTHS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input
          aria-label="Year" inputMode="numeric" placeholder="Year" className="w-18 shrink-0"
          value={year}
          onChange={e => update(digits(e.target.value, 4), month, day)}
        />
      </div>
      {date && !isValid(date) && <p className="text-xs text-destructive mt-1">{year ? "This date does not exist." : "Enter a year."}</p>}
    </div>
  );
}
