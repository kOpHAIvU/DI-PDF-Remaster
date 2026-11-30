import { faArrowDown, faArrowUp } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import { Card } from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/components/ui/table';
import { useAuth } from '~/contexts/AuthContext';
import { useTranslation } from '~/hooks/useTranslation';
import { RecentDocument } from '~/services/types';
import { getAvatarUrl } from '~/utils/user';

const SKELETON_ROWS = 5;

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <TableRow key={index}>
          <TableCell>
            <Skeleton className="h-4 w-3/4" />
          </TableCell>
          <TableCell>
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-10 w-10 rounded-full" />
              <Skeleton className="h-4 w-24" />
            </div>
          </TableCell>
          <TableCell>
            <Skeleton className="mb-1 h-4 w-20" />
            <Skeleton className="h-3 w-16" />
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

interface DocumentTableProps {
  rows: RecentDocument[];
  isLoading: boolean;
  isDesc: boolean;
  onToggleSort: () => void;
  onOpen: (fileId: string) => void;
}

export function DocumentTable({ rows, isLoading, isDesc, onToggleSort, onOpen }: DocumentTableProps) {
  const { t } = useTranslation();
  const { profile } = useAuth();

  return (
    <Card className="overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-1/2">{t('dashboard.fileName')}</TableHead>
            <TableHead className="w-[35%]">{t('dashboard.documentOwner')}</TableHead>
            <TableHead className="w-[15%]">
              <button type="button" className="cursor-pointer" onClick={onToggleSort}>
                {t('dashboard.lastUpdated')}
                <FontAwesomeIcon className="ml-1" icon={isDesc ? faArrowUp : faArrowDown} />
              </button>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.fileId} className="h-[72px] cursor-pointer" onClick={() => onOpen(row.fileId)}>
              <TableCell>{row.filename}</TableCell>
              <TableCell>
                <div className="flex items-center">
                  <img
                    src={getAvatarUrl(row.avatar)}
                    alt="avatar"
                    className="mr-2.5 h-10 w-10 shrink-0 rounded-full object-cover"
                  />
                  <span className="text-[1.5rem]">
                    {row.ownerName} {row.ownerId === profile?._id && t('common.you')}
                  </span>
                </div>
              </TableCell>
              <TableCell>
                <p className="text-[1.5rem] leading-tight">{row.date}</p>
                <p className="text-[1.2rem] text-[#757575]">{row.time}</p>
              </TableCell>
            </TableRow>
          ))}
          {isLoading && rows.length === 0 && <SkeletonRows />}
        </TableBody>
      </Table>
    </Card>
  );
}
