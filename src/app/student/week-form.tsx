"use client";

import { useActionState } from "react";
import { submitWeekAction } from "./actions";
import { FieldError } from "./field-error";
import { emptyFormState, type FormState } from "./state";

export type WeekOption = { value: string; label: string };

export function WeekForm({
  options,
  maxHours,
}: {
  options: WeekOption[];
  maxHours: number;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    submitWeekAction,
    emptyFormState
  );
  const errors = state.fieldErrors;

  if (options.length === 0) {
    return <p className="muted">Every recent week is already logged.</p>;
  }

  return (
    <form action={formAction} className="stack" noValidate>
      <div className="field">
        <label htmlFor="weekStart">Week</label>
        <select
          id="weekStart"
          name="weekStart"
          required
          defaultValue={state.values.weekStart}
          aria-invalid={errors.weekStart ? true : undefined}
          aria-describedby={errors.weekStart ? "weekStart-error" : undefined}
        >
          <option value="" disabled>
            Choose a week
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <FieldError id="weekStart-error" messages={errors.weekStart} />
      </div>

      <div className="field">
        <label htmlFor="hours">Hours worked</label>
        <input
          id="hours"
          name="hours"
          type="number"
          inputMode="decimal"
          step="0.5"
          min="0.5"
          max={maxHours}
          required
          defaultValue={state.values.hours}
          aria-invalid={errors.hours ? true : undefined}
          aria-describedby={errors.hours ? "hours-hint hours-error" : "hours-hint"}
        />
        <p id="hours-hint" className="field-hint">
          Up to {maxHours} hours, in steps of half an hour.
        </p>
        <FieldError id="hours-error" messages={errors.hours} />
      </div>

      <div className="field">
        <label htmlFor="note">What did you work on?</label>
        <textarea
          id="note"
          name="note"
          rows={4}
          required
          defaultValue={state.values.note}
          aria-invalid={errors.note ? true : undefined}
          aria-describedby={errors.note ? "note-hint note-error" : "note-hint"}
        />
        <p id="note-hint" className="field-hint">
          Write 10 to 1000 characters.
        </p>
        <FieldError id="note-error" messages={errors.note} />
      </div>

      {state.status === "error" && state.message ? (
        <p role="alert" className="form-error">
          {state.message}
        </p>
      ) : null}
      <div role="status">
        {state.status === "success" && state.message ? (
          <p className="form-success">{state.message}</p>
        ) : null}
      </div>

      <button type="submit" className="btn" disabled={pending}>
        {pending ? "Sending..." : "Send week for review"}
      </button>
    </form>
  );
}