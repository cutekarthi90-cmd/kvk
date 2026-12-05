import React, { useState, useEffect, useMemo } from 'react';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import SaleScreen from './components/SaleScreen';
import ReceiptScreen from './components/ReceiptScreen';
import PurchaseScreen from './components/PurchaseScreen';
import LedgerScreen from './components/LedgerScreen';
import ItemsScreen from './components/ItemsScreen';
import SettingsScreen from './components/SettingsScreen';
import VehiclesTab from './components/VehiclesTab';
import CustomerModal from './components/CustomerModal';
import { Storage } from './services/storage';
import { SyncService } from './services/syncService';
import { subscribeToFirebase } from './services/firebaseService';
import { getLoanDueDetails } from './components/InterestTab';
import { formatCurrency } from './services/pdfService';

export default function App() {
  const [activeTab, setActiveTab] = useState('sales');
  const [shop, setShop] = useState(() => Storage.getShopSettings());
  const [items, setItems] = useState(() => Storage.getItems());
  const [customers, setCustomers] = useState(() => Storage.getCustomers());
  const [sales, setSales] = useState(() => Storage.getSales());
  const [receipts, setReceipts] = useState(() => Storage.getReceipts());
  const [purchases, setPurchases] = useState(() => Storage.getPurchases());
  const [suppliers, setSuppliers] = useState(() => Storage.getSuppliers());
  const [supplierPayments, setSupplierPayments] = useState(() => Storage.getSupplierPayments());
  const [salesReturns, setSalesReturns] = useState(() => Storage.getSalesReturns());
  const [expenses, setExpenses] = useState(() => Storage.getExpenses());
  const [interestLoans, setInterestLoans] = useState(() => Storage.getInterestLoans());
  const [interestPayments, setInterestPayments] = useState(() => Storage.getInterestPayments());
  const [vehicles, setVehicles] = useState(() => Storage.getVehicles());
  const [godowns, setGodowns] = useState(() => Storage.getGodowns());

  const [syncStatus, setSyncStatus] = useState('connecting');
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [preselectedCustomerId, setPreselectedCustomerId] = useState('');
  const [ledgerSubTab, setLedgerSubTab] = useState('customers');

  const [dismissedAlerts, setDismissedAlerts] = useState([]);

  // Calculate upcoming due interest loans (10 days before or overdue) that have remindMe enabled
  const dueInterestLoans = useMemo(() => {
    return (interestLoans || [])
      .map((l) => {
        const pmts = (interestPayments || []).filter((p) => p.loanId === l.id);
        const dueInfo = getLoanDueDetails(l, pmts);
        return { loan: l, ...dueInfo };
      })
      .filter((item) => Boolean(item.remindMe) && !item.isClosed && (item.isAlertActive || item.isDueSoon || item.isOverdue) && !dismissedAlerts.includes(item.loanId))
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [interestLoans, interestPayments, dismissedAlerts]);

  // Vehicle Document Expiry Alerts (Insurance, FC, DL expiring within 30 days or overdue)
  const dueVehicleAlerts = useMemo(() => {
    const alerts = [];
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    (vehicles || []).forEach((veh) => {
      const checkDoc = (docType, docTitle, dateStr) => {
        if (!dateStr) return;
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return;
        const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        const alertId = `veh-${veh.id}-${docType}`;
        if (diffDays <= 30 && !dismissedAlerts.includes(alertId)) {
          alerts.push({
            id: alertId,
            vehicleId: veh.id,
            vehicleNumber: veh.vehicleNo || veh.vehicleNumber || 'Vehicle',
            vehicleName: veh.vehicleName || 'வாகனம்',
            docTitle,
            diffDays,
            isOverdue: diffDays < 0,
            dateStr,
          });
        }
      };

      checkDoc('INSURANCE', 'Insurance', veh.insuranceExpiryDate || veh.insuranceExpiry);
      checkDoc('FC', 'FC', veh.fcExpiryDate || veh.fcExpiry);
      checkDoc('DL', 'Driver DL', veh.licenseExpiryDate || veh.driverDlExpiry);
    });

    return alerts.sort((a, b) => a.diffDays - b.diffDays);
  }, [vehicles, dismissedAlerts]);

  // 1. Initialize Real-Time Multi-Device Sync on mount
  useEffect(() => {
    // Check if a newer version of the web app is deployed on server
    const checkAppVersion = async () => {
      try {
        const res = await fetch('/api/version?t=' + Date.now(), { cache: 'no-store' });
        if (res.ok) {
          const { version } = await res.json();
          const currentVersion = localStorage.getItem('kvk_bundle_version');
          if (currentVersion && version && currentVersion !== version) {
            console.log('New app version detected, reloading...');
            localStorage.setItem('kvk_bundle_version', version);
            if ('caches' in window) {
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            }
            window.location.reload();
          } else if (version) {
            localStorage.setItem('kvk_bundle_version', version);
          }
        }
      } catch {}
    };

    checkAppVersion();
    const handleFocus = () => checkAppVersion();
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkAppVersion();
    });

    // Daily 8:00 PM IST Auto Backup Check
    const checkDailyAutoBackup = () => {
      try {
        const now = new Date();
        const istDateStr = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        const istTimeStr = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata' });
        const [hours] = istTimeStr.split(':').map(Number);

        if (hours >= 20) {
          const lastClientBackup = localStorage.getItem('kvk_last_8pm_backup_date');
          if (lastClientBackup !== istDateStr) {
            console.log(`[CLIENT-BACKUP] Triggering daily 8 PM auto backup for ${istDateStr}...`);
            Storage.saveDailyAutoBackup('daily_8pm');
            localStorage.setItem('kvk_last_8pm_backup_date', istDateStr);
            fetch('/api/backups/create', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ tag: 'daily_8pm' }),
            }).catch(() => {});
          }
        }
      } catch (e) {
        console.error('Error in daily auto backup timer:', e);
      }
    };
    checkDailyAutoBackup();
    const autoBackupInterval = setInterval(checkDailyAutoBackup, 60 * 1000);

    SyncService.init({
      onStatusChange: (status) => {
        setSyncStatus(status);
      },
      onDataUpdate: (serverData, buildVersion) => {
        if (!serverData) return;

        // Auto-reload if a new build version was deployed on Render
        if (buildVersion) {
          const currentVersion = localStorage.getItem('kvk_bundle_version');
          if (currentVersion && currentVersion !== buildVersion) {
            localStorage.setItem('kvk_bundle_version', buildVersion);
            if ('caches' in window) {
              caches.keys().then((names) => {
                Promise.all(names.map((n) => caches.delete(n))).finally(() => {
                  window.location.reload();
                });
              });
            } else {
              window.location.reload();
            }
            return;
          }
          localStorage.setItem('kvk_bundle_version', buildVersion);
        }

        // Merge safely so phone's active data is never wiped by an ephemeral waking server
        const merged = Storage.mergeSafeServerData(serverData);
        if (!merged) return;

        if (merged.shop) {
          setShop(merged.shop);
          Storage.saveShopSettings(merged.shop);
        }
        if (Array.isArray(merged.items)) {
          setItems(merged.items);
          Storage.saveItems(merged.items);
        }
        if (Array.isArray(merged.customers)) {
          setCustomers(merged.customers);
          Storage.saveCustomers(merged.customers);
        }
        if (Array.isArray(merged.sales)) {
          setSales(merged.sales);
          Storage.saveSales(merged.sales);
        }
        if (Array.isArray(merged.receipts)) {
          setReceipts(merged.receipts);
          Storage.saveReceipts(merged.receipts);
        }
        if (Array.isArray(merged.purchases)) {
          setPurchases(merged.purchases);
          Storage.savePurchases(merged.purchases);
        }
        if (Array.isArray(merged.suppliers)) {
          setSuppliers(merged.suppliers);
          Storage.saveSuppliers(merged.suppliers);
        }
        if (Array.isArray(merged.supplierPayments)) {
          setSupplierPayments(merged.supplierPayments);
          Storage.saveSupplierPayments(merged.supplierPayments);
        }
        if (Array.isArray(merged.salesReturns)) {
          setSalesReturns(merged.salesReturns);
          Storage.saveSalesReturns(merged.salesReturns);
        }
        if (Array.isArray(merged.expenses)) {
          setExpenses(merged.expenses);
          Storage.saveExpenses(merged.expenses);
        }
        if (Array.isArray(merged.interestLoans)) {
          setInterestLoans(merged.interestLoans);
          Storage.saveInterestLoans(merged.interestLoans);
        }
        if (Array.isArray(merged.interestPayments)) {
          setInterestPayments(merged.interestPayments);
          Storage.saveInterestPayments(merged.interestPayments);
        }
        if (Array.isArray(merged.godowns)) {
          setGodowns(merged.godowns);
          Storage.saveGodowns(merged.godowns);
        }
        if (Array.isArray(merged.vehicles)) {
          setVehicles(merged.vehicles);
          Storage.saveVehicles(merged.vehicles);
        }
      },
    });

    // 2. Also listen to Firebase Cloud Sync if configured
    const unsubFirebase = subscribeToFirebase({
      onShopChange: (newShop) => {
        setShop(newShop);
        Storage.saveShopSettings(newShop);
      },
      onItemsChange: (newItems) => {
        setItems(newItems);
        Storage.saveItems(newItems);
      },
      onCustomersChange: (newCustomers) => {
        setCustomers(newCustomers);
        Storage.saveCustomers(newCustomers);
      },
      onSalesChange: (newSales) => {
        setSales(newSales);
        Storage.saveSales(newSales);
      },
      onReceiptsChange: (newReceipts) => {
        setReceipts(newReceipts);
        Storage.saveReceipts(newReceipts);
      },
    });

    return () => {
      window.removeEventListener('focus', handleFocus);
      if (unsubFirebase) unsubFirebase();
    };
  }, []);

  // Reload all data if restored from backup
  const handleReloadAll = () => {
    setShop(Storage.getShopSettings());
    setItems(Storage.getItems());
    setCustomers(Storage.getCustomers());
    setSales(Storage.getSales());
    setReceipts(Storage.getReceipts());
    setPurchases(Storage.getPurchases());
    setGodowns(Storage.getGodowns());
  };

  const handleSaveGodowns = (newGodowns) => {
    const cleanList = Array.from(new Set((newGodowns || []).map((g) => (g || '').trim()).filter(Boolean)));
    cleanList.forEach((g) => Storage.unrecordDeletedGodown(g));
    setGodowns(cleanList);
    Storage.saveGodowns(cleanList);
    SyncService.dispatch('SAVE_GODOWNS', cleanList);
  };

  const handleDeleteGodown = (nameToDelete) => {
    const cleanName = (nameToDelete || '').trim();
    if (!cleanName) return;

    // 1. Blacklist in deleted godowns
    Storage.recordDeletedGodown(cleanName);

    // 2. Remove from active godowns list
    const updatedGodowns = (godowns || []).filter((g) => (g || '').trim() !== cleanName);
    setGodowns(updatedGodowns);
    Storage.saveGodowns(updatedGodowns);
    SyncService.dispatch('DELETE_GODOWN', cleanName);
    SyncService.dispatch('SAVE_GODOWNS', updatedGodowns);

    // 3. Clean up from item godownInitialStock
    setItems((prevItems) => {
      const updatedItems = prevItems.map((item) => {
        if (item.godownInitialStock && item.godownInitialStock[cleanName] !== undefined) {
          const nextMap = { ...item.godownInitialStock };
          delete nextMap[cleanName];
          const newTotal = Object.values(nextMap).reduce((s, v) => s + (Number(v) || 0), 0);
          return {
            ...item,
            godownInitialStock: nextMap,
            initialStock: newTotal,
          };
        }
        return item;
      });
      Storage.saveItems(updatedItems);
      SyncService.dispatch('SAVE_ITEMS', updatedItems);
      return updatedItems;
    });
  };

  const handleSaveShop = (newShop) => {
    setShop(newShop);
    Storage.saveShopSettings(newShop);
    SyncService.dispatch('SAVE_SHOP', newShop);
  };

  const handleSaveItems = (newItems) => {
    setItems(newItems);
    Storage.saveItems(newItems);
    SyncService.dispatch('SAVE_ITEMS', newItems);
  };

  const handleDeleteItem = (itemId) => {
    Storage.recordDeletedId(itemId);
    setItems((prev) => {
      const updated = prev.filter((i) => i.id !== itemId);
      Storage.saveItems(updated);
      return updated;
    });
    SyncService.dispatch('DELETE_ITEM', itemId);
  };

  // Add or update customer
  const handleSaveCustomer = (customerData) => {
    const stamped = {
      ...customerData,
      updatedAt: new Date().toISOString(),
    };
    setCustomers((prev) => {
      const existingIdx = prev.findIndex((c) => c.id === stamped.id);
      let updated;
      if (existingIdx >= 0) {
        updated = [...prev];
        updated[existingIdx] = stamped;
      } else {
        updated = [stamped, ...prev];
      }
      Storage.saveCustomers(updated);
      return updated;
    });
    setEditingCustomer(null);
    SyncService.dispatch('SAVE_CUSTOMER', stamped);
  };

  const handleDeleteCustomer = (customerId) => {
    Storage.recordDeletedId(customerId);
    setCustomers((prev) => {
      const updated = prev.filter((c) => c.id !== customerId);
      Storage.saveCustomers(updated);
      return updated;
    });
    SyncService.dispatch('DELETE_CUSTOMER', customerId);
  };

  const handleOpenAddCustomer = () => {
    setEditingCustomer(null);
    setIsCustomerModalOpen(true);
  };

  const handleOpenEditCustomer = (customer) => {
    setEditingCustomer(customer);
    setIsCustomerModalOpen(true);
  };

  // Sales handlers
  const handleSaveSale = (newSale) => {
    setSales((prev) => {
      const updated = [newSale, ...prev.filter((s) => s.id !== newSale.id)];
      Storage.saveSales(updated);
      return updated;
    });
    SyncService.dispatch('SAVE_SALE', newSale);
  };

  const handleDeleteSale = (saleId) => {
    Storage.recordDeletedId(saleId);
    setSales((prev) => {
      const updated = prev.filter((s) => s.id !== saleId);
      Storage.saveSales(updated);
      return updated;
    });
    SyncService.dispatch('DELETE_SALE', saleId);
  };

  // Receipts handlers
  const handleSaveReceipt = (newReceipt) => {
    setReceipts((prev) => {
      const updated = [newReceipt, ...prev.filter((r) => r.id !== newReceipt.id)];
      Storage.saveReceipts(updated);
      return updated;
    });
    SyncService.dispatch('SAVE_RECEIPT', newReceipt);
  };

  const handleDeleteReceipt = (receiptId) => {
    Storage.recordDeletedId(receiptId);
    setReceipts((prev) => {
      const updated = prev.filter((r) => r.id !== receiptId);
      Storage.saveReceipts(updated);
      return updated;
    });
    SyncService.dispatch('DELETE_RECEIPT', receiptId);
  };

  // Purchase handlers
  const handleSavePurchase = (newPurchase) => {
    setPurchases((prev) => {
      const updated = [newPurchase, ...prev.filter((p) => p.id !== newPurchase.id)];
      Storage.savePurchases(updated);
      return updated;
    });
    SyncService.dispatch('SAVE_PURCHASE', newPurchase);
  };

  const handleDeletePurchase = (purchaseId) => {
    Storage.recordDeletedId(purchaseId);
    setPurchases((prev) => {
      const updated = prev.filter((p) => p.id !== purchaseId);
      Storage.savePurchases(updated);
      return updated;
    });
    SyncService.dispatch('DELETE_PURCHASE', purchaseId);
  };

  // Sales Returns handlers
  const handleSaveSalesReturn = (newReturn) => {
    setSalesReturns((prev) => {
      const updated = [newReturn, ...prev.filter((r) => r.id !== newReturn.id)];
      Storage.saveSalesReturns(updated);
      return updated;
    });
    SyncService.dispatch('SAVE_SALES_RETURN', newReturn);
  };

  const handleDeleteSalesReturn = (retId) => {
    Storage.recordDeletedId(retId);
    setSalesReturns((prev) => {
      const updated = prev.filter((r) => r.id !== retId);
      Storage.saveSalesReturns(updated);
      return updated;
    });
    SyncService.dispatch('DELETE_SALES_RETURN', retId);
  };

  // Expenses handlers
  const handleSaveExpense = (newExp) => {
    setExpenses((prev) => {
      const updated = [newExp, ...prev.filter((e) => e.id !== newExp.id)];
      Storage.saveExpenses(updated);
      return updated;
    });
    SyncService.dispatch('SAVE_EXPENSE', newExp);
  };

  const handleDeleteExpense = (expId) => {
    Storage.recordDeletedId(expId);
    setExpenses((prev) => {
      const updated = prev.filter((e) => e.id !== expId);
      Storage.saveExpenses(updated);
      return updated;
    });
    SyncService.dispatch('DELETE_EXPENSE', expId);
  };

  // Interest Loans & Payments handlers
  const handleSaveInterestLoan = (newLoan) => {
    setInterestLoans((prev) => {
      const updated = [newLoan, ...prev.filter((l) => l.id !== newLoan.id)];
      Storage.saveInterestLoans(updated);
      return updated;
    });
    SyncService.dispatch('SAVE_INTEREST_LOAN', newLoan);
  };

  const handleDeleteInterestLoan = (loanId) => {
    Storage.recordDeletedId(loanId);
    setInterestLoans((prev) => {
      const updated = prev.filter((l) => l.id !== loanId);
      Storage.saveInterestLoans(updated);
      return updated;
    });
    SyncService.dispatch('DELETE_INTEREST_LOAN', loanId);
  };

  const handleSaveInterestPayment = (newPayment) => {
    setInterestPayments((prev) => {
      const updated = [newPayment, ...prev.filter((p) => p.id !== newPayment.id)];
      Storage.saveInterestPayments(updated);
      return updated;
    });
    SyncService.dispatch('SAVE_INTEREST_PAYMENT', newPayment);
  };

  const handleDeleteInterestPayment = (paymentId) => {
    Storage.recordDeletedId(paymentId);
    setInterestPayments((prev) => {
      const updated = prev.filter((p) => p.id !== paymentId);
      Storage.saveInterestPayments(updated);
      return updated;
    });
    SyncService.dispatch('DELETE_INTEREST_PAYMENT', paymentId);
  };

  // Suppliers & Supplier Payments handlers
  const handleSaveSuppliers = (newSuppliers) => {
    setSuppliers(newSuppliers);
    Storage.saveSuppliers(newSuppliers);
    SyncService.dispatch('SAVE_SUPPLIERS', newSuppliers);
  };

  const handleSaveSupplierPayment = (newPayment) => {
    setSupplierPayments((prev) => {
      const updated = [newPayment, ...prev.filter((p) => p.id !== newPayment.id)];
      Storage.saveSupplierPayments(updated);
      return updated;
    });
    SyncService.dispatch('ADD_SUPPLIER_PAYMENT', newPayment);
  };

  const handleDeleteSupplierPayment = (paymentId) => {
    Storage.recordDeletedId(paymentId);
    setSupplierPayments((prev) => {
      const updated = prev.filter((p) => p.id !== paymentId);
      Storage.saveSupplierPayments(updated);
      return updated;
    });
    SyncService.dispatch('DELETE_SUPPLIER_PAYMENT', paymentId);
  };

  const handleDeleteSupplier = (supplierId, supplierName) => {
    Storage.deleteSupplier(supplierId, supplierName);
    setSuppliers((prev) => prev.filter((s) => s.id !== supplierId && s.name !== supplierName));
    SyncService.dispatch('DELETE_SUPPLIER', { supplierId, supplierName });
  };

  // Vehicles & Drivers handlers
  const handleSaveVehicles = (newVehicles) => {
    setVehicles(newVehicles);
    Storage.saveVehicles(newVehicles);
    SyncService.dispatch('SAVE_VEHICLES', newVehicles);
  };

  const handleDeleteVehicle = (vehicleId) => {
    Storage.deleteVehicle(vehicleId);
    setVehicles((prev) => prev.filter((v) => v.id !== vehicleId));
    SyncService.dispatch('DELETE_VEHICLE', vehicleId);
  };

  // Quick navigation handlers from Ledger
  const handleQuickSale = (customerId) => {
    setPreselectedCustomerId(customerId);
    setActiveTab('sales');
  };

  const handleQuickReceipt = (customerId) => {
    setPreselectedCustomerId(customerId);
    setActiveTab('receipts');
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      <Header
        shop={shop}
        activeTab={activeTab}
        onOpenAddCustomer={handleOpenAddCustomer}
        syncStatus={syncStatus}
      />

      {/* 🔔 FRONT INTEREST DUE REMINDER BANNER (10 Days Before, ONLY when Remind Me is given) */}
      {dueInterestLoans.length > 0 && (
        <div className="bg-gradient-to-r from-amber-600 via-rose-600 to-amber-700 text-white px-3 py-2 shadow-sm border-b border-rose-800/40">
          <div className="max-w-md mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="p-1.5 bg-white/20 rounded-full shrink-0 text-xs">
                🔔
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                  <span>
                    {dueInterestLoans[0].reminderFrequency === 'ANNUAL' ? 'வருடாந்திர தவணை (Annual 10D Due)' : 'மாதாந்திர தவணை (Monthly 10D Due)'}
                  </span>
                  <span className="bg-white text-rose-700 text-[10px] px-1.5 py-0.2 rounded-full font-black">
                    {dueInterestLoans.length} Due
                  </span>
                </div>
                <div className="text-xs font-black truncate">
                  {dueInterestLoans[0].lenderName}: {dueInterestLoans[0].statusText} • {dueInterestLoans[0].reminderFrequency === 'ANNUAL' ? formatCurrency(dueInterestLoans[0].annualInterest) : formatCurrency(dueInterestLoans[0].monthlyInterest)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => {
                  setLedgerSubTab('interest');
                  setActiveTab('ledger');
                }}
                className="px-2.5 py-1 bg-white text-rose-700 hover:bg-amber-50 text-xs font-black rounded-lg shadow-xs shrink-0 active:scale-95 transition-all"
              >
                பார்க்க / Pay
              </button>
              <button
                type="button"
                onClick={() => setDismissedAlerts((prev) => [...prev, dueInterestLoans[0].loanId])}
                className="p-1 rounded-md text-white/80 hover:text-white hover:bg-white/20 text-xs font-black transition-all"
                title="Dismiss Alert"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🚗 VEHICLE DOCUMENT EXPIRY ALERT BANNER (<30 Days or Overdue) */}
      {dueVehicleAlerts.length > 0 && (
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-800 text-white px-3 py-2 shadow-sm border-b border-indigo-900/50">
          <div className="max-w-md mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="p-1.5 bg-white/20 rounded-full shrink-0 text-xs">
                🚗
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-wider text-sky-200 flex items-center gap-1.5">
                  <span>வாகன ஆவண நினைவூட்டல் (Vehicle Alert)</span>
                  <span className="bg-white text-indigo-800 text-[10px] px-1.5 py-0.2 rounded-full font-black">
                    {dueVehicleAlerts.length} Alert
                  </span>
                </div>
                <div className="text-xs font-black truncate">
                  {dueVehicleAlerts[0].vehicleNumber}: {dueVehicleAlerts[0].docTitle} • {dueVehicleAlerts[0].isOverdue ? `${Math.abs(dueVehicleAlerts[0].diffDays)} நாட்கள் தாமதம் (Overdue!)` : `இன்னும் ${dueVehicleAlerts[0].diffDays} நாட்களில் காலாவதி`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => {
                  setActiveTab('vehicles');
                }}
                className="px-2.5 py-1 bg-white text-indigo-800 hover:bg-sky-50 text-xs font-black rounded-lg shadow-xs shrink-0 active:scale-95 transition-all"
              >
                சரிபார்க்க / View
              </button>
              <button
                type="button"
                onClick={() => setDismissedAlerts((prev) => [...prev, dueVehicleAlerts[0].id])}
                className="p-1 rounded-md text-white/80 hover:text-white hover:bg-white/20 text-xs font-black transition-all"
                title="Dismiss Alert"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 w-full max-w-md mx-auto">
        {activeTab === 'sales' && (
          <SaleScreen
            customers={customers}
            items={items}
            shop={shop}
            sales={sales}
            receipts={receipts}
            salesReturns={salesReturns}
            onSaveSale={handleSaveSale}
            onDeleteSale={handleDeleteSale}
            onSaveSalesReturn={handleSaveSalesReturn}
            onDeleteSalesReturn={handleDeleteSalesReturn}
            onOpenAddCustomer={handleOpenAddCustomer}
            preselectedCustomerId={preselectedCustomerId}
          />
        )}

        {activeTab === 'receipts' && (
          <ReceiptScreen
            customers={customers}
            receipts={receipts}
            sales={sales}
            salesReturns={salesReturns}
            shop={shop}
            suppliers={suppliers}
            supplierPayments={supplierPayments}
            onSaveReceipt={handleSaveReceipt}
            onDeleteReceipt={handleDeleteReceipt}
            onSaveSupplierPayment={handleSaveSupplierPayment}
            onDeleteSupplierPayment={handleDeleteSupplierPayment}
            onSaveSuppliers={handleSaveSuppliers}
            onOpenAddCustomer={handleOpenAddCustomer}
            preselectedCustomerId={preselectedCustomerId}
          />
        )}

        {activeTab === 'purchase' && (
          <PurchaseScreen
            items={items}
            purchases={purchases}
            suppliers={suppliers}
            godowns={godowns}
            onSavePurchase={handleSavePurchase}
            onDeletePurchase={handleDeletePurchase}
            onSaveSuppliers={handleSaveSuppliers}
            onSaveGodowns={handleSaveGodowns}
            onDeleteGodown={handleDeleteGodown}
          />
        )}

        {activeTab === 'ledger' && (
          <LedgerScreen
            customers={customers}
            shop={shop}
            sales={sales}
            receipts={receipts}
            purchases={purchases}
            salesReturns={salesReturns}
            suppliers={suppliers}
            supplierPayments={supplierPayments}
            expenses={expenses}
            interestLoans={interestLoans}
            interestPayments={interestPayments}
            vehicles={vehicles}
            initialSubTab={ledgerSubTab}
            onOpenAddCustomer={handleOpenAddCustomer}
            onEditCustomer={handleOpenEditCustomer}
            onDeleteCustomer={handleDeleteCustomer}
            onSaveSuppliers={handleSaveSuppliers}
            onDeleteSupplier={handleDeleteSupplier}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
            onSaveInterestLoan={handleSaveInterestLoan}
            onDeleteInterestLoan={handleDeleteInterestLoan}
            onSaveInterestPayment={handleSaveInterestPayment}
            onDeleteInterestPayment={handleDeleteInterestPayment}
            onSaveVehicles={handleSaveVehicles}
            onDeleteVehicle={handleDeleteVehicle}
            onQuickSale={handleQuickSale}
            onQuickReceipt={handleQuickReceipt}
          />
        )}

        {activeTab === 'items' && (
          <ItemsScreen
            items={items}
            sales={sales}
            purchases={purchases}
            godowns={godowns}
            onSaveItems={handleSaveItems}
            onDeleteItem={handleDeleteItem}
            onSaveGodowns={handleSaveGodowns}
            onDeleteGodown={handleDeleteGodown}
          />
        )}

        {activeTab === 'vehicles' && (
          <div className="p-3 pb-24">
            <VehiclesTab
              vehicles={vehicles}
              expenses={expenses}
              onSaveVehicles={handleSaveVehicles}
              onDeleteVehicle={handleDeleteVehicle}
              onSaveExpense={handleSaveExpense}
            />
          </div>
        )}

        {activeTab === 'settings' && (
          <SettingsScreen
            shop={shop}
            godowns={godowns}
            onSaveShop={handleSaveShop}
            onSaveGodowns={handleSaveGodowns}
            onDeleteGodown={handleDeleteGodown}
            onReloadAll={handleReloadAll}
            syncStatus={syncStatus}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        dueInterestCount={dueInterestLoans.length}
        dueVehicleCount={dueVehicleAlerts.length}
      />

      <CustomerModal
        isOpen={isCustomerModalOpen}
        onClose={() => {
          setIsCustomerModalOpen(false);
          setEditingCustomer(null);
        }}
        onSave={handleSaveCustomer}
        existingCustomer={editingCustomer}
      />
    </div>
  );
}
