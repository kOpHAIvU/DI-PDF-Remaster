/** Socket event sent to a file's room when its owner moves it to Trash. */
export const FILE_TRASHED_EVENT = 'fileTrashed';

/** Room of one signed-in person: every socket they open joins it on connect. */
export const userRoom = (userId: string) => `user:${userId}`;
