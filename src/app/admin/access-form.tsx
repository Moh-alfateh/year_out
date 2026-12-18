"use client";

import { useActionState } from "react";
import { FieldError } from "@/app/student/field-error";
import { accessAction } from "./actions";
import { emptyAccessState, type AccessState } from "./state";

export function AccessForm({
  userId,
  userName,
  blocked,
}: {
  userId: string;
  userName: string;
  blocked: boolean;
}) {
  const [state, formAction, pending] = useActionState<AccessState, FormData>(
    accessAction,
    emptyAccessState
  );
  const reasonId = `reason-${userId}`;
  const errors = state.fieldErrors;

  if (blocked) {
    return (
      <form action={formAction} className="stack-tight">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="intent" value="unblock" />
        {state.status === "error" && state.message ? (
          <p role="alert" className="form-error">
            {state.message}
          </p>
        ) : null}
        <div>
          <button
            type="submit"
            className="btn btn--ghost"
            disabled={pending}
            aria-label={`Unblock ${userName}`}
          >
            Unblock
          </button>
        </div>
      </form>
    );
  }

  return (
    <form action={formAction} className="stack-tight">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="intent" value="block" />
      <div className="field">
        <label htmlFor={reasonId} className="visually-hidden">
          Reason for blocking {userName}
        </label>
        <input
          id={reasonId}
          name="reason"
          type="text"
          maxLength={300}
          placeholder="Reason (5 to 300 characters)"
          defaultValue={state.reason}
          aria-invalid={errors.reason ? true : undefined}
          aria-describedby={errors.reason ? `${reasonId}-error` : undefined}
        />
        <FieldError id={`${reasonId}-error`} messages={errors.reason} />
      </div>
      {state.status === "error" && state.message ? (
        <p role="alert" className="form-error">
          {state.message}
        </p>
      ) : null}
      <div>
        <button
          type="submit"
          className="btn btn--ghost"
          disabled={pending}
          aria-label={`Block ${userName}`}
        >
          Block
        </button>
      </div>
    </form>
  );
}