import React from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import AppRoutes from './routes/AppRoutes';
import Maintenance from './pages/Maintenance';

function App() {
  // // Toggle this to true to enable maintenance mode
  // const isMaintenanceMode = true;

  // if (isMaintenanceMode) {
  //   return <Maintenance />;
  // }

  return (
    <Router>
      <div className="app-container">
        <AppRoutes />
        <ToastContainer 
          position="top-right"
          autoClose={3000}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          rtl={false}
          pauseOnFocusLoss
          draggable
          pauseOnHover
          theme="light"
        />
      </div>
    </Router>
  );
}

export default App;
