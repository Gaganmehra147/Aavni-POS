import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { Customer } from './types';
import { Header } from './components/common/Header';
import { Sidebar, NavTab } from './components/common/Sidebar';
import { LoginScreen } from './components/auth/LoginScreen';
import { PosScreen } from './components/pos/PosScreen';
import { ProductCatalog } from './components/products/ProductCatalog';
import { StockMovementScreen } from './components/inventory/StockMovementScreen';
import { PurchaseScreen } from './components/purchases/PurchaseScreen';
import { ReturnsScreen } from './components/returns/ReturnsScreen';
import { InvoicesList } from './components/invoices/InvoicesList';
import { ExpensesCashScreen } from './components/expenses/ExpensesCashScreen';
import { OnlineInquiriesScreen } from './components/inquiries/OnlineInquiriesScreen';
import { OnlineOrdersScreen } from './components/orders/OnlineOrdersScreen';
import { CustomerCRMScreen } from './components/crm/CustomerCRMScreen';
import { ReportsScreen } from './components/reports/ReportsScreen';
import { SettingsScreen } from './components/settings/SettingsScreen';
import { ThermalReceiptModal } from './components/print/ThermalReceiptModal';
import { A4InvoiceModal } from './components/print/A4InvoiceModal';
import { MobileScannerView } from './components/pos/MobileScannerView';
import { StorefrontPage } from './components/storefront/StorefrontPage';
import { ShopCatalogPage } from './components/storefront/ShopCatalogPage';
import { ProductDetailPage } from './components/storefront/ProductDetailPage';
import { CustomerAccountPage } from './components/storefront/CustomerAccountPage';
import { TrackOrderPage } from './components/storefront/TrackOrderPage';
import { PoliciesPage } from './components/storefront/PoliciesPage';
import { usePageSeo } from './components/storefront/seoMeta';

export const App: React.FC = () => {
  const [, setRouteTick] = useState(0);

  useEffect(() => {
    const onPopState = () => setRouteTick((t) => t + 1);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const rawPathname = window.location.pathname;
  const pathname = rawPathname.toLowerCase();
  const urlParams = new URLSearchParams(window.location.search);

  // 1. Wireless Barcode Scanner Endpoint
  if (urlParams.get('view') === 'mobile-scanner') {
    return <MobileScannerView />;
  }

  // 2. Strict Route Separation:
  //    - /admin (and /admin/...) => Private Staff Admin, 360° CRM & Linked POS Billing
  //    - /shop, /product/:code, /account, /track-order, /policies, / => Public E-Commerce Website (Zero POS/Admin visibility)
  const isAdminPortal =
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    urlParams.get('view') === 'admin';

  usePageSeo({
    title: 'Admin & POS Portal — AAVNI ETHNICWEAR',
    noIndex: true,
    enabled: isAdminPortal,
  });

  if (!isAdminPortal) {
    const itemParam = urlParams.get('item');
    if (itemParam) {
      return <ProductDetailPage designCode={itemParam} />;
    }
    if (pathname.startsWith('/product/')) {
      const code = rawPathname.slice('/product/'.length).replace(/\/+$/, '');
      if (code) {
        return <ProductDetailPage designCode={code} />;
      }
    }
    if (pathname === '/shop' || pathname.startsWith('/shop/')) {
      return <ShopCatalogPage />;
    }
    if (pathname === '/account' || pathname.startsWith('/account/')) {
      return <CustomerAccountPage />;
    }
    if (pathname === '/track-order') {
      return <TrackOrderPage />;
    }
    if (pathname === '/policies') {
      return <PoliciesPage />;
    }
    return <StorefrontPage />;
  }

  // 3. Private Admin + CRM + POS Portal (/admin)
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    const tabParam = urlParams.get('tab')?.toLowerCase();
    if (pathname === '/admin/crm' || tabParam === 'crm') return 'crm';
    if (pathname === '/admin/orders' || tabParam === 'orders') return 'orders';
    if (pathname === '/admin/inquiries' || tabParam === 'inquiries') return 'inquiries';
    return 'pos';
  });
  const [posPreselectedCustomer, setPosPreselectedCustomer] = useState<Customer | null>(null);

  const [printModal, setPrintModal] = useState<{
    invoiceId: number;
    type: 'thermal' | 'a4';
  } | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F5F0] flex flex-col items-center justify-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#681C32] text-white flex items-center justify-center font-serif font-bold text-3xl shadow-xl animate-pulse">
          A
        </div>
        <div className="text-center">
          <h2 className="font-serif font-bold text-xl text-[#30262A] tracking-wider">AAVNI ETHNICWEAR</h2>
          <p className="text-xs text-[#776C70] mt-1 font-sans">Loading Admin, CRM & POS Suite...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-screen bg-[#F8F5F0] flex flex-col font-sans">
      <Header />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {activeTab === 'pos' && (
            <PosScreen
              onPrintInvoice={(id, format) => setPrintModal({ invoiceId: id, type: format })}
              preselectedCustomer={posPreselectedCustomer}
              onClearPreselectedCustomer={() => setPosPreselectedCustomer(null)}
            />
          )}

          {activeTab === 'crm' && (
            <CustomerCRMScreen
              onOpenPosWithCustomer={(cust) => {
                setPosPreselectedCustomer(cust);
                setActiveTab('pos');
              }}
            />
          )}

          {activeTab === 'orders' && (
            <OnlineOrdersScreen
              onPrintA4Invoice={(id) => setPrintModal({ invoiceId: id, type: 'a4' })}
            />
          )}

          {activeTab === 'inquiries' && <OnlineInquiriesScreen />}

          {activeTab === 'products' && <ProductCatalog />}

          {activeTab === 'inventory' && <StockMovementScreen />}

          {activeTab === 'purchases' && <PurchaseScreen />}

          {activeTab === 'returns' && <ReturnsScreen />}

          {activeTab === 'invoices' && (
            <InvoicesList
              onPrintThermal={(id) => setPrintModal({ invoiceId: id, type: 'thermal' })}
              onPrintA4={(id) => setPrintModal({ invoiceId: id, type: 'a4' })}
            />
          )}

          {activeTab === 'expenses' && <ExpensesCashScreen />}

          {activeTab === 'reports' && <ReportsScreen />}

          {activeTab === 'settings' && <SettingsScreen />}
        </main>
      </div>

      {printModal && printModal.type === 'thermal' && (
        <ThermalReceiptModal
          invoiceId={printModal.invoiceId}
          onClose={() => setPrintModal(null)}
        />
      )}

      {printModal && printModal.type === 'a4' && (
        <A4InvoiceModal
          invoiceId={printModal.invoiceId}
          onClose={() => setPrintModal(null)}
        />
      )}
    </div>
  );
};
