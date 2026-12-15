"use client";

import { useActionState } from "react";
import { resubmitWeekAction } from "./actions";
import { FieldError } from "./field-error";
import { emptyFormState, type FormState } from "./state";

export function ResubmitForm({
  logId,
  hours,
  note,
  maxHours,
}: {
  logId: string;
  hours: number;
  note: string;
  maxHours: number;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    resubmitWeekAction,
    emptyFormState
  );
  const errors = state.fieldErrors;
  const hoursValue = state.status === "error" ? state.values.hours : String(hours);
  const noteValue = state.status === "error" ? state.values.note : note;
  const hoursId = `hours-${logId}`;
  const noteId = `note-${logId}`;

  return (
    <details className="resubmit">
      <summary>Edit and send this week again</summary>
      <form action={formAction} className="stack" noValidate>
        <input type="hidden" name="logId" value={logId} />

        <div className="field">
          <label htmlFor={hoursId}>Hours worked</label>
          <input
            id={hoursId}
            name="hours"
            type="number"
            inputMode="decimal"
            step="0.5"
            min="0.5"
            max={maxHours}
            required
            defaultValue={hoursValue}
            aria-invalid={errors.hours ? true : undefined}
            aria-describedby={errors.hours ? `${hoursId}-error` : undefined}
          />
          <FieldError id={`${hoursId}-error`} messages={errors.hours} />
        </div>

        <div className="field">
          <label htmlFor={noteId}>What did you work on?</label>
          <textarea
            id={noteId}
            name="note"
            rows={4}
            required
            defaultValue={noteValue}
            aria-invalid={errors.note ? true : undefined}
            aria-describedby={errors.note ? `${noteId}-error` : undefined}
          />
          <FieldError id={`${noteId}-error`} messages={errors.note} />
        </div>

        {state.status === "error" && state.message ? (
          <p role="alert" className="form-error">
            {state.message}
          </p>
        ) : null}

        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Sending..." : "Send again"}
        </button>
      </form>
    </details>
  );
}