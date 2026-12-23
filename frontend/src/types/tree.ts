export interface Tree {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  is_public: boolean;
  role: "owner" | "admin" | "editor" | "viewer";
  created_at: string;
  updated_at: string;
}

export interface TreeMember {
  id: string;
  tree_id: string;
  user_id: string;
  role: string;
  created_at: string;
  username: string | null;
  has_avatar: boolean;
}
