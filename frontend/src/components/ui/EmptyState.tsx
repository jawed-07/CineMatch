import React from "react";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className = "" }: EmptyStateProps) {
  return (
    <div className={`mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center ${className}`}>
      <div className="relative mb-6 flex h-20 w-20 items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-brand/15 blur-xl" />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-2 ring-1 ring-border-strong text-accent">
          <Icon className="h-7 w-7" />
        </div>
      </div>
      <h2 className="font-display text-2xl font-semibold text-text">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-text-muted">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
