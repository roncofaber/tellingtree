export const queryKeys = {
  trees: {
    all:    () => ["trees"] as const,
    list:   () => ["trees", "list"] as const,
    detail: (slug: string | undefined) => ["trees", "detail", slug] as const,
  },
  /** Everything stored in one tree: a change to the tree invalidates `all`. */
  tree: {
    all:           (treeId: string | undefined) => ["tree", treeId] as const,
    members:       (treeId: string | undefined) => ["tree", treeId, "members"] as const,
    invites:       (treeId: string | undefined) => ["tree", treeId, "invites"] as const,
    persons:       (treeId: string | undefined) => ["tree", treeId, "persons"] as const,
    personCount:   (treeId: string | undefined) => ["tree", treeId, "persons", "count"] as const,
    person:        (treeId: string | undefined, personId: string | undefined) => ["tree", treeId, "persons", personId] as const,
    relationships: (treeId: string | undefined, filters = {}) => ["tree", treeId, "relationships", filters] as const,
    stories:       (treeId: string | undefined, filters = {}) => ["tree", treeId, "stories", "list", filters] as const,
    storyCount:    (treeId: string | undefined) => ["tree", treeId, "stories", "count"] as const,
    story:         (treeId: string | undefined, storyId: string | undefined) => ["tree", treeId, "stories", "detail", storyId] as const,
    media:         (treeId: string | undefined) => ["tree", treeId, "media"] as const,
    tags:          (treeId: string | undefined) => ["tree", treeId, "tags"] as const,
    places:        (treeId: string | undefined) => ["tree", treeId, "places"] as const,
    placeDetails:  (treeId: string | undefined) => ["tree", treeId, "places", "details"] as const,
    search:        (treeId: string | undefined, q: string) => ["tree", treeId, "search", q] as const,
    trash:         (treeId: string | undefined) => ["tree", treeId, "trash"] as const,
  },
  places: {
    all:    () => ["places"] as const,
    search: (q: string) => ["places", "search", q] as const,
    detail: (placeId: string | null | undefined) => ["places", "detail", placeId] as const,
  },
  users: {
    lookup: (username: string) => ["users", "lookup", username] as const,
  },
  invites: {
    detail: (token: string | undefined) => ["invites", token] as const,
  },
  notifications: {
    all:   () => ["notifications"] as const,
    list:  (limit: number) => ["notifications", "list", limit] as const,
    count: () => ["notifications", "count"] as const,
  },
  admin: {
    all:     () => ["admin"] as const,
    stats:   () => ["admin", "stats"] as const,
    users:   () => ["admin", "users"] as const,
    trees:   () => ["admin", "trees"] as const,
    invites: () => ["admin", "invites"] as const,
  },
};
