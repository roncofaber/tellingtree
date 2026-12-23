import { useCallback } from "react";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { LinkPlugin } from "@lexical/react/LexicalLinkPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { HorizontalRulePlugin } from "@lexical/react/LexicalHorizontalRulePlugin";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import {
  BOLD_ITALIC_STAR,
  BOLD_ITALIC_UNDERSCORE,
  BOLD_STAR,
  BOLD_UNDERSCORE,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  STRIKETHROUGH,
  HEADING,
  QUOTE,
  ORDERED_LIST,
  UNORDERED_LIST,
  LINK,
} from "@lexical/markdown";
import {
  $getRoot,
  $createParagraphNode,
  $createTextNode,
  type EditorState,
} from "lexical";
import { EDITOR_NODES, EDITOR_THEME } from "./config";
import { isLexicalJson } from "./storyContent";
import { MentionPlugin } from "./plugins/MentionPlugin";
import { ImagePlugin } from "./plugins/ImagePlugin";
import { ToolbarPlugin } from "./plugins/ToolbarPlugin";
import type { PersonSummary } from "@/types/person";
import type { Relationship } from "@/types/relationship";

const STORY_TRANSFORMERS = [
  HEADING,
  QUOTE,
  ORDERED_LIST,
  UNORDERED_LIST,
  BOLD_ITALIC_STAR,
  BOLD_ITALIC_UNDERSCORE,
  BOLD_STAR,
  BOLD_UNDERSCORE,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  STRIKETHROUGH,
  LINK,
];

function buildInitialState(content: string | null) {
  if (!content) return undefined;
  if (isLexicalJson(content)) return content;
  return undefined;
}

function buildLegacyEditorState(content: string) {
  return () => {
    const root = $getRoot();
    for (const line of content.split("\n")) {
      const p = $createParagraphNode();
      if (line) p.append($createTextNode(line));
      root.append(p);
    }
  };
}

interface StoryEditorProps {
  initialContent: string | null;
  onChange: (json: string) => void;
  persons: PersonSummary[];
  treeId?: string;
  relationships?: Relationship[];
  myPersonId?: string | null;
  placeholder?: string;
}

export function StoryEditor({
  initialContent,
  onChange,
  treeId,
  relationships,
  myPersonId,
  persons,
  placeholder = "Tell your story… Use @ to mention family members.",
}: StoryEditorProps) {
  const jsonState = buildInitialState(initialContent);
  const hasLegacyText =
    initialContent && !isLexicalJson(initialContent);

  const initialConfig = {
    namespace: "StoryEditor",
    theme: EDITOR_THEME,
    nodes: EDITOR_NODES,
    onError: (error: Error) => console.error("[StoryEditor]", error),
    editorState: jsonState
      ? jsonState
      : hasLegacyText
        ? buildLegacyEditorState(initialContent!)
        : undefined,
  };

  const handleChange = useCallback(
    (editorState: EditorState) => {
      onChange(JSON.stringify(editorState.toJSON()));
    },
    [onChange]
  );

  return (
    <LexicalComposer initialConfig={initialConfig}>
      <div className="rounded-lg border border-input bg-background overflow-hidden">
        <ToolbarPlugin treeId={treeId} />
        <div className="relative min-h-[300px] max-h-[60vh] overflow-y-auto px-4 py-3 resize-y">
          <RichTextPlugin
            contentEditable={
              <ContentEditable ariaLabel="Story text" className="outline-none min-h-[280px] text-sm leading-relaxed" />
            }
            placeholder={
              <div className="pointer-events-none absolute top-3 left-4 text-sm text-muted-foreground">
                {placeholder}
              </div>
            }
            ErrorBoundary={LexicalErrorBoundary}
          />
        </div>
      </div>
      <HistoryPlugin />
      <ListPlugin />
      <LinkPlugin />
      <HorizontalRulePlugin />
      <MarkdownShortcutPlugin transformers={STORY_TRANSFORMERS} />
      <OnChangePlugin onChange={handleChange} ignoreSelectionChange />
      <MentionPlugin persons={persons} myPersonId={myPersonId} relationships={relationships} />
      {treeId && <ImagePlugin treeId={treeId} />}
    </LexicalComposer>
  );
}
