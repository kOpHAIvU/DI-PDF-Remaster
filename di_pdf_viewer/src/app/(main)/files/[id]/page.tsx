import { STATIC_ROUTE_ID } from '~/constants/routes';
import { FolderRoute } from '~/views/Files/FolderRoute';

/** The static export builds one folder page; CloudFront serves it for every folder id (see `STATIC_ROUTE_ID`). */
export function generateStaticParams() {
  return [{ id: STATIC_ROUTE_ID }];
}

export default function FolderPage() {
  return <FolderRoute />;
}
