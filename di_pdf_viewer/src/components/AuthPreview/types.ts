export interface AuthPreviewProps {
  className?: string;
}

export interface PreviewCollaborator {
  initials: string;
  /** Avatar fill + text classes (dsys tokens). */
  className: string;
}

export interface PreviewSection {
  heading: string;
  clauses: string[];
}
