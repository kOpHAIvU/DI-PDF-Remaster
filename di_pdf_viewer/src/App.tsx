import { Toaster } from '@vulh/dsys';
import { pdfjs } from 'react-pdf';
import { Route, BrowserRouter as Router, Routes } from 'react-router-dom';

import { ROUTES } from '~/constants/routes';
import { AuthProvider } from '~/contexts/AuthContext';
import { useAppRoutes } from '~/hooks/useAppRoutes';
import DashBoardLayout from '~/layout/DashBoardLayout';
import NotFoundLayout from '~/layout/NotFoundLayout';

pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

function App() {
  const { publicRoutes, privateRoutes } = useAppRoutes(DashBoardLayout);

  return (
    <AuthProvider>
      <Router>
        <div className="App h-full">
          <Routes>
            {publicRoutes}
            {privateRoutes}
            <Route path={ROUTES.NOT_FOUND} element={<NotFoundLayout />} />
          </Routes>
          <Toaster position="bottom-right" theme="light" />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
