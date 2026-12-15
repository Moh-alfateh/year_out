"use client";

import { useActionState } from "react";
import { completePlacementAction } from "./actions";
import { emptyCompleteState, type CompleteState } from "./state";

export function CompleteForm({
  placementId,
  studentName,
}: {
  placementId: string;
  studentName: string;
}) {
  const [state, formAction, pending] = useActionState<CompleteState, FormData>(
    completePlacementAction,
    emptyCompleteState
  );
  const checkId = `acknowledge-${placementId}`;

  return (
    <form action={formAction} className="stack">
      <input type="hidden" name="placementId" value={placementId} />

      <div className="check">
        <input id={checkId} name="acknowledge" type="checkbox" value="yes" />
        <label htmlFor={checkId}>
          I understand that the student cannot log more weeks after this.
        </label>
      </div>

      {state.status === "error" && state.message ? (
        <p role="alert" className="form-error">
          {state.message}
        </p>
      ) : null}

      <div>
        <button
          type="submit"
          className="btn"
          disabled={pending}
          aria-label={`Mark placement as completed for ${studentName}`}
        >
          {pending ? "Completing..." : "Mark placement as completed"}
        </button>
      </div>
    </form>
  );
}