import { useMutation, type QueryKey, type UseMutationOptions } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";

interface Options<TData, TVariables> extends Omit<UseMutationOptions<TData, Error, TVariables>, "meta"> {
  successMessage?: string;
  /** Queries outside the tree that change too. */
  invalidates?: QueryKey[];
}

/** A change to something in a tree. Everything shown from that tree is refreshed afterwards. */
export function useTreeMutation<TData = unknown, TVariables = void>(
  treeId: string | undefined,
  { successMessage, invalidates = [], ...options }: Options<TData, TVariables>,
) {
  return useMutation({
    ...options,
    meta: { successMessage, invalidates: [queryKeys.tree.all(treeId), ...invalidates] },
  });
}
