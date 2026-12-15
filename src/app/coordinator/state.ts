export type CompleteState = {
  status: "idle" | "success" | "error";
  message: string | null;
};

export const emptyCompleteState: CompleteState = { status: "idle", message: null };