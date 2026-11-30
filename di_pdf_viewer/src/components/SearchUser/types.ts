import { SharedUser, UserSummary } from '~/services/types';

export interface SearchUserProps {
  fileId?: string;
  sharedUsers: SharedUser[];
  onSelect: (user: UserSummary) => void;
}
