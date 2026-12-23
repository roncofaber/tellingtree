import { MutationCache, QueryClient, type QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiRequestError } from "@/api/client";
import { getErrorMessage } from "./errors";

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: {
      successMessage?: string;
      /** Queries the change makes out of date. Refreshed on failure too: it may have been partly saved. */
      invalidates?: QueryKey[];
      /** For errors the user must not see. */
      hideError?: boolean;
    };
  }
}

const isClientError = (error: Error) =>
  error instanceof ApiRequestError && error.status >= 400 && error.status < 500;

export const queryClient: QueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: (failures, error) => failures < 1 && !isClientError(error),
    },
  },
  mutationCache: new MutationCache({
    onSuccess: (_data, _variables, _result, mutation) => {
      if (mutation.meta?.successMessage) toast.success(mutation.meta.successMessage);
    },
    onError: (error, _variables, _result, mutation) => {
      if (!mutation.meta?.hideError) toast.error(getErrorMessage(error));
    },
    onSettled: (_data, _error, _variables, _result, mutation) => {
      for (const queryKey of mutation.meta?.invalidates ?? []) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  }),
});
