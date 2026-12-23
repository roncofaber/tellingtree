import { queryOptions, skipToken } from "@tanstack/react-query";
import { getAdminStats, listAllTrees, listAllUsers, listRegistrationInvites } from "@/api/admin";
import { getInviteInfo, listInvites } from "@/api/invites";
import { listMedia } from "@/api/media";
import { getUnreadCount, listNotifications } from "@/api/notifications";
import { getPerson, listPersons } from "@/api/persons";
import { getPlace, listTreePlaceDetails, listTreePlaces, searchPlaces } from "@/api/places";
import { listPersonRelationships, listRelationships } from "@/api/relationships";
import { getStory, listStories } from "@/api/stories";
import { listTags } from "@/api/tags";
import { listTrash } from "@/api/trash";
import { getTree, listMembers, listTrees, searchTree } from "@/api/trees";
import { lookupUser } from "@/api/users";
import { queryKeys } from "./queryKeys";

/** The most records the API returns at once. */
const ALL = 50_000;

/** Queries wait for an id that is not known yet, so callers do not need `enabled`. */
type Id = string | undefined;

// ─── Trees ────────────────────────────────────────────────────────────────────

export const treesQuery = () => queryOptions({
  queryKey: queryKeys.trees.list(),
  queryFn: async () => (await listTrees()).items,
});

export const treeQuery = (slug: Id) => queryOptions({
  queryKey: queryKeys.trees.detail(slug),
  queryFn: slug ? () => getTree(slug) : skipToken,
});

export const treeSearchQuery = (tree: { id: string; slug: string }, q: string) => queryOptions({
  queryKey: queryKeys.tree.search(tree.id, q),
  queryFn: q.length >= 2 ? () => searchTree(tree.slug, q) : skipToken,
});

export const membersQuery = (treeId: Id) => queryOptions({
  queryKey: queryKeys.tree.members(treeId),
  queryFn: treeId ? () => listMembers(treeId) : skipToken,
});

export const invitesQuery = (treeId: Id) => queryOptions({
  queryKey: queryKeys.tree.invites(treeId),
  queryFn: treeId ? () => listInvites(treeId) : skipToken,
});

export const trashQuery = (treeId: Id) => queryOptions({
  queryKey: queryKeys.tree.trash(treeId),
  queryFn: treeId ? () => listTrash(treeId) : skipToken,
});

// ─── People and relationships ─────────────────────────────────────────────────

export const personsQuery = (treeId: Id) => queryOptions({
  queryKey: queryKeys.tree.persons(treeId),
  queryFn: treeId ? async () => (await listPersons(treeId, 0, ALL)).items : skipToken,
});

export const personCountQuery = (treeId: Id) => queryOptions({
  queryKey: queryKeys.tree.personCount(treeId),
  queryFn: treeId ? async () => (await listPersons(treeId, 0, 1)).total : skipToken,
});

export const personQuery = (treeId: Id, personId: Id) => queryOptions({
  queryKey: queryKeys.tree.person(treeId, personId),
  queryFn: treeId && personId ? () => getPerson(treeId, personId) : skipToken,
});

export const relationshipsQuery = (treeId: Id) => queryOptions({
  queryKey: queryKeys.tree.relationships(treeId),
  queryFn: treeId ? async () => (await listRelationships(treeId, 0, ALL)).items : skipToken,
});

export const personRelationshipsQuery = (treeId: Id, personId: Id) => queryOptions({
  queryKey: queryKeys.tree.relationships(treeId, { person_id: personId }),
  queryFn: treeId && personId ? () => listPersonRelationships(treeId, personId) : skipToken,
});

// ─── Stories, tags and media ──────────────────────────────────────────────────

export const storiesQuery = (treeId: Id, filters: { person_id?: string; limit?: number } = {}) => queryOptions({
  queryKey: queryKeys.tree.stories(treeId, filters),
  queryFn: treeId ? async () => (await listStories(treeId, { limit: ALL, ...filters })).items : skipToken,
});

export const storyCountQuery = (treeId: Id) => queryOptions({
  queryKey: queryKeys.tree.storyCount(treeId),
  queryFn: treeId ? async () => (await listStories(treeId, { limit: 1 })).total : skipToken,
});

export const storyQuery = (treeId: Id, storyId: Id) => queryOptions({
  queryKey: queryKeys.tree.story(treeId, storyId),
  queryFn: treeId && storyId ? () => getStory(treeId, storyId) : skipToken,
});

export const tagsQuery = (treeId: Id) => queryOptions({
  queryKey: queryKeys.tree.tags(treeId),
  queryFn: treeId ? () => listTags(treeId) : skipToken,
});

export const mediaQuery = (treeId: Id) => queryOptions({
  queryKey: queryKeys.tree.media(treeId),
  queryFn: treeId ? () => listMedia(treeId) : skipToken,
});

// ─── Places ───────────────────────────────────────────────────────────────────

export const treePlacesQuery = (treeId: Id) => queryOptions({
  queryKey: queryKeys.tree.places(treeId),
  queryFn: treeId ? () => listTreePlaces(treeId) : skipToken,
});

export const treePlaceDetailsQuery = (treeId: Id) => queryOptions({
  queryKey: queryKeys.tree.placeDetails(treeId),
  queryFn: treeId ? () => listTreePlaceDetails(treeId) : skipToken,
});

export const placeQuery = (placeId: string | null | undefined) => queryOptions({
  queryKey: queryKeys.places.detail(placeId),
  queryFn: placeId ? () => getPlace(placeId) : skipToken,
});

export const placeSearchQuery = (q: string) => queryOptions({
  queryKey: queryKeys.places.search(q),
  queryFn: q.length >= 2 ? () => searchPlaces(q) : skipToken,
});

// ─── Users, invites and notifications ─────────────────────────────────────────

export const userLookupQuery = (username: string) => queryOptions({
  queryKey: queryKeys.users.lookup(username),
  queryFn: username.length >= 2 ? () => lookupUser(username) : skipToken,
});

export const inviteInfoQuery = (token: Id) => queryOptions({
  queryKey: queryKeys.invites.detail(token),
  queryFn: token ? () => getInviteInfo(token) : skipToken,
});

export const notificationsQuery = (limit: number) => queryOptions({
  queryKey: queryKeys.notifications.list(limit),
  queryFn: () => listNotifications(false, limit),
});

export const unreadCountQuery = () => queryOptions({
  queryKey: queryKeys.notifications.count(),
  queryFn: async () => (await getUnreadCount()).count,
  refetchInterval: 30_000,
});

// ─── Admin ────────────────────────────────────────────────────────────────────

export const adminStatsQuery = () => queryOptions({ queryKey: queryKeys.admin.stats(), queryFn: getAdminStats });
export const adminUsersQuery = () => queryOptions({ queryKey: queryKeys.admin.users(), queryFn: listAllUsers });
export const adminTreesQuery = () => queryOptions({ queryKey: queryKeys.admin.trees(), queryFn: listAllTrees });
export const adminInvitesQuery = () => queryOptions({ queryKey: queryKeys.admin.invites(), queryFn: listRegistrationInvites });
