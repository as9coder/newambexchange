import { useState, useEffect } from 'react';
import { stockEngine } from './data/stocks';
import { Layout } from './components/Layout';
import { Auth } from './components/Auth';
import { Dashboard } from './components/Dashboard';
import { StockDetail } from './components/StockDetail';
import { Portfolio } from './components/Portfolio';
import { News } from './components/News';
import { AdminDashboard } from './components/AdminDashboard';
import { useAuth } from './hooks/useAuth';
import { updateProfile } from './hooks/useFirestore';
import type { User } from './types';

function App() {
  const { user, loading, signUp, signIn, signOut } = useAuth();
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [selectedStock, setSelectedStock] = useState<string | null>(null);
  const [localUser, setLocalUser] = useState<User | null>(null);

  useEffect(() => {
    stockEngine.init();
  }, []);

  useEffect(() => {
    setLocalUser(user);
    if (user?.isAdmin && currentPage === 'dashboard') {
      setCurrentPage('admin');
    }
  }, [user]);

  const handleUpdateUser = async (u: User) => {
    setLocalUser(u);
    await updateProfile(u.id, { balance: u.balance, holdings: u.holdings });
  };

  const handleNavigate = (page: string) => {
    setCurrentPage(page);
    setSelectedStock(null);
  };

  const handleSelectStock = (symbol: string) => {
    setSelectedStock(symbol);
  };

  const handleBack = () => {
    setSelectedStock(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-foreground border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!localUser) {
    return <Auth onSignUp={signUp} onSignIn={signIn} />;
  }

  const renderPage = () => {
    if (selectedStock) {
      return (
        <StockDetail
          symbol={selectedStock}
          onBack={handleBack}
          user={localUser}
          onUpdateUser={handleUpdateUser}
        />
      );
    }
    switch (currentPage) {
      case 'admin':
        return <AdminDashboard />;
      case 'dashboard':
        return <Dashboard onSelectStock={handleSelectStock} />;
      case 'portfolio':
        return <Portfolio user={localUser} onSelectStock={handleSelectStock} />;
      case 'news':
        return <News onSelectStock={handleSelectStock} />;
      default:
        return <Dashboard onSelectStock={handleSelectStock} />;
    }
  };

  return (
    <Layout
      onNavigate={handleNavigate}
      currentPage={selectedStock ? 'stock' : currentPage}
      user={localUser}
      onLogout={signOut}
    >
      {renderPage()}
    </Layout>
  );
}

export default App;
