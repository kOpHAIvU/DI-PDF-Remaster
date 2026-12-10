/** How many people of a shared file the Recent list sends, for the avatar stack. */
export const SHARING_PREVIEW_COUNT = 3;

/** Only these owner/shared-user fields are read for the Recent list; nothing else leaves the database. */
export const PUBLIC_USER_FIELDS = '_id fullName avatar';

/** Only these file fields are read for the Recent list. Share-link tokens are read to know a link exists, never sent. */
export const RECENT_FILE_FIELDS =
  '_id fileName fileSize ownerId isPublic sharedWith sharedLink thumbnailPath folderId trashedAt createdAt updatedAt';
