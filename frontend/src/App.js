import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Dashboard    from './pages/Dashboard';
import WeeklyStats  from './pages/Weeklystats';
import MonthlyStats from './pages/Monthlystats';
import Login        from './pages/Login';
import DesignSystemDemo from './ds/Demo/Demo';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ background: '#0F0F0F', minHeight: '100vh' }} />;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/design-system" element={<DesignSystemDemo />} />
          <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/week" element={<ProtectedRoute><WeeklyStats /></ProtectedRoute>} />
          <Route path="/monthly" element={<ProtectedRoute><MonthlyStats /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}