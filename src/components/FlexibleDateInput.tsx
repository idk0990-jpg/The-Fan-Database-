import React, { useState } from 'react';
import { DatePrecision, FlexibleDate } from '../types';

interface FlexibleDateInputProps {
  label: string;
  value?: FlexibleDate;
  onChange: (val: FlexibleDate | undefined) => void;
  accentTheme?: 'default' | 'emerald' | 'rose';
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const FlexibleDateInput: React.FC<FlexibleDateInputProps> = ({
  label,
  value,
  onChange,
  accentTheme = 'default',
}) => {
  const [precision, setPrecision] = useState<DatePrecision>(
    value?.precision ?? 'full'
  );
  const [yearStr, setYearStr] = useState<string>(
    value?.year ? String(value.year) : ''
  );
  const [monthStr, setMonthStr] = useState<string>(
    value?.month ? String(value.month) : ''
  );
  const [dayStr, setDayStr] = useState<string>(
    value?.day ? String(value.day) : ''
  );

  const emitChange = (
    nextPrecision: DatePrecision,
    nextYear: string,
    nextMonth: string,
    nextDay: string
  ) => {
    const parsedYear = parseInt(nextYear, 10);
    if (!nextYear.trim() || Number.isNaN(parsedYear)) {
      onChange(undefined);
      return;
    }

    const parsedMonth = parseInt(nextMonth, 10);
    const parsedDay = parseInt(nextDay, 10);

    if (nextPrecision === 'year') {
      onChange({ precision: 'year', year: parsedYear });
      return;
    }

    if (nextPrecision === 'month') {
      onChange({
        precision: 'month',
        year: parsedYear,
        month: !Number.isNaN(parsedMonth) ? parsedMonth : undefined,
      });
      return;
    }

    onChange({
      precision: 'full',
      year: parsedYear,
      month: !Number.isNaN(parsedMonth) ? parsedMonth : undefined,
      day: !Number.isNaN(parsedDay) ? parsedDay : undefined,
    });
  };

  const labelColorClass =
    accentTheme === 'emerald'
      ? 'text-emerald-800'
      : accentTheme === 'rose'
      ? 'text-rose-800'
      : 'text-[#202124]';

  const activePillTextClass =
    accentTheme === 'emerald'
      ? 'text-emerald-800'
      : accentTheme === 'rose'
      ? 'text-rose-800'
      : 'text-[#1967D2]';

  const modeTrackClass =
    accentTheme === 'emerald'
      ? 'bg-emerald-100/80'
      : accentTheme === 'rose'
      ? 'bg-rose-100/80'
      : 'bg-[#F1F3F4]';

  const focusBorderClass =
    accentTheme === 'emerald'
      ? 'focus:border-emerald-500'
      : accentTheme === 'rose'
      ? 'focus:border-rose-500'
      : 'focus:border-[#1A73E8]';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className={`text-sm font-bold ${labelColorClass}`}>{label}</label>
        <div className={`flex items-center gap-1 p-1 rounded-full ${modeTrackClass}`}>
          {(
            [
              { id: 'full', label: 'Full Date' },
              { id: 'month', label: 'Month & Year' },
              { id: 'year', label: 'Year Only' },
            ] as Array<{ id: DatePrecision; label: string }>
          ).map((mode) => {
            const active = precision === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setPrecision(mode.id);
                  emitChange(mode.id, yearStr, monthStr, dayStr);
                }}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? `bg-white ${activePillTextClass} shadow-xs`
                    : 'text-[#5F6368] hover:text-[#202124]'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {precision !== 'year' && (
          <select
            value={monthStr}
            onChange={(e) => {
              const nextMonth = e.target.value;
              setMonthStr(nextMonth);
              emitChange(precision, yearStr, nextMonth, dayStr);
            }}
            aria-label={`${label} month`}
            className={`min-h-[44px] px-3 rounded-xl bg-white border border-[#E8EAED] text-sm text-[#202124] focus:outline-none ${focusBorderClass}`}
          >
            <option value="">Month</option>
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>
        )}

        {precision === 'full' && (
          <input
            type="text"
            inputMode="numeric"
            maxLength={2}
            placeholder="Day"
            value={dayStr}
            onChange={(e) => {
              const sanitized = e.target.value.replace(/\D/g, '').slice(0, 2);
              setDayStr(sanitized);
              emitChange(precision, yearStr, monthStr, sanitized);
            }}
            aria-label={`${label} day`}
            className={`min-h-[44px] px-3 rounded-xl bg-white border border-[#E8EAED] text-sm text-[#202124] tabular-nums focus:outline-none ${focusBorderClass}`}
          />
        )}

        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="Year (e.g. 1965)"
          value={yearStr}
          onChange={(e) => {
            const sanitized = e.target.value.replace(/\D/g, '').slice(0, 4);
            setYearStr(sanitized);
            emitChange(precision, sanitized, monthStr, dayStr);
          }}
          aria-label={`${label} year`}
          className={`min-h-[44px] px-3 rounded-xl bg-white border border-[#E8EAED] text-sm text-[#202124] tabular-nums focus:outline-none ${focusBorderClass} ${
            precision === 'year'
              ? 'col-span-3'
              : precision === 'month'
              ? 'col-span-2'
              : 'col-span-1'
          }`}
        />
      </div>
    </div>
  );
};
