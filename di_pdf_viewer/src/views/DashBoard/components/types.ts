import { RecentDocument } from '~/services/types';

export interface DocumentTableProps {
  rows: RecentDocument[];
  isLoading: boolean;
  isDesc: boolean;
  onToggleSort: () => void;
  onOpen: (fileId: string) => void;
}
