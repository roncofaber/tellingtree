import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { ListNode, ListItemNode } from "@lexical/list";
import { LinkNode, AutoLinkNode } from "@lexical/link";
import { HorizontalRuleNode } from "@lexical/react/LexicalHorizontalRuleNode";
import { MentionNode } from "./nodes/MentionNode";
import { ImageNode } from "./nodes/ImageNode";

export const EDITOR_THEME = {
  paragraph: "editor-paragraph",
  heading: {
    h2: "editor-heading-h2",
    h3: "editor-heading-h3",
  },
  quote: "editor-quote",
  list: {
    ul: "editor-ul",
    ol: "editor-ol",
    listitem: "editor-listitem",
    nested: { listitem: "editor-nested-listitem" },
  },
  link: "editor-link",
  text: {
    bold: "editor-text-bold",
    italic: "editor-text-italic",
    underline: "editor-text-underline",
    strikethrough: "editor-text-strikethrough",
  },
  horizontalRule: "editor-hr",
};

export const EDITOR_NODES = [
  HeadingNode,
  QuoteNode,
  ListNode,
  ListItemNode,
  LinkNode,
  AutoLinkNode,
  HorizontalRuleNode,
  MentionNode,
  ImageNode,
];
