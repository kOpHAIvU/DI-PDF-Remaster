export const FILE_TRASHED_EVENT = 'fileTrashed';

/** Room of one signed-in person: every socket they open joins it on connect. */
export const userRoom = (userId: string) => `user:${userId}`;
