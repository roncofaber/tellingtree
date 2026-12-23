import { Pencil, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

/** Larger on a phone, where it is touched. */
const SIZE = "size-10 sm:size-7";

interface EditIconProps {
  onClick?: () => void;
  href?: string;
  title?: string;
}

export function EditIcon({ onClick, href, title = "Edit" }: EditIconProps) {
  return (
    <Button
      variant="outline" size="icon-sm" className={`${SIZE} text-muted-foreground`} title={title} onClick={onClick}
      {...(href && { nativeButton: false, render: <Link to={href} /> })}
    >
      <Pencil className="size-3.5" />
    </Button>
  );
}

interface DeleteIconProps {
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}

export function DeleteIcon({ onClick, disabled, title = "Delete" }: DeleteIconProps) {
  return (
    <Button variant="destructive" size="icon-sm" className={SIZE} title={title} onClick={onClick} disabled={disabled}>
      <Trash2 className="size-3.5" />
    </Button>
  );
}
