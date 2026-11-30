export enum ACCESS {
  OWNER = 'Owner',
  EDIT = 'Edit',
  VIEW = 'View',
  GUEST = 'Guest',
  REMOVE = 'Remove',
}

export interface Profile {
  _id: string;
  gmail: string;
  fullName: string;
  avatar: string;
  accountType: string;
  isActive: boolean;
}

export interface UserSummary {
  _id: string;
  fullName: string;
  gmail: string;
  avatar: string;
}

export interface SharedLink {
  access: string;
  token: string;
  _id: string;
}

export interface SharedUser {
  userId: string;
  access: string;
}

export interface PdfData {
  _id: string;
  url: string;
  ownerId: string;
  access: string;
  fileName: string;
  sharedLink: SharedLink[];
  sharedWith: SharedUser[];
  isPublic: boolean;
  updatedAt: string;
}

export interface PdfDetail {
  pdf: PdfData;
  xfdf: string;
}

export interface RecentDocument {
  fileId: string;
  filename: string;
  ownerId: string;
  ownerName: string;
  avatar: string;
  date: string;
  time: string;
}

export interface RecentDocumentPage {
  rows: RecentDocument[];
  totalRecords: number;
  totalPages: number;
}
