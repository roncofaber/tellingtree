import { createCommand, type LexicalCommand } from "lexical";

export interface InsertImagePayload {
  mediaId: string;
  treeId: string;
  altText?: string;
  caption?: string;
}

export const INSERT_IMAGE_COMMAND: LexicalCommand<InsertImagePayload> =
  createCommand("INSERT_IMAGE_COMMAND");
