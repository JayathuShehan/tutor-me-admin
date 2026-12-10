"use client";

import {
  DATE_PICKER_CALENDAR_CLASS_NAME,
  DatePickerHeader,
} from "@/components/ui/DatePicker";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Calendar, X } from "lucide-react";
import React, { forwardRef, useLayoutEffect, useRef, useState } from "react";
import ReactDatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

export type DateRange = {
  from: Date | null;
  to: Date | null;
};

export const EMPTY_DATE_RANGE: DateRange = { from: null, to: null };

interface DateRangePickerProps {
  id?: string;
  value: DateRange;
  onChange: (range: DateRange) => void;
  placeholder?: string;
  className?: string;
  maxDate?: Date;
  showPresets?: boolean;
  "aria-label"?: string;
}

const DISPLAY_FORMAT = "dd/MM/yyyy";

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const isSameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

const PRESETS: { label: string; getRange: () => DateRange }[] = [
  {
    label: "Today",
    getRange: () => {
      const today = startOfDay(new Date());
      return { from: today, to: today };
    },
  },
  {
    label: "Last 7 days",
    getRange: () => {
      const today = startOfDay(new Date());
      return { from: addDays(today, -6), to: today };
    },
  },
  {
    label: "Last 30 days",
    getRange: () => {
      const today = startOfDay(new Date());
      return { from: addDays(today, -29), to: today };
    },
  },
  {
    label: "This month",
    getRange: () => {
      const today = startOfDay(new Date());
      return {
        from: new Date(today.getFullYear(), today.getMonth(), 1),
        to: today,
      };
    },
  },
];

export const formatDateRange = ({ from, to }: DateRange) => {
  if (!from) return "";
  if (!to || isSameDay(from, to)) return format(from, DISPLAY_FORMAT);
  return `${format(from, DISPLAY_FORMAT)} - ${format(to, DISPLAY_FORMAT)}`;
};

interface RangeInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  displayValue: string;
  hasValue: boolean;
}

const RangeInput = forwardRef<HTMLInputElement, RangeInputProps>(
  // react-datepicker injects its own `value`; the formatted range is shown instead
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ({ displayValue, hasValue, value, className, ...props }, ref) => {
    // Padding/border/font must match the input so the hidden sizer measures
    // exactly the width the input needs (text + icon, + clear button).
    const sizingClassName = cn(
      "border pl-9 text-base md:text-sm",
      hasValue ? "pr-10 font-medium" : "pr-3",
    );
    const text = displayValue || props.placeholder || "";

    const sizerRef = useRef<HTMLSpanElement>(null);
    const [width, setWidth] = useState<number>();

    // Inputs have a browser default width (~20 chars), so the fitted width is
    // measured from the hidden text and applied explicitly.
    useLayoutEffect(() => {
      let isActive = true;
      const measure = () => {
        if (!isActive || !sizerRef.current) return;
        setWidth(Math.ceil(sizerRef.current.getBoundingClientRect().width));
      };

      measure();
      // Re-measure once the web font has loaded
      document.fonts?.ready.then(measure);

      return () => {
        isActive = false;
      };
    }, [text, hasValue]);

    return (
      <div
        className="relative w-full"
        style={
          width
            ? ({
                "--tm-range-input-width": `${width}px`,
              } as React.CSSProperties)
            : undefined
        }
      >
        <span
          ref={sizerRef}
          aria-hidden
          className={cn(
            "pointer-events-none invisible absolute left-0 top-0 whitespace-pre",
            sizingClassName,
          )}
        >
          {text}
        </span>
        <Calendar
          className={cn(
            "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2",
            hasValue ? "text-brand-500" : "text-gray-400 dark:text-white/40",
          )}
        />
        <Input
          {...props}
          ref={ref}
          value={displayValue}
          readOnly
          className={cn(
            "cursor-pointer sm:w-(--tm-range-input-width,16rem)",
            sizingClassName,
            hasValue && "border-brand-300 dark:border-brand-500/40",
            className,
          )}
        />
      </div>
    );
  },
);

RangeInput.displayName = "RangeInput";

/**
 * Date range picker that matches the shared single DatePicker styling.
 * Pick two days for a period, or pick one day and click outside (or the same
 * day twice) for a single date. The clear button resets the selection.
 */
const DateRangePicker: React.FC<DateRangePickerProps> = ({
  id,
  value,
  onChange,
  placeholder = "Select date or period",
  className = "",
  maxDate,
  showPresets = true,
  "aria-label": ariaLabel,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<[Date | null, Date | null]>([
    value.from,
    value.to,
  ]);
  const [visibleMonth, setVisibleMonth] = useState(
    () => value.from ?? maxDate ?? new Date(),
  );

  const hasValue = !!value.from;
  const latestDate = maxDate ?? new Date();

  const close = () => {
    // A start day with no end day is treated as a single-day filter
    const [start, end] = draft;
    if (start && !end) onChange({ from: start, to: start });
    setIsOpen(false);
  };

  const handleOpen = () => {
    setDraft([value.from, value.to]);
    setVisibleMonth(value.from ?? latestDate);
    setIsOpen(true);
  };

  const handleChange = ([start, end]: [Date | null, Date | null]) => {
    setDraft([start, end]);
    if (start && end) {
      onChange({ from: start, to: end });
      setIsOpen(false);
    }
  };

  const handlePreset = (range: DateRange) => {
    setDraft([range.from, range.to]);
    onChange(range);
    setIsOpen(false);
  };

  const handleClear = () => {
    setDraft([null, null]);
    onChange(EMPTY_DATE_RANGE);
    setIsOpen(false);
  };

  const isSelectingEnd = !!draft[0] && !draft[1];

  return (
    <div className={cn("relative", className)}>
      <ReactDatePicker
        id={id}
        placeholderText={placeholder}
        selectsRange
        startDate={draft[0]}
        endDate={draft[1]}
        selected={draft[0]}
        onChange={handleChange}
        dateFormat={DISPLAY_FORMAT}
        maxDate={latestDate}
        open={isOpen}
        openToDate={visibleMonth}
        shouldCloseOnSelect={false}
        onInputClick={handleOpen}
        onClickOutside={close}
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
        }}
        renderCustomHeader={({
          date,
          changeMonth,
          changeYear,
          decreaseMonth,
          increaseMonth,
          prevMonthButtonDisabled,
          nextMonthButtonDisabled,
        }) => (
          <DatePickerHeader
            date={date}
            changeMonth={changeMonth}
            changeYear={changeYear}
            decreaseMonth={decreaseMonth}
            increaseMonth={increaseMonth}
            prevMonthButtonDisabled={prevMonthButtonDisabled}
            nextMonthButtonDisabled={nextMonthButtonDisabled}
            onVisibleMonthChange={setVisibleMonth}
            maxDate={latestDate}
          />
        )}
        customInput={
          <RangeInput
            aria-label={ariaLabel ?? placeholder}
            displayValue={formatDateRange(value)}
            hasValue={hasValue}
          />
        }
        // Block-level wrappers: the library's inline-block defaults add
        // baseline space under the input, which pushes the clear button off-centre.
        wrapperClassName="!block w-full sm:w-fit [&_.react-datepicker__input-container]:!block"
        // Render the calendar at body level so parents with overflow-hidden
        // (e.g. dashboard cards) can't clip it; it flips up when space is short.
        portalId="tm-date-range-picker-portal"
        showPopperArrow={false}
        popperPlacement="bottom-end"
        popperClassName="tm-datepicker-popper z-30 [&_.react-datepicker__triangle]:!hidden"
        calendarClassName={cn(
          DATE_PICKER_CALENDAR_CLASS_NAME,
          "tm-datepicker-range",
        )}
      >
        <div className="mt-3 w-59 border-t border-gray-100 pt-3 dark:border-gray-700">
          <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
            {isSelectingEnd
              ? "Select an end date, or click outside for a single day."
              : "Select a start and end date, or one day."}
          </p>
          {showPresets && (
            <div className="grid grid-cols-2 gap-1.5">
              {PRESETS.map(({ label, getRange }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => handlePreset(getRange())}
                  className="h-8 rounded-md border border-gray-200 bg-white px-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-white/5"
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </ReactDatePicker>

      {hasValue && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear date filter"
          title="Clear date filter"
          className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

export default DateRangePicker;
