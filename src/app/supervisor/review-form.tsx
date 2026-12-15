"use client";

import { useActionState } from "react";
import { FieldError } from "@/app/student/field-error";
import { decideWeekAction } from "./actions";
import { emptyReviewState, type ReviewState } from "./state";

export function ReviewForm({ logId }: { logId: string }) {
  const [state, formAction, pending] = useActionState<ReviewState, FormData>(
    decideWeekAction,
    emptyReviewState
  );
  const commentId = `comment-${logId}`;
  const errors = state.fieldErrors;

  return (
    <form action={formAction} className="stack" noValidate>
      <input type="hidden" name="logId" value={logId} />

      <div className="field">
        <label htmlFor={commentId}>Comment for the student</label>
        <textarea
          id={commentId}
          name="comment"
          rows={3}
          defaultValue={state.comment}
          aria-invalid={errors.comment ? true : undefined}
          aria-describedby={
            errors.comment ? `${commentId}-hint ${commentId}-error` : `${commentId}-hint`
          }
        />
        <p id={`${commentId}-hint`} className="field-hint">
          Needed only if you return the week. Say what to fix, at least 5 characters.
        </p>
        <FieldError id={`${commentId}-error`} messages={errors.comment} />
      </div>

      {state.status === "error" && state.message ? (
        <p role="alert" className="form-error">
          {state.message}
        </p>
      ) : null}

      <div className="review-actions">
        <button type="submit" name="decision" value="confirm" className="btn" disabled={pending}>
          Confirm week
        </button>
        <button
          type="submit"
          name="decision"
          value="return"
          className="btn btn--ghost"
          disabled={pending}
        >
          Return to student
        </button>
      </div>
    </form>
  );
}