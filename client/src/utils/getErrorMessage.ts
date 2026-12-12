/** Safely read a user-facing message from an Axios (or generic) error. */
export const getErrorMessage = (
  err: unknown,
  fallback = "Something went wrong"
): string => {
  const anyErr = err as {
    response?: { data?: { message?: string } };
    message?: string;
  };
  return anyErr?.response?.data?.message || anyErr?.message || fallback;
};
