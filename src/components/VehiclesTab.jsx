import React, { useState, useMemo, useEffect } from 'react';
import {
  Truck,
  Plus,
  CheckCircle,
  Clock,
  Phone,
  User,
  ShieldCheck,
  FileText,
  Camera,
  Eye,
  Trash2,
  Edit2,
  X,
  ExternalLink,
  Copy,
  Check,
  Share2,
  Car,
  ShieldAlert,
  Wrench,
  Fuel,
  ChevronRight,
  ArrowLeft,
  Gauge,
  Disc,
  Route,
  Save,
  RefreshCw,
} from 'lucide-react';
import { Storage } from '../services/storage';
import { formatCurrency, formatDate } from '../services/pdfService';
import { openDirectWhatsApp } from '../services/shareService';

const SERVICE_TYPES = [
  'Oil & Filter Change',
  'Tyre Management / Puncture',
  'Auto Greasing',
  'Brake / Clutch Work',
  'Engine / Mechanical',
  'Electrical / Battery',
  'Body / Tinkering',
  'General Service',
  'Other',
];

const TYRE_POSITIONS = [
  'All Tyres (அனைத்தும்)',
  'Front Both (முன் 2)',
  'Rear Both (பின் 2)',
  'Front Left',
  'Front Right',
  'Rear Left',
  'Rear Right',
  'Stepney / Spare',
];

export default function VehiclesTab({
  vehicles: externalVehicles,
  expenses = [],
  onSaveVehicles,
  onDeleteVehicle,
  onSaveExpense,
}) {
  const [internalVehicles, setInternalVehicles] = useState(() => Storage.getVehicles());
  const vehicles = externalVehicles || internalVehicles;

  const [selectedVehicleId, setSelectedVehicleId] = useState(null);
  const [detailTab, setDetailTab] = useState('odometer'); // 'odometer' | 'docs'

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [viewingPhoto, setViewingPhoto] = useState(null); // { url, title }
  const [toast, setToast] = useState('');
  const [copiedField, setCopiedField] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [syncingGps, setSyncingGps] = useState(false);

  const handleSyncTrackoBox = async (silent = false) => {
    setSyncingGps(true);
    try {
      const res = await fetch('/api/trackobox/sync', { method: 'POST' });
      const data = await res.json();
      if (data?.success && Array.isArray(data.vehicles)) {
        persistVehicles(data.vehicles);
        if (!silent) showToast('TrackoBox-லிருந்து இன்றைய KM தானாகப் புதுப்பிக்கப்பட்டது!');
      } else if (!silent) {
        showToast('TrackoBox sync failed: ' + (data?.error || 'Try again'));
      }
    } catch {
      if (!silent) showToast('TrackoBox-ஐ இணைக்க முடியவில்லை');
    } finally {
      setSyncingGps(false);
    }
  };

  useEffect(() => {
    handleSyncTrackoBox(true);
  }, []);

  // Odometer inline edit state
  const [editingOdo, setEditingOdo] = useState(false);
  const [odoInput, setOdoInput] = useState('');

  // Quick sub-forms inside Tab 1 (Odometer & Diesel & Tyre)
  const [isAddingDailyKm, setIsAddingDailyKm] = useState(false);
  const [dailyDate, setDailyDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dailyKmRun, setDailyKmRun] = useState('');
  const [dailyNotes, setDailyNotes] = useState('');

  const [isAddingDiesel, setIsAddingDiesel] = useState(false);
  const [dieselDate, setDieselDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dieselKm, setDieselKm] = useState('');
  const [dieselLiters, setDieselLiters] = useState('');
  const [dieselAmount, setDieselAmount] = useState('');
  const [dieselAddExpense, setDieselAddExpense] = useState(true);

  const [isAddingTyre, setIsAddingTyre] = useState(false);
  const [tyreDate, setTyreDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [tyrePosition, setTyrePosition] = useState('Front Both (முன் 2)');
  const [tyreChangedKm, setTyreChangedKm] = useState('');
  const [tyreNextKm, setTyreNextKm] = useState('');
  const [tyreBrand, setTyreBrand] = useState('');
  const [tyreCost, setTyreCost] = useState('');

  // Add Service Modal State
  const [serviceVehicle, setServiceVehicle] = useState(null);
  const [svcDate, setSvcDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [svcType, setSvcType] = useState('General Service');
  const [svcAmount, setSvcAmount] = useState('');
  const [svcKm, setSvcKm] = useState('');
  const [svcNextKm, setSvcNextKm] = useState('');
  const [svcNotes, setSvcNotes] = useState('');
  const [svcPhoto, setSvcPhoto] = useState('');
  const [svcAddToExpense, setSvcAddToExpense] = useState(true);

  // Vehicle Add/Edit Modal Form State
  const [vehicleNo, setVehicleNo] = useState('');
  const [vehicleName, setVehicleName] = useState('');
  const [vehicleType, setVehicleType] = useState('Van');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [insurancePolicyNo, setInsurancePolicyNo] = useState('');
  const [insuranceExpiryDate, setInsuranceExpiryDate] = useState('');
  const [insurancePhoto, setInsurancePhoto] = useState('');
  const [fcNumber, setFcNumber] = useState('');
  const [fcExpiryDate, setFcExpiryDate] = useState('');
  const [fcPhoto, setFcPhoto] = useState('');
  const [licenseExpiryDate, setLicenseExpiryDate] = useState('');
  const [licensePhoto, setLicensePhoto] = useState('');
  const [notes, setNotes] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const persistVehicles = (updated) => {
    if (onSaveVehicles) {
      onSaveVehicles(updated);
    } else {
      setInternalVehicles(updated);
      Storage.saveVehicles(updated);
    }
  };

  const selectedVehicle = useMemo(() => {
    if (!selectedVehicleId) return null;
    return vehicles.find((v) => v.id === selectedVehicleId) || null;
  }, [vehicles, selectedVehicleId]);

  const handleCopy = (text, fieldName) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      showToast(`${fieldName} நகலெடுக்கப்பட்டது!`);
      setTimeout(() => setCopiedField(''), 2500);
    }
  };

  const getDaysRemaining = (dateStr) => {
    if (!dateStr) return null;
    const exp = new Date(dateStr);
    if (isNaN(exp.getTime())) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const target = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate()).getTime();
    return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  };

  const getStatusBadge = (dateStr) => {
    const days = getDaysRemaining(dateStr);
    if (days === null) {
      return <span className="text-[10px] text-slate-400 font-medium">தேதி இல்லை</span>;
    }
    if (days < 0) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-300 inline-flex items-center gap-1 animate-pulse">
          <ShieldAlert className="w-3 h-3" />
          <span>{Math.abs(days)} நாட்கள் தாமதம் (Overdue!)</span>
        </span>
      );
    }
    if (days <= 30) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>இன்னும் {days} நாட்களில் முடிவடைகிறது</span>
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
        <CheckCircle className="w-3 h-3" />
        <span>செல்லுபடியாகும் ({days} நாட்கள்)</span>
      </span>
    );
  };

  // Image Upload & Compression Handler
  const handleCompressedImageUpload = (e, onDone, label) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 900;
        const scale = Math.min(1, MAX_WIDTH / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);
        onDone(compressedBase64);
        showToast(`${label} புகைப்படம் சேர்க்கப்பட்டது!`);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Direct photo update on selected vehicle (without opening full edit modal)
  const updateVehicleField = (vehId, patch, toastMsg) => {
    const updated = vehicles.map((v) =>
      v.id === vehId ? { ...v, ...patch, updatedAt: new Date().toISOString() } : v
    );
    persistVehicles(updated);
    if (toastMsg) showToast(toastMsg);
  };

  // Add / Edit Vehicle Modal Handlers
  const handleOpenAdd = () => {
    setEditingVehicle(null);
    setVehicleNo('');
    setVehicleName('');
    setVehicleType('Van');
    setDriverName('');
    setDriverPhone('');
    setInsurancePolicyNo('');
    setInsuranceExpiryDate('');
    setInsurancePhoto('');
    setFcNumber('');
    setFcExpiryDate('');
    setFcPhoto('');
    setLicenseExpiryDate('');
    setLicensePhoto('');
    setNotes('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (v) => {
    setEditingVehicle(v);
    setVehicleNo(v.vehicleNo || v.vehicleNumber || '');
    setVehicleName(v.vehicleName || '');
    setVehicleType(v.vehicleType || 'Van');
    setDriverName(v.driverName || '');
    setDriverPhone(v.driverPhone || '');
    setInsurancePolicyNo(v.insurancePolicyNo || '');
    setInsuranceExpiryDate(v.insuranceExpiryDate || v.insuranceExpiry || '');
    setInsurancePhoto(v.insurancePhoto || '');
    setFcNumber(v.fcNumber || '');
    setFcExpiryDate(v.fcExpiryDate || v.fcExpiry || '');
    setFcPhoto(v.fcPhoto || '');
    setLicenseExpiryDate(v.licenseExpiryDate || v.driverDlExpiry || '');
    setLicensePhoto(v.licensePhoto || v.dlPhoto || '');
    setNotes(v.notes || '');
    setIsModalOpen(true);
  };

  const handleSaveVehicle = (e) => {
    e.preventDefault();
    if (!vehicleNo.trim()) {
      showToast('வண்டி எண் (Vehicle Number) கட்டாயம்!');
      return;
    }

    const cleanNo = vehicleNo.trim().toUpperCase();
    const payload = {
      ...(editingVehicle || {}),
      id: editingVehicle ? editingVehicle.id : `veh-${Date.now()}`,
      vehicleNo: cleanNo,
      vehicleNumber: cleanNo,
      vehicleName: vehicleName.trim() || cleanNo,
      vehicleType,
      driverName: driverName.trim(),
      driverPhone: driverPhone.trim(),
      insurancePolicyNo: insurancePolicyNo.trim(),
      insuranceExpiryDate,
      insuranceExpiry: insuranceExpiryDate,
      insurancePhoto,
      fcNumber: fcNumber.trim(),
      fcExpiryDate,
      fcExpiry: fcExpiryDate,
      fcPhoto,
      licenseExpiryDate,
      driverDlExpiry: licenseExpiryDate,
      licensePhoto,
      dlPhoto: licensePhoto,
      serviceHistory: editingVehicle?.serviceHistory || [],
      dailyKmLogs: editingVehicle?.dailyKmLogs || [],
      dieselLogs: editingVehicle?.dieselLogs || [],
      tyreLogs: editingVehicle?.tyreLogs || [],
      notes: notes.trim(),
      status: editingVehicle?.status || 'ACTIVE',
      updatedAt: new Date().toISOString(),
      createdAt: editingVehicle ? editingVehicle.createdAt : new Date().toISOString(),
    };

    const updated = editingVehicle
      ? vehicles.map((v) => (v.id === editingVehicle.id ? payload : v))
      : [payload, ...vehicles];

    persistVehicles(updated);
    setIsModalOpen(false);
    showToast(editingVehicle ? 'வண்டி விவரம் திருத்தப்பட்டது!' : 'புதிய வண்டி சேர்க்கப்பட்டது!');
  };

  const handleDeleteClick = (v) => {
    const vNo = v.vehicleNo || v.vehicleNumber;
    if (confirm(`வண்டி "${vNo}"-ஐ நீக்க வேண்டுமா?`)) {
      if (onDeleteVehicle) {
        onDeleteVehicle(v.id);
      } else {
        const updated = Storage.deleteVehicle(v.id);
        setInternalVehicles(updated);
      }
      if (selectedVehicleId === v.id) setSelectedVehicleId(null);
      showToast('வண்டி நீக்கப்பட்டது.');
    }
  };

  // Tab 1 Handlers: Odometer, Daily KM, Diesel KM, Tyre Change KM
  const handleSaveOdometer = () => {
    if (!selectedVehicle) return;
    const km = Number(odoInput);
    if (isNaN(km) || km < 0) {
      showToast('சரியான KM எண்ணை உள்ளிடவும்!');
      return;
    }
    updateVehicleField(selectedVehicle.id, { currentOdometer: km }, 'Odometer KM புதுப்பிக்கப்பட்டது!');
    setEditingOdo(false);
  };

  const handleSaveDailyKm = (e) => {
    e.preventDefault();
    if (!selectedVehicle) return;
    const kmRun = Number(dailyKmRun);
    if (!kmRun || kmRun <= 0) {
      showToast('இன்று ஓடிய KM-ஐ உள்ளிடவும்!');
      return;
    }
    const newEntry = {
      id: `dkm-${Date.now()}`,
      date: dailyDate,
      kmRun,
      notes: dailyNotes.trim(),
      createdAt: new Date().toISOString(),
    };
    const nextOdo =
      Number(selectedVehicle.currentOdometer) > 0
        ? Math.round((Number(selectedVehicle.currentOdometer) + kmRun) * 10) / 10
        : selectedVehicle.currentOdometer;

    updateVehicleField(
      selectedVehicle.id,
      {
        dailyKmLogs: [newEntry, ...(selectedVehicle.dailyKmLogs || [])],
        ...(nextOdo ? { currentOdometer: nextOdo } : {}),
      },
      'தினசரி KM பதிவு சேமிக்கப்பட்டது!'
    );
    setDailyKmRun('');
    setDailyNotes('');
    setIsAddingDailyKm(false);
  };

  const handleSaveDieselFill = (e) => {
    e.preventDefault();
    if (!selectedVehicle) return;
    const km = Number(dieselKm);
    if (!km || km <= 0) {
      showToast('டீசல் போட்ட KM-ஐ உள்ளிடவும்!');
      return;
    }
    const liters = Number(dieselLiters) || 0;
    const amt = Number(dieselAmount) || 0;
    const entry = {
      id: `dsl-${Date.now()}`,
      date: dieselDate,
      km,
      liters,
      amount: amt,
      createdAt: new Date().toISOString(),
    };
    const updatedOdo = Math.max(Number(selectedVehicle.currentOdometer) || 0, km);

    updateVehicleField(
      selectedVehicle.id,
      {
        lastDieselKm: km,
        lastDieselDate: dieselDate,
        lastDieselLiters: liters,
        lastDieselAmount: amt,
        currentOdometer: updatedOdo,
        dieselLogs: [entry, ...(selectedVehicle.dieselLogs || [])],
      },
      'டீசல் KM பதிவு சேமிக்கப்பட்டது!'
    );

    if (dieselAddExpense && amt > 0 && onSaveExpense) {
      const vNo = selectedVehicle.vehicleNo || selectedVehicle.vehicleNumber;
      onSaveExpense({
        id: `exp-${Date.now()}`,
        date: dieselDate,
        category: 'diesel',
        amount: amt,
        paidTo: vNo,
        paymentMode: 'Cash',
        notes: `Diesel ${liters ? `${liters}L ` : ''}@ ${km} KM`,
        createdAt: new Date().toISOString(),
      });
    }

    setDieselKm('');
    setDieselLiters('');
    setDieselAmount('');
    setIsAddingDiesel(false);
  };

  const handleSaveTyreChange = (e) => {
    e.preventDefault();
    if (!selectedVehicle) return;
    const changedKm = Number(tyreChangedKm);
    if (!changedKm || changedKm <= 0) {
      showToast('Tyre மாற்றிய KM-ஐ உள்ளிடவும்!');
      return;
    }
    const entry = {
      id: `tyr-${Date.now()}`,
      date: tyreDate,
      position: tyrePosition,
      changedAtKm: changedKm,
      nextChangeKm: Number(tyreNextKm) || 0,
      brand: tyreBrand.trim(),
      cost: Number(tyreCost) || 0,
      createdAt: new Date().toISOString(),
    };

    updateVehicleField(
      selectedVehicle.id,
      {
        tyreLogs: [entry, ...(selectedVehicle.tyreLogs || [])],
      },
      'Tyre Change KM சேமிக்கப்பட்டது!'
    );
    setTyreChangedKm('');
    setTyreNextKm('');
    setTyreBrand('');
    setTyreCost('');
    setIsAddingTyre(false);
  };

  // Service Entry Handlers
  const handleOpenAddService = (v) => {
    setServiceVehicle(v);
    setSvcDate(new Date().toISOString().split('T')[0]);
    setSvcType('General Service');
    setSvcAmount('');
    setSvcKm(String(v.currentOdometer || ''));
    setSvcNextKm('');
    setSvcNotes('');
    setSvcPhoto('');
    setSvcAddToExpense(true);
  };

  const handleSaveServiceEntry = (e) => {
    e.preventDefault();
    if (!serviceVehicle) return;
    const numAmt = Number(svcAmount) || 0;
    if (numAmt <= 0) {
      showToast('சர்வீஸ் தொகையை உள்ளிடவும்!');
      return;
    }

    const newService = {
      id: `svc-${Date.now()}`,
      date: svcDate,
      type: svcType,
      amount: numAmt,
      kmReading: svcKm.trim(),
      nextServiceKm: svcNextKm.trim(),
      notes: svcNotes.trim(),
      billPhoto: svcPhoto,
      createdAt: new Date().toISOString(),
    };

    const updated = vehicles.map((v) =>
      v.id === serviceVehicle.id
        ? { ...v, serviceHistory: [newService, ...(v.serviceHistory || [])], updatedAt: new Date().toISOString() }
        : v
    );
    persistVehicles(updated);

    if (svcAddToExpense && onSaveExpense) {
      onSaveExpense({
        id: `exp-${Date.now()}`,
        date: svcDate,
        category: 'others',
        amount: numAmt,
        paidTo: `${serviceVehicle.vehicleNo || serviceVehicle.vehicleNumber} (${svcType})`,
        paymentMode: 'Cash',
        notes: svcNotes.trim() || `${svcType}${svcKm ? ` @ ${svcKm} KM` : ''}`,
        createdAt: new Date().toISOString(),
      });
    }

    setServiceVehicle(null);
    showToast('சர்வீஸ் விவரம் சேமிக்கப்பட்டது!');
  };

  const handleDeleteServiceEntry = (vehId, svcId) => {
    if (!confirm('இந்த சர்வீஸ் பதிவை நீக்க வேண்டுமா?')) return;
    const updated = vehicles.map((v) =>
      v.id === vehId
        ? { ...v, serviceHistory: (v.serviceHistory || []).filter((s) => s.id !== svcId) }
        : v
    );
    persistVehicles(updated);
    showToast('சர்வீஸ் பதிவு நீக்கப்பட்டது.');
  };

  const handleShareWhatsAppVehicle = (v) => {
    const vNo = v.vehicleNo || v.vehicleNumber;
    const insDate = v.insuranceExpiryDate || v.insuranceExpiry || 'Not set';
    const fcDate = v.fcExpiryDate || v.fcExpiry || 'Not set';
    const dlDate = v.licenseExpiryDate || v.driverDlExpiry || 'Not set';
    const text =
      `🚚 *KVK THANIYA MANDI - VEHICLE DETAILS*\n\n` +
      `🚛 *Vehicle:* ${vNo} (${v.vehicleName || ''})\n` +
      `📟 *Odometer:* ${v.currentOdometer || 0} KM\n` +
      `⛽ *Last Diesel KM:* ${v.lastDieselKm || 'N/A'} KM\n` +
      `👤 *Driver:* ${v.driverName || 'N/A'} (📞 ${v.driverPhone || 'N/A'})\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🛡️ *Insurance Expiry:* ${insDate}\n` +
      `📋 *FC Expiry:* ${fcDate}\n` +
      `🪪 *License Renewal:* ${dlDate}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `Sent from KVK Billing App.`;
    openDirectWhatsApp(v.driverPhone || '', text);
  };

  // ==================== VIEW 2: SELECTED VEHICLE DETAIL PAGE ====================
  if (selectedVehicle) {
    const v = selectedVehicle;
    const vNo = v.vehicleNo || v.vehicleNumber || 'Vehicle';
    const insDate = v.insuranceExpiryDate || v.insuranceExpiry || '';
    const fcDate = v.fcExpiryDate || v.fcExpiry || '';
    const dlDate = v.licenseExpiryDate || v.driverDlExpiry || '';
    const dlPhotoUrl = v.licensePhoto || v.dlPhoto || '';
    const currentOdo = Number(v.currentOdometer) || 0;
    const lastDieselKm = Number(v.lastDieselKm) || 0;
    const kmSinceDiesel = currentOdo > 0 && lastDieselKm > 0 ? Math.max(0, currentOdo - lastDieselKm) : 0;

    const svcList = v.serviceHistory || [];
    const svcTotal = svcList.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    const tyreList = v.tyreLogs || [];
    const latestTyre = tyreList[0] || null;
    const kmSinceTyre =
      latestTyre && currentOdo > 0 ? Math.max(0, currentOdo - (Number(latestTyre.changedAtKm) || 0)) : 0;

    const vehDieselTotal = (expenses || [])
      .filter((e) => e.category === 'diesel' && (e.paidTo || '').toLowerCase().includes(vNo.toLowerCase()))
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    return (
      <div className="space-y-3 pb-8">
        {toast && (
          <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xl">
            {toast}
          </div>
        )}

        {/* Top Header */}
        <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-2xl p-3.5 shadow-md space-y-2">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setSelectedVehicleId(null);
                setEditingOdo(false);
              }}
              className="px-2.5 py-1.5 bg-white/15 hover:bg-white/25 rounded-lg text-xs font-bold flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Vans</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleShareWhatsAppVehicle(v)}
                className="p-1.5 bg-emerald-500/20 text-emerald-300 rounded-lg border border-emerald-500/30"
                title="WhatsApp"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleOpenEdit(v)}
                className="p-1.5 bg-amber-500/20 text-amber-300 rounded-lg border border-amber-500/30"
                title="Edit Vehicle"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteClick(v)}
                className="p-1.5 bg-rose-500/20 text-rose-300 rounded-lg border border-rose-500/30"
                title="Delete Vehicle"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono font-black text-xl tracking-wide text-white">{vNo}</div>
              <div className="text-xs text-indigo-200 font-semibold">
                {v.vehicleName} • {v.driverName || 'Driver Not Set'} {v.driverPhone ? `(${v.driverPhone})` : ''}
              </div>
            </div>
            <a
              href="https://app.trackobox.com/dashboard"
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[11px] font-black flex items-center gap-1 shadow-xs"
            >
              <ExternalLink className="w-3 h-3" />
              <span>TrackoBox</span>
            </a>
          </div>
        </div>

        {/* 2 Sub-Tabs inside Selected Vehicle */}
        <div className="bg-white p-1 rounded-xl border border-slate-200 shadow-xs grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setDetailTab('odometer')}
            className={`py-2 px-2 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
              detailTab === 'odometer'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Gauge className="w-4 h-4" />
            <span>ஓட்டம் & டீசல் / Tyre</span>
          </button>
          <button
            type="button"
            onClick={() => setDetailTab('docs')}
            className={`py-2 px-2 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
              detailTab === 'docs'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>FC, Insurance & சர்வீஸ்</span>
          </button>
        </div>

        {/* ==================== TAB 1: ODOMETER, DAILY KM, DIESEL KM, TYRE KM ==================== */}
        {detailTab === 'odometer' && (
          <div className="space-y-3">
            {/* 1. CURRENT RUNNING ODOMETER (EDITABLE) */}
            <div className="bg-white rounded-2xl p-4 border-2 border-indigo-200 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                  <Gauge className="w-4 h-4 text-indigo-600" />
                  Current Running Odometer (தற்போதைய KM)
                </span>
                {!editingOdo && (
                  <button
                    type="button"
                    onClick={() => {
                      setOdoInput(String(v.currentOdometer || ''));
                      setEditingOdo(true);
                    }}
                    className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-black flex items-center gap-1 border border-indigo-200"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit KM</span>
                  </button>
                )}
              </div>

              {editingOdo ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder="Enter Current KM"
                    value={odoInput}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setOdoInput(e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-50 border-2 border-indigo-400 rounded-xl font-mono font-black text-lg text-slate-900 focus:outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveOdometer}
                    className="px-3.5 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-black flex items-center gap-1"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingOdo(false)}
                    className="p-2.5 bg-slate-100 text-slate-600 rounded-xl"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-baseline justify-between bg-indigo-50/60 p-3 rounded-xl border border-indigo-100">
                  <span className="font-mono font-black text-2xl text-indigo-950">
                    {currentOdo > 0 ? `${currentOdo.toLocaleString('en-IN')} KM` : 'Not Set'}
                  </span>
                  <span className="text-[11px] font-bold text-indigo-600">
                    {v.updatedAt ? `Updated: ${formatDate(v.updatedAt.split('T')[0])}` : ''}
                  </span>
                </div>
              )}
            </div>

            {/* 2. DAILY KM RUN (FROM TRACKOBOX) */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Route className="w-4 h-4 text-blue-600" />
                    Daily KM Run (TrackoBox Auto)
                  </span>
                  <span className="text-[10px] text-slate-500 font-semibold">
                    {v.todayKm !== undefined
                      ? `இன்றைய ஓட்டம்: ${v.todayKm} KM${v.trackoboxLocation ? ` • ${v.trackoboxLocation}` : ''}`
                      : 'TrackoBox-லிருந்து தானாக அப்டேட் ஆகும்'}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSyncTrackoBox(false)}
                    disabled={syncingGps}
                    className="px-2 py-1.5 bg-emerald-600 text-white rounded-xl text-[11px] font-black flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3 h-3 ${syncingGps ? 'animate-spin' : ''}`} />
                    <span>Sync</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAddingDailyKm(!isAddingDailyKm)}
                    className="px-2 py-1.5 bg-blue-600 text-white rounded-xl text-[11px] font-black flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Manual</span>
                  </button>
                </div>
              </div>

              {isAddingDailyKm && (
                <form onSubmit={handleSaveDailyKm} className="p-3 bg-blue-50/70 rounded-xl border border-blue-200 space-y-2 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Date</label>
                      <input
                        type="date"
                        value={dailyDate}
                        onChange={(e) => setDailyDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">KM Run (TrackoBox) *</label>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="e.g. 34.2"
                        value={dailyKmRun}
                        onChange={(e) => setDailyKmRun(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border-2 border-blue-400 rounded-lg font-black text-slate-900"
                        required
                        autoFocus
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    placeholder="குறிப்பு (எ.கா: ஈரோடு - சென்னிமலை)"
                    value={dailyNotes}
                    onChange={(e) => setDailyNotes(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingDailyKm(false)}
                      className="flex-1 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-600"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="flex-1 py-1.5 bg-blue-600 text-white rounded-lg font-black">
                      Save Daily KM
                    </button>
                  </div>
                </form>
              )}

              {(v.dailyKmLogs || []).length > 0 ? (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {(v.dailyKmLogs || []).slice(0, 7).map((d) => (
                    <div key={d.id} className="flex items-center justify-between p-2 bg-slate-50 rounded-lg border border-slate-100 text-xs">
                      <div>
                        <span className="font-bold text-slate-700">{formatDate(d.date)}</span>
                        {d.notes && <span className="text-[10px] text-slate-500 ml-2">• {d.notes}</span>}
                      </div>
                      <span className="font-mono font-black text-blue-700">{d.kmRun} KM</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 text-center py-2">தினசரி KM பதிவுகள் இல்லை.</p>
              )}
            </div>

            {/* 3. LAST DIESEL FILLING KM */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Fuel className="w-4 h-4 text-amber-600" />
                    Last Diesel Filling KM (கடைசி டீசல் KM)
                  </span>
                  <span className="text-[10px] text-slate-400">
                    மொத்த டீசல் செலவு: {formatCurrency(vehDieselTotal)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDieselKm(String(v.currentOdometer || ''));
                    setIsAddingDiesel(!isAddingDiesel);
                  }}
                  className="px-2.5 py-1.5 bg-amber-600 text-white rounded-xl text-xs font-black flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Diesel</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200">
                  <span className="text-[10px] text-amber-800 font-bold block">Last Diesel KM:</span>
                  <span className="font-mono font-black text-base text-amber-950">
                    {lastDieselKm > 0 ? `${lastDieselKm.toLocaleString('en-IN')} KM` : 'Not Set'}
                  </span>
                  {v.lastDieselDate && (
                    <span className="text-[10px] text-slate-500 block mt-0.5">{formatDate(v.lastDieselDate)}</span>
                  )}
                </div>
                <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200">
                  <span className="text-[10px] text-emerald-800 font-bold block">டீசல் போட்ட பின் ஓட்டம்:</span>
                  <span className="font-mono font-black text-base text-emerald-900">
                    {kmSinceDiesel > 0 ? `${kmSinceDiesel.toLocaleString('en-IN')} KM` : '0 KM'}
                  </span>
                  {v.lastDieselLiters > 0 && (
                    <span className="text-[10px] text-emerald-700 block mt-0.5">Last: {v.lastDieselLiters} Ltr</span>
                  )}
                </div>
              </div>

              {isAddingDiesel && (
                <form onSubmit={handleSaveDieselFill} className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 space-y-2 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Date</label>
                      <input
                        type="date"
                        value={dieselDate}
                        onChange={(e) => setDieselDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Odometer KM *</label>
                      <input
                        type="number"
                        placeholder="e.g. 45200"
                        value={dieselKm}
                        onChange={(e) => setDieselKm(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border-2 border-amber-400 rounded-lg font-black"
                        required
                        autoFocus
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Liters (லிட்டர்)</label>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="e.g. 40"
                        value={dieselLiters}
                        onChange={(e) => setDieselLiters(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Amount (₹)</label>
                      <input
                        type="number"
                        placeholder="e.g. 3800"
                        value={dieselAmount}
                        onChange={(e) => setDieselAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                  </div>
                  {onSaveExpense && (
                    <label className="flex items-center gap-2 text-[11px] font-bold text-amber-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dieselAddExpense}
                        onChange={(e) => setDieselAddExpense(e.target.checked)}
                        className="w-3.5 h-3.5 rounded"
                      />
                      <span>Expenses-லும் (டீசல் செலவு) சேர்க்கவும்</span>
                    </label>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingDiesel(false)}
                      className="flex-1 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-600"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="flex-1 py-1.5 bg-amber-600 text-white rounded-lg font-black">
                      Save Diesel KM
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 4. TYRE CHANGE KM */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Disc className="w-4 h-4 text-slate-700" />
                    Tyre Change KM (டயர் மாற்றிய KM)
                  </span>
                  {latestTyre && (
                    <span className="text-[10px] text-emerald-700 font-bold">
                      கடைசியாக {latestTyre.changedAtKm} KM-ல் மாற்றப்பட்டது • ஓடியது: {kmSinceTyre} KM
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTyreChangedKm(String(v.currentOdometer || ''));
                    setIsAddingTyre(!isAddingTyre);
                  }}
                  className="px-2.5 py-1.5 bg-slate-800 text-white rounded-xl text-xs font-black flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Tyre</span>
                </button>
              </div>

              {isAddingTyre && (
                <form onSubmit={handleSaveTyreChange} className="p-3 bg-slate-50 rounded-xl border border-slate-300 space-y-2 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Date</label>
                      <input
                        type="date"
                        value={tyreDate}
                        onChange={(e) => setTyreDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Tyre Position</label>
                      <select
                        value={tyrePosition}
                        onChange={(e) => setTyrePosition(e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                      >
                        {TYRE_POSITIONS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Changed At KM *</label>
                      <input
                        type="number"
                        placeholder="e.g. 42000"
                        value={tyreChangedKm}
                        onChange={(e) => setTyreChangedKm(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border-2 border-slate-400 rounded-lg font-black"
                        required
                        autoFocus
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Next Change KM</label>
                      <input
                        type="number"
                        placeholder="e.g. 82000"
                        value={tyreNextKm}
                        onChange={(e) => setTyreNextKm(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Brand (MRF / Apollo)"
                      value={tyreBrand}
                      onChange={(e) => setTyreBrand(e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="number"
                      placeholder="Cost ₹"
                      value={tyreCost}
                      onChange={(e) => setTyreCost(e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingTyre(false)}
                      className="flex-1 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-600"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="flex-1 py-1.5 bg-slate-800 text-white rounded-lg font-black">
                      Save Tyre Change
                    </button>
                  </div>
                </form>
              )}

              {tyreList.length > 0 ? (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {tyreList.map((t) => (
                    <div key={t.id} className="p-2 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-black text-slate-800">{t.position}</div>
                        <div className="text-[10px] text-slate-500">
                          {formatDate(t.date)} {t.brand ? `• ${t.brand}` : ''} {t.cost ? `• ${formatCurrency(t.cost)}` : ''}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-black text-slate-900 block">{t.changedAtKm} KM</span>
                        {t.nextChangeKm > 0 && (
                          <span className="text-[10px] text-indigo-700 font-bold">Next: {t.nextChangeKm} KM</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 text-center py-2">டயர் மாற்றிய விவரங்கள் இல்லை.</p>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: FC, INSURANCE, DL & SERVICE CHARGES ==================== */}
        {detailTab === 'docs' && (
          <div className="space-y-3">
            {/* 1. INSURANCE CARD WITH UPLOAD */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-black text-blue-950 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  Insurance Details (காப்பீடு விவரம்)
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenEdit(v)}
                  className="text-[11px] font-bold text-blue-600 hover:underline"
                >
                  Edit Date / No
                </button>
              </div>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="font-black text-sm text-slate-900">{insDate || 'தேதி இல்லை'}</div>
                  {v.insurancePolicyNo && (
                    <div className="text-[10px] font-mono text-slate-500">Policy: {v.insurancePolicyNo}</div>
                  )}
                </div>
                <div>{getStatusBadge(insDate)}</div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                {v.insurancePhoto ? (
                  <button
                    type="button"
                    onClick={() => setViewingPhoto({ url: v.insurancePhoto, title: `${vNo} - Insurance` })}
                    className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg font-black flex items-center gap-1 border border-blue-200"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Insurance படம் பார்</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">படம் இல்லை</span>
                )}
                <label className="px-3 py-1.5 bg-blue-600 text-white rounded-lg font-black flex items-center gap-1 cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>{v.insurancePhoto ? 'மாற்று' : 'Upload Insurance'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleCompressedImageUpload(
                        e,
                        (url) => updateVehicleField(v.id, { insurancePhoto: url }),
                        'Insurance'
                      )
                    }
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* 2. FC CARD WITH UPLOAD */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-black text-amber-950 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-amber-600" />
                  FC Details (Fitness Certificate)
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenEdit(v)}
                  className="text-[11px] font-bold text-amber-700 hover:underline"
                >
                  Edit Date / No
                </button>
              </div>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="font-black text-sm text-slate-900">{fcDate || 'தேதி இல்லை'}</div>
                  {v.fcNumber && <div className="text-[10px] font-mono text-slate-500">FC No: {v.fcNumber}</div>}
                </div>
                <div>{getStatusBadge(fcDate)}</div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                {v.fcPhoto ? (
                  <button
                    type="button"
                    onClick={() => setViewingPhoto({ url: v.fcPhoto, title: `${vNo} - FC Certificate` })}
                    className="px-3 py-1.5 bg-amber-50 text-amber-800 rounded-lg font-black flex items-center gap-1 border border-amber-200"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>FC படம் பார்</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">படம் இல்லை</span>
                )}
                <label className="px-3 py-1.5 bg-amber-600 text-white rounded-lg font-black flex items-center gap-1 cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>{v.fcPhoto ? 'மாற்று' : 'Upload FC'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleCompressedImageUpload(e, (url) => updateVehicleField(v.id, { fcPhoto: url }), 'FC')
                    }
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* 3. DRIVING LICENSE WITH UPLOAD */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-black text-emerald-950 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-emerald-600" />
                  Driver & Driving License (DL)
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenEdit(v)}
                  className="text-[11px] font-bold text-emerald-700 hover:underline"
                >
                  Edit
                </button>
              </div>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="font-black text-sm text-slate-900">{dlDate || 'தேதி இல்லை'}</div>
                  <div className="text-[11px] text-slate-500">
                    {v.driverName || 'Driver'} {v.driverPhone ? `• ${v.driverPhone}` : ''}
                  </div>
                </div>
                <div>{getStatusBadge(dlDate)}</div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                {dlPhotoUrl ? (
                  <button
                    type="button"
                    onClick={() => setViewingPhoto({ url: dlPhotoUrl, title: `${vNo} - Driver License` })}
                    className="px-3 py-1.5 bg-emerald-50 text-emerald-800 rounded-lg font-black flex items-center gap-1 border border-emerald-200"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>DL படம் பார்</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">படம் இல்லை</span>
                )}
                <label className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-black flex items-center gap-1 cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>{dlPhotoUrl ? 'மாற்று' : 'Upload DL'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleCompressedImageUpload(
                        e,
                        (url) => updateVehicleField(v.id, { licensePhoto: url, dlPhoto: url }),
                        'ஓட்டுநர் உரிம'
                      )
                    }
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* 4. SERVICE CHARGES & BILL UPLOAD */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-black text-indigo-950 flex items-center gap-1.5">
                    <Wrench className="w-4 h-4 text-indigo-600" />
                    Service Charges ({svcList.length})
                  </span>
                  <span className="text-[10px] font-bold text-indigo-700">
                    மொத்த சர்வீஸ் செலவு: {formatCurrency(svcTotal)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenAddService(v)}
                  className="px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-black flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Service</span>
                </button>
              </div>

              {svcList.length > 0 ? (
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {svcList.map((svc) => (
                    <div
                      key={svc.id}
                      className="p-2.5 bg-indigo-50/50 rounded-xl border border-indigo-100 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-black text-slate-800">{svc.type}</div>
                        <div className="text-[10px] text-slate-500">
                          {formatDate(svc.date)}
                          {svc.kmReading ? ` • ${svc.kmReading} KM` : ''}
                          {svc.nextServiceKm ? ` • Next: ${svc.nextServiceKm} KM` : ''}
                        </div>
                        {svc.notes && <div className="text-[10px] text-slate-600">{svc.notes}</div>}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-black text-indigo-900">{formatCurrency(svc.amount)}</span>
                        {svc.billPhoto && (
                          <button
                            type="button"
                            onClick={() => setViewingPhoto({ url: svc.billPhoto, title: `${vNo} - ${svc.type} Bill` })}
                            className="p-1.5 bg-blue-50 text-blue-700 rounded-lg border border-blue-200"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteServiceEntry(v.id, svc.id)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 text-center py-2">சர்வீஸ் பதிவுகள் இல்லை.</p>
              )}
            </div>
          </div>
        )}

        {/* Modals inside detail view */}
        {renderModals()}
      </div>
    );
  }

  function renderModals() {
    return (
      <>
        {/* ADD / EDIT VEHICLE MODAL */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4">
            <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200 max-h-[92vh] flex flex-col">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
                  <Car className="w-4 h-4 text-amber-600" />
                  <span>{editingVehicle ? 'வண்டி விவரம் திருத்து (Edit Vehicle)' : 'புதிய வண்டி சேர்க்க (Add Vehicle)'}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveVehicle} className="p-4 space-y-3 overflow-y-auto flex-1 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">வண்டி எண் (Reg No) *</label>
                    <input
                      type="text"
                      placeholder="TN 33 AB 1234"
                      value={vehicleNo}
                      onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold text-slate-900 text-sm uppercase"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">பெயர் / வகை</label>
                    <input
                      type="text"
                      placeholder="Van 1 / Bolero / Lorry"
                      value={vehicleName}
                      onChange={(e) => setVehicleName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">ஓட்டுநர் பெயர்</label>
                    <input
                      type="text"
                      placeholder="எ.கா: சுப்பிரமணி"
                      value={driverName}
                      onChange={(e) => setDriverName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">ஓட்டுநர் போன்</label>
                    <input
                      type="tel"
                      placeholder="10 digit number"
                      maxLength={10}
                      value={driverPhone}
                      onChange={(e) => setDriverPhone(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Insurance Policy No</label>
                    <input
                      type="text"
                      placeholder="Policy No"
                      value={insurancePolicyNo}
                      onChange={(e) => setInsurancePolicyNo(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Insurance Expiry</label>
                    <input
                      type="date"
                      value={insuranceExpiryDate}
                      onChange={(e) => setInsuranceExpiryDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">FC Number</label>
                    <input
                      type="text"
                      placeholder="FC No"
                      value={fcNumber}
                      onChange={(e) => setFcNumber(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">FC Expiry</label>
                    <input
                      type="date"
                      value={fcExpiryDate}
                      onChange={(e) => setFcExpiryDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">DL Renewal Date</label>
                  <input
                    type="date"
                    value={licenseExpiryDate}
                    onChange={(e) => setLicenseExpiryDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 py-2.5 border border-slate-200 text-slate-600 rounded-xl font-medium"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="flex-1 py-2.5 bg-amber-600 text-white rounded-xl font-black">
                    {editingVehicle ? 'Update Vehicle' : 'Save Vehicle'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ADD SERVICE CHARGE MODAL */}
        {serviceVehicle && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4">
            <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200 max-h-[90vh] flex flex-col">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-indigo-50">
                <h3 className="font-black text-indigo-950 text-sm flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-indigo-600" />
                  <span>Service Charge — {serviceVehicle.vehicleNo || serviceVehicle.vehicleNumber}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setServiceVehicle(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveServiceEntry} className="p-4 space-y-3 overflow-y-auto flex-1 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Date *</label>
                    <input
                      type="date"
                      value={svcDate}
                      onChange={(e) => setSvcDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Amount (₹) *</label>
                    <input
                      type="number"
                      placeholder="0.00"
                      value={svcAmount}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setSvcAmount(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border-2 border-indigo-300 rounded-xl font-black text-sm"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Service Type *</label>
                  <select
                    value={svcType}
                    onChange={(e) => setSvcType(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                  >
                    {SERVICE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Current KM</label>
                    <input
                      type="number"
                      placeholder="45200"
                      value={svcKm}
                      onChange={(e) => setSvcKm(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Next Service KM</label>
                    <input
                      type="number"
                      placeholder="50200"
                      value={svcNextKm}
                      onChange={(e) => setSvcNextKm(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                    />
                  </div>
                </div>

                <input
                  type="text"
                  placeholder="குறிப்பு / ஒர்க்ஷாப் பெயர்"
                  value={svcNotes}
                  onChange={(e) => setSvcNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                />

                <div className="p-2.5 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                  {svcPhoto ? (
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-emerald-700">✓ பில் படம் இணைக்கப்பட்டது</span>
                      <button
                        type="button"
                        onClick={() => setSvcPhoto('')}
                        className="px-2 py-1 bg-rose-50 text-rose-600 rounded text-[10px] font-bold"
                      >
                        நீக்கு
                      </button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-1.5 cursor-pointer text-indigo-800 font-bold text-[11px] py-1">
                      <Camera className="w-3.5 h-3.5" />
                      <span>சர்வீஸ் பில் போட்டோ அப்லோட்</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleCompressedImageUpload(e, setSvcPhoto, 'சர்வீஸ் பில்')}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {onSaveExpense && (
                  <label className="flex items-center gap-2 p-2 bg-emerald-50 rounded-xl border border-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={svcAddToExpense}
                      onChange={(e) => setSvcAddToExpense(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded"
                    />
                    <span className="text-[11px] font-bold text-emerald-900">Expenses கணக்கிலும் சேர்க்கவும்</span>
                  </label>
                )}

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setServiceVehicle(null)}
                    className="flex-1 py-2.5 border border-slate-200 text-slate-600 rounded-xl font-medium"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl font-black">
                    Save Service
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* FULL PHOTO VIEWER MODAL */}
        {viewingPhoto && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
            <div className="relative max-w-xl w-full max-h-[90vh] flex flex-col items-center">
              <div className="w-full flex items-center justify-between mb-2 text-white">
                <span className="text-xs font-black">{viewingPhoto.title || 'Document Photo'}</span>
                <button
                  type="button"
                  onClick={() => setViewingPhoto(null)}
                  className="p-2 bg-white/20 hover:bg-white/40 text-white rounded-full"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <img
                src={viewingPhoto.url || viewingPhoto}
                alt={viewingPhoto.title || 'Document'}
                className="rounded-2xl max-h-[78vh] w-auto object-contain border border-white/20 shadow-2xl"
              />
              <div className="mt-3 flex items-center gap-3">
                <a
                  href={viewingPhoto.url || viewingPhoto}
                  download={`${(viewingPhoto.title || 'KVK_Vehicle_Doc').replace(/[^a-zA-Z0-9]/g, '_')}.jpg`}
                  className="px-4 py-2 bg-white text-slate-900 rounded-xl text-xs font-black shadow-lg"
                >
                  Download Photo
                </a>
                <button
                  type="button"
                  onClick={() => setViewingPhoto(null)}
                  className="px-4 py-2 bg-white/20 text-white rounded-xl text-xs font-bold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // ==================== VIEW 1: CLEAN VAN NUMBER LIST ====================
  return (
    <div className="space-y-3 pb-8">
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xl">
          {toast}
        </div>
      )}

      {/* TrackoBox GPS Quick Card */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-3.5 shadow-md space-y-2.5 border border-indigo-900/60">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-black text-sm text-white">TrackoBox GPS (KVK Mandi)</h3>
            <p className="text-[11px] text-indigo-300">தினசரி KM தானாக TrackoBox-லிருந்து அப்டேட் ஆகும்</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSyncTrackoBox(false)}
              disabled={syncingGps}
              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl font-black text-xs flex items-center gap-1 shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingGps ? 'animate-spin' : ''}`} />
              <span>{syncingGps ? 'Syncing...' : 'Sync KM'}</span>
            </button>
            <a
              href="https://app.trackobox.com/dashboard"
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-xs flex items-center gap-1 shadow-xs"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Map</span>
            </a>
          </div>
        </div>

        <div className="flex items-center justify-between bg-slate-800/80 px-3 py-2 rounded-xl text-[11px] border border-indigo-900/50">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">User:</span>
            <span className="font-mono font-bold text-white">Suresh Jana Ref</span>
            <button type="button" onClick={() => handleCopy('Suresh Jana Ref', 'Username')} className="text-indigo-300">
              {copiedField === 'Username' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Pass:</span>
            <span className="font-mono font-bold text-amber-300">{showPassword ? '9715422499' : '••••••••'}</span>
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="text-slate-300">
              <Eye className="w-3 h-3" />
            </button>
            <button type="button" onClick={() => handleCopy('9715422499', 'Password')} className="text-indigo-300">
              {copiedField === 'Password' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>
        </div>
      </div>

      {/* Header + Add Van Button */}
      <div className="flex items-center justify-between pt-1">
        <h3 className="font-black text-slate-800 text-sm flex items-center gap-1.5">
          <Car className="w-4 h-4 text-amber-600" />
          <span>மண்டி வாகனங்கள் ({vehicles.length})</span>
        </h3>
        <button
          type="button"
          onClick={handleOpenAdd}
          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black flex items-center gap-1 shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ Add Van</span>
        </button>
      </div>

      {/* Simple Van Number List (Tap to Open) */}
      {vehicles.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-dashed border-slate-300 text-slate-400 space-y-2">
          <Truck className="w-8 h-8 mx-auto text-slate-300" />
          <p className="text-xs font-medium">வாகனங்கள் எதுவும் சேர்க்கப்படவில்லை.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {vehicles.map((v) => {
            const vNo = v.vehicleNo || v.vehicleNumber || 'Vehicle';
            const insDays = getDaysRemaining(v.insuranceExpiryDate || v.insuranceExpiry);
            const fcDays = getDaysRemaining(v.fcExpiryDate || v.fcExpiry);
            const dlDays = getDaysRemaining(v.licenseExpiryDate || v.driverDlExpiry);
            const hasAlert =
              (insDays !== null && insDays <= 30) ||
              (fcDays !== null && fcDays <= 30) ||
              (dlDays !== null && dlDays <= 30);

            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setSelectedVehicleId(v.id);
                  setDetailTab('odometer');
                  setEditingOdo(false);
                }}
                className={`w-full text-left bg-white rounded-2xl p-4 border shadow-xs flex items-center justify-between gap-3 transition-all active:scale-[0.99] ${
                  hasAlert ? 'border-rose-300 bg-rose-50/20' : 'border-slate-200 hover:border-indigo-400'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-xl border border-indigo-100 shrink-0">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono font-black text-base text-slate-900 truncate flex items-center gap-2">
                      <span>{vNo}</span>
                      {v.trackoboxStatus && (
                        <span
                          className={`text-[10px] font-sans font-black px-1.5 py-0.5 rounded ${
                            v.trackoboxStatus.startsWith('RUN')
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {v.trackoboxStatus.split('-')[0].trim()}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 font-medium truncate">
                      {Number(v.todayKm) > 0 ? (
                        <span className="text-blue-700 font-bold">இன்று: {v.todayKm} KM</span>
                      ) : (
                        <span>{v.vehicleName || 'Mandi Vehicle'}</span>
                      )}
                      {Number(v.currentOdometer) > 0 ? ` • Odo: ${Number(v.currentOdometer).toLocaleString('en-IN')} KM` : ''}
                      {v.trackoboxLocation ? ` • ${v.trackoboxLocation}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {hasAlert && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-700 border border-rose-200">
                      Alert
                    </span>
                  )}
                  <ChevronRight className="w-5 h-5 text-slate-400" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {renderModals()}
    </div>
  );
}
