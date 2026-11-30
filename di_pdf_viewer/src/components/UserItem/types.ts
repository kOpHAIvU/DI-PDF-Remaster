import { SharedUser } from '~/services/types';

export interface UserItemProps {
  sharedUser: SharedUser;
  onAccessChange: (userId: string, access: string) => void;
}
