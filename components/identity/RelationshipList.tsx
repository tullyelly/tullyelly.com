import { Children, type ReactNode } from "react";

export default function RelationshipList({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  const items = Children.toArray(children);
  const limit = 8;
  if (!items.length) return null;
  const style = "mt-3 grid gap-3 [overflow-wrap:anywhere] sm:grid-cols-2";
  return (
    <>
      <ul className={style}>{items.slice(0, limit)}</ul>
      {items.length > limit && (
        <details className="mt-3 group">
          <summary className="cursor-pointer py-2 font-medium">
            <span className="group-open:hidden">
              Show {items.length - limit} more
            </span>
            <span className="hidden group-open:inline">Show fewer</span>{" "}
            <span className="sr-only">{title}</span>
          </summary>
          <ul className={style}>{items.slice(limit)}</ul>
        </details>
      )}
    </>
  );
}
