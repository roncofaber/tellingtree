import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getTree } from "@/api/trees";
import { queryKeys } from "@/lib/queryKeys";

/** What the user may do in the tree of the current route. */
export function useTreeRole() {
  const { treeSlug } = useParams<{ treeSlug: string }>();
  const { data: tree } = useQuery({
    queryKey: queryKeys.trees.detail(treeSlug!),
    queryFn:  () => getTree(treeSlug!),
    enabled:  !!treeSlug,
  });
  const role = tree?.role;
  const canManage = role === "owner" || role === "admin";
  return { canManage, canEdit: canManage || role === "editor" };
}
