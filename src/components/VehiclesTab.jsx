import React, { useState, useMemo } from 'react';
import {
  Truck,
  Plus,
  Calendar,
  AlertTriangle,
  CheckCircle,
  Clock,
  Phone,
  User,
  ShieldCheck,
  FileText,
  Camera,
  Image,
  Eye,
  Trash2,
  Edit2,
  X,
  ExternalLink,
  Copy,
  Check,
  Share2,
  Car,
  KeyRound,
  ShieldAlert,
  Wrench,
  Fuel,
  ChevronDown,
  ChevronUp,
  Gauge,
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

export default function VehiclesTab({
  vehicles: externalVehicles,
  expenses = [],
  onSaveVehicles,
  onDeleteVehicle,
  onSaveExpense,
}) {
  const [internalVehicles, setInternalVehicles] = useState(() => Storage.getVehicles());
  const vehicles = externalVehicles || internalVehicles;

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [viewingPhoto, setViewingPhoto] = useState(null); // { url, title }
  const [toast, setToast] = useState('');
  const [copiedField, setCopiedField] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [expandedServiceVehId, setExpandedServiceVehId] = useState(null);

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

  // Vehicle Form State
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
  const [status, setStatus] = useState('ACTIVE');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const handleCopy = (text, fieldName) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      showToast(`${fieldName} நகலெடுக்கப்பட்டது!`);
      setTimeout(() => setCopiedField(''), 2500);
    }
  };

  // Helper to calculate days remaining until expiry
  const getDaysRemaining = (dateStr) => {
    if (!dateStr) return null;
    const exp = new Date(dateStr);
    if (isNaN(exp.getTime())) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const target = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate()).getTime();
    return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  };

  const getStatusBadge = (dateStr, label) => {
    const days = getDaysRemaining(dateStr);
    if (days === null) {
      return (
        <span className="text-[10px] text-slate-400 font-medium">தேதி இல்லை</span>
      );
    }
    if (days < 0) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1 animate-pulse">
          <ShieldAlert className="w-3 h-3" />
          <span>{Math.abs(days)} நாட்கள் தாமதம் (காலாவதியானது!)</span>
        </span>
      );
    }
    if (days <= 30) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>இன்னும் {days} நாட்களில் முடிவடைகிறது</span>
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
        <CheckCircle className="w-3 h-3" />
        <span>செல்லுபடியாகும் ({days} நாட்கள்)</span>
      </span>
    );
  };

  // Summary counts & totals (TrackoBox + Service + Diesel)
  const summary = useMemo(() => {
    let alertCount = 0;
    let expiredCount = 0;
    let totalServiceCost = 0;

    vehicles.forEach((v) => {
      const ins = v.insuranceExpiryDate || v.insuranceExpiry;
      const fc = v.fcExpiryDate || v.fcExpiry;
      const dl = v.licenseExpiryDate || v.driverDlExpiry;
      [ins, fc, dl].forEach((d) => {
        const days = getDaysRemaining(d);
        if (days !== null) {
          if (days < 0) expiredCount++;
          else if (days <= 30) alertCount++;
        }
      });
      (v.serviceHistory || []).forEach((s) => {
        totalServiceCost += Number(s.amount) || 0;
      });
    });

    const totalDieselCost = (expenses || [])
      .filter((e) => e.category === 'diesel')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    return {
      total: vehicles.length,
      alertCount,
      expiredCount,
      totalServiceCost,
      totalDieselCost,
    };
  }, [vehicles, expenses]);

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
    setStatus('ACTIVE');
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
    setStatus(v.status || 'ACTIVE');
    setIsModalOpen(true);
  };

  // Generic Image Upload & Compression Handler (works for DL, Insurance, FC, Service Bill)
  const handleCompressedImageUpload = (e, setter, label) => {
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
        setter(compressedBase64);
        showToast(`${label} புகைப்படம் சேர்க்கப்பட்டது!`);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveVehicle = (e) => {
    e.preventDefault();
    if (!vehicleNo.trim()) {
      showToast('வண்டி எண் (Vehicle Number) கட்டாயம்!');
      return;
    }

    const cleanNo = vehicleNo.trim().toUpperCase();
    const payload = {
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
      notes: notes.trim(),
      status,
      updatedAt: new Date().toISOString(),
      createdAt: editingVehicle ? editingVehicle.createdAt : new Date().toISOString(),
    };

    let updated;
    if (editingVehicle) {
      updated = vehicles.map((v) => (v.id === editingVehicle.id ? payload : v));
    } else {
      updated = [payload, ...vehicles];
    }

    if (onSaveVehicles) {
      onSaveVehicles(updated);
    } else {
      setInternalVehicles(updated);
      Storage.saveVehicles(updated);
    }

    setIsModalOpen(false);
    showToast(editingVehicle ? 'வண்டி விவரம் திருத்தப்பட்டது!' : 'புதிய வண்டி சேர்க்கப்பட்டது!');
  };

  // Service Entry Handlers
  const handleOpenAddService = (v) => {
    setServiceVehicle(v);
    setSvcDate(new Date().toISOString().split('T')[0]);
    setSvcType('General Service');
    setSvcAmount('');
    setSvcKm('');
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

    if (onSaveVehicles) {
      onSaveVehicles(updated);
    } else {
      setInternalVehicles(updated);
      Storage.saveVehicles(updated);
    }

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

    setExpandedServiceVehId(serviceVehicle.id);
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
    if (onSaveVehicles) {
      onSaveVehicles(updated);
    } else {
      setInternalVehicles(updated);
      Storage.saveVehicles(updated);
    }
    showToast('சர்வீஸ் பதிவு நீக்கப்பட்டது.');
  };

  const handleDeleteClick = (v) => {
    if (confirm(`வண்டி "${v.vehicleName} (${v.vehicleNo})"-ஐ நீக்க வேண்டுமா?`)) {
      if (onDeleteVehicle) {
        onDeleteVehicle(v.id);
      } else {
        const updated = Storage.deleteVehicle(v.id);
        setInternalVehicles(updated);
      }
      showToast('வண்டி நீக்கப்பட்டது.');
    }
  };

  const handleShareWhatsAppVehicle = (v) => {
    const text =
      `🚚 *KVK THANIYA MANDI - VEHICLE DETAILS*\n\n` +
      `🚛 *Vehicle:* ${v.vehicleName} (${v.vehicleNo})\n` +
      `👤 *Driver:* ${v.driverName || 'N/A'} (📞 ${v.driverPhone || 'N/A'})\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🛡️ *Insurance Expiry:* ${v.insuranceExpiryDate || 'Not specified'}\n` +
      `📋 *FC Expiry:* ${v.fcExpiryDate || 'Not specified'}\n` +
      `🪪 *License Renewal:* ${v.licenseExpiryDate || 'Not specified'}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `Sent from KVK Billing App.`;
    openDirectWhatsApp(v.driverPhone || '', text);
  };

  return (
    <div className="space-y-3 pb-8">
      {/* Toast */}
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xl animate-in fade-in">
          {toast}
        </div>
      )}

      {/* 🛰️ 1. TRACKOBOX GPS LIVE TRACKING CARD */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-4 shadow-md space-y-3 border border-indigo-900/60">
        <div className="flex items-center justify-between border-b border-indigo-900/80 pb-2.5">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-600/30 rounded-xl border border-indigo-500/40 text-indigo-400">
              <Truck className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <h3 className="font-black text-sm text-white flex items-center gap-1.5">
                <span>TrackoBox GPS Live Tracking</span>
              </h3>
              <p className="text-[11px] text-indigo-300 font-medium">KVK Dhanya Mandi GPS Portal</p>
            </div>
          </div>

          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {vehicles.length} Vehicles
          </span>
        </div>

        {/* TrackoBox-style Summary Metrics Strip */}
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="bg-slate-800/80 border border-slate-700/80 p-2 rounded-xl">
            <span className="text-[10px] text-amber-300 font-bold block">
              சர்வீஸ் செலவு
            </span>
            <span className="text-sm font-black text-white mt-0.5 block">
              {formatCurrency(summary.totalServiceCost)}
            </span>
          </div>

          <div className="bg-slate-800/80 border border-slate-700/80 p-2 rounded-xl">
            <span className="text-[10px] text-cyan-300 font-bold block">
              டீசல் செலவு
            </span>
            <span className="text-sm font-black text-white mt-0.5 block">
              {formatCurrency(summary.totalDieselCost)}
            </span>
          </div>

          <div className="bg-slate-800/80 border border-slate-700/80 p-2 rounded-xl">
            <span className="text-[10px] text-rose-300 font-bold block">
              ஆவண அலெர்ட்
            </span>
            <span className="text-sm font-black text-white mt-0.5 block">
              {summary.expiredCount + summary.alertCount}
            </span>
          </div>
        </div>

        {/* Saved Credentials Box */}
        <div className="p-3 bg-slate-800/90 rounded-xl border border-indigo-900/60 space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-semibold text-slate-400">Username:</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-bold text-white bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700">
                Suresh Jana Ref
              </span>
              <button
                type="button"
                onClick={() => handleCopy('Suresh Jana Ref', 'Username')}
                className="p-1 bg-indigo-600/30 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded transition-all"
                title="Copy Username"
              >
                {copiedField === 'Username' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-slate-300">
            <span className="font-semibold text-slate-400">Password:</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-bold text-amber-300 bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700">
                {showPassword ? '9715422499' : '••••••••••'}
              </span>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="p-1 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded"
                title={showPassword ? 'Hide Password' : 'Show Password'}
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleCopy('9715422499', 'Password')}
                className="p-1 bg-indigo-600/30 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded transition-all"
                title="Copy Password"
              >
                {copiedField === 'Password' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Open TrackoBox Portal Button */}
        <a
          href="https://app.trackobox.com/dashboard"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-black text-xs flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95"
        >
          <ExternalLink className="w-4 h-4" />
          <span>OPEN TRACKOBOX DASHBOARD (நேரலை GPS)</span>
        </a>
      </div>

      {/* Top Header & Add Vehicle Button */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <h3 className="font-black text-slate-800 text-sm flex items-center gap-1.5">
            <Car className="w-4 h-4 text-amber-600" />
            <span>வாகனங்கள் & ஓட்டுநர் விவரம் ({vehicles.length})</span>
          </h3>
          <p className="text-[11px] text-slate-400">Insurance, FC & Driving License Reminders</p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black flex items-center gap-1 shadow-xs transition-all active:scale-95"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ Add Vehicle</span>
        </button>
      </div>

      {/* 2. VEHICLES LIST */}
      {vehicles.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-dashed border-slate-300 text-slate-400 space-y-2">
          <Truck className="w-8 h-8 mx-auto text-slate-300" />
          <p className="text-xs font-medium">வாகனங்கள் எதுவும் சேர்க்கப்படவில்லை.</p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="px-3 py-1.5 bg-amber-600 text-white text-xs font-bold rounded-xl"
          >
            + Add First Vehicle
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {vehicles.map((v) => {
            const vNo = v.vehicleNo || v.vehicleNumber || 'Vehicle';
            const insDate = v.insuranceExpiryDate || v.insuranceExpiry || '';
            const fcDate = v.fcExpiryDate || v.fcExpiry || '';
            const dlDate = v.licenseExpiryDate || v.driverDlExpiry || '';
            const dlPhotoUrl = v.licensePhoto || v.dlPhoto || '';
            const insDays = getDaysRemaining(insDate);
            const fcDays = getDaysRemaining(fcDate);
            const dlDays = getDaysRemaining(dlDate);
            const hasUrgentAlert =
              (insDays !== null && insDays <= 30) ||
              (fcDays !== null && fcDays <= 30) ||
              (dlDays !== null && dlDays <= 30);

            const svcList = v.serviceHistory || [];
            const svcTotal = svcList.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
            const vehDieselTotal = (expenses || [])
              .filter(
                (e) =>
                  e.category === 'diesel' &&
                  (e.paidTo || '').toLowerCase().includes(vNo.toLowerCase())
              )
              .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
            const isSvcExpanded = expandedServiceVehId === v.id;

            return (
              <div
                key={v.id}
                className={`bg-white rounded-2xl p-4 border shadow-xs space-y-3 transition-all ${
                  hasUrgentAlert ? 'border-amber-400 ring-1 ring-amber-300/50' : 'border-slate-200'
                }`}
              >
                {/* Vehicle Header */}
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-black text-slate-900 text-base bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
                        {vNo}
                      </span>
                      <span className="font-bold text-slate-700 text-sm">{v.vehicleName}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        {v.vehicleType || 'Van'}
                      </span>
                    </div>

                    {/* Driver details */}
                    <div className="text-xs text-slate-500 flex items-center gap-2 mt-1.5 flex-wrap">
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <User className="w-3.5 h-3.5 text-blue-600" />
                        {v.driverName || 'Driver Not Set'}
                      </span>
                      {v.driverPhone && (
                        <a
                          href={`tel:${v.driverPhone}`}
                          className="flex items-center gap-1 font-bold text-emerald-700 hover:underline"
                        >
                          <Phone className="w-3 h-3 text-emerald-600" />
                          {v.driverPhone}
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleShareWhatsAppVehicle(v)}
                      className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg border border-slate-200 transition-all active:scale-95"
                      title="Share details on WhatsApp"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(v)}
                      className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg border border-slate-200 transition-all active:scale-95"
                      title="Edit Vehicle"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteClick(v)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg border border-slate-200 transition-all active:scale-95"
                      title="Delete Vehicle"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Expiry & Document Photo Cards: Insurance, FC, Driving License */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  {/* Insurance */}
                  <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between text-slate-600 font-bold text-[11px]">
                      <span className="flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                        Insurance (காப்பீடு):
                      </span>
                      {v.insurancePhoto && (
                        <button
                          type="button"
                          onClick={() => setViewingPhoto({ url: v.insurancePhoto, title: `${vNo} - Insurance` })}
                          className="text-[10px] font-black text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded flex items-center gap-0.5"
                        >
                          <Eye className="w-3 h-3" /> படம்
                        </button>
                      )}
                    </div>
                    <div className="font-extrabold text-slate-900 text-xs">
                      {insDate || 'தேதி இல்லை'}
                    </div>
                    {v.insurancePolicyNo && (
                      <div className="text-[10px] text-slate-500 font-mono truncate">
                        Policy: {v.insurancePolicyNo}
                      </div>
                    )}
                    <div>{getStatusBadge(insDate, 'Insurance')}</div>
                  </div>

                  {/* FC (Fitness Certificate) */}
                  <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between text-slate-600 font-bold text-[11px]">
                      <span className="flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-amber-600" />
                        FC (Fitness Cert):
                      </span>
                      {v.fcPhoto && (
                        <button
                          type="button"
                          onClick={() => setViewingPhoto({ url: v.fcPhoto, title: `${vNo} - FC Certificate` })}
                          className="text-[10px] font-black text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded flex items-center gap-0.5"
                        >
                          <Eye className="w-3 h-3" /> படம்
                        </button>
                      )}
                    </div>
                    <div className="font-extrabold text-slate-900 text-xs">
                      {fcDate || 'தேதி இல்லை'}
                    </div>
                    {v.fcNumber && (
                      <div className="text-[10px] text-slate-500 font-mono truncate">
                        FC No: {v.fcNumber}
                      </div>
                    )}
                    <div>{getStatusBadge(fcDate, 'FC')}</div>
                  </div>

                  {/* Driving License */}
                  <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between text-slate-600 font-bold text-[11px]">
                      <span className="flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-emerald-600" />
                        License Renewal:
                      </span>
                      {dlPhotoUrl && (
                        <button
                          type="button"
                          onClick={() => setViewingPhoto({ url: dlPhotoUrl, title: `${vNo} - Driver License` })}
                          className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded flex items-center gap-0.5"
                        >
                          <Eye className="w-3 h-3" /> படம்
                        </button>
                      )}
                    </div>
                    <div className="font-extrabold text-slate-900 text-xs">
                      {dlDate || 'தேதி இல்லை'}
                    </div>
                    <div>{getStatusBadge(dlDate, 'License')}</div>
                  </div>
                </div>

                {/* Service Charge & Diesel Summary + Actions */}
                <div className="p-2.5 bg-indigo-50/60 rounded-xl border border-indigo-200/80 space-y-2 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 font-bold text-slate-700">
                        <Wrench className="w-3.5 h-3.5 text-indigo-600" />
                        சர்வீஸ் ({svcList.length}): <span className="text-indigo-900 font-black">{formatCurrency(svcTotal)}</span>
                      </span>
                      <span className="flex items-center gap-1 font-bold text-slate-700">
                        <Fuel className="w-3.5 h-3.5 text-amber-600" />
                        டீசல்: <span className="text-amber-900 font-black">{formatCurrency(vehDieselTotal)}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenAddService(v)}
                        className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-black flex items-center gap-1 shadow-2xs active:scale-95"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Service Charge</span>
                      </button>
                      {svcList.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setExpandedServiceVehId(isSvcExpanded ? null : v.id)}
                          className="px-2 py-1 bg-white border border-indigo-200 text-indigo-700 rounded-lg text-[11px] font-bold flex items-center gap-0.5"
                        >
                          <span>{isSvcExpanded ? 'Hide' : 'History'}</span>
                          {isSvcExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded Service History List */}
                  {isSvcExpanded && svcList.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-indigo-200/60 max-h-60 overflow-y-auto">
                      {svcList.map((svc) => (
                        <div
                          key={svc.id}
                          className="bg-white p-2 rounded-lg border border-indigo-100 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <div className="font-black text-slate-800 flex items-center gap-1.5 flex-wrap">
                              <span>{svc.type}</span>
                              <span className="text-[10px] font-normal text-slate-400">
                                ({formatDate(svc.date)})
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 flex items-center gap-2 flex-wrap">
                              {svc.kmReading && <span>KM: {svc.kmReading}</span>}
                              {svc.nextServiceKm && <span className="text-indigo-700 font-bold">Next: {svc.nextServiceKm} KM</span>}
                              {svc.notes && <span>• {svc.notes}</span>}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-black text-indigo-900">{formatCurrency(svc.amount)}</span>
                            {svc.billPhoto && (
                              <button
                                type="button"
                                onClick={() => setViewingPhoto({ url: svc.billPhoto, title: `${vNo} - ${svc.type} Bill` })}
                                className="p-1 bg-blue-50 text-blue-700 rounded border border-blue-200"
                                title="View Service Bill"
                              >
                                <Eye className="w-3 h-3" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteServiceEntry(v.id, svc.id)}
                              className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                              title="Delete"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. ADD / EDIT VEHICLE MODAL */}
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

            <form onSubmit={handleSaveVehicle} className="p-4 space-y-3.5 overflow-y-auto flex-1 text-xs">
              {/* Vehicle No & Nickname */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    வண்டி எண் (Reg No) *
                  </label>
                  <input
                    type="text"
                    placeholder="TN 33 AB 1234"
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 uppercase"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    பெயர் / வகை (Nickname)
                  </label>
                  <input
                    type="text"
                    placeholder="Van 1 / Bolero / Lorry"
                    value={vehicleName}
                    onChange={(e) => setVehicleName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Driver Details */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    ஓட்டுநர் பெயர் (Driver Name)
                  </label>
                  <input
                    type="text"
                    placeholder="எ.கா: சுப்பிரமணி"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    ஓட்டுநர் போன் எண் (Phone)
                  </label>
                  <input
                    type="tel"
                    placeholder="10 digit number"
                    maxLength={10}
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Insurance Details + Photo Upload */}
              <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-200 space-y-2">
                <span className="text-[11px] font-black text-blue-900 uppercase flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                  Insurance விவரம் & ஆவணம் (Insurance Detail & Photo)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">
                      Policy No / Company
                    </label>
                    <input
                      type="text"
                      placeholder="Policy No"
                      value={insurancePolicyNo}
                      onChange={(e) => setInsurancePolicyNo(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">
                      Insurance Expiry Date
                    </label>
                    <input
                      type="date"
                      value={insuranceExpiryDate}
                      onChange={(e) => setInsuranceExpiryDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                    />
                  </div>
                </div>
                {insurancePhoto ? (
                  <div className="flex items-center justify-between bg-white p-2 rounded-lg border border-blue-200">
                    <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> Insurance படம் இணைக்கப்பட்டது
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewingPhoto({ url: insurancePhoto, title: 'Insurance Policy' })}
                        className="px-2 py-1 bg-blue-50 text-blue-700 rounded text-[10px] font-bold"
                      >
                        பார்
                      </button>
                      <button
                        type="button"
                        onClick={() => setInsurancePhoto('')}
                        className="px-2 py-1 bg-rose-50 text-rose-600 rounded text-[10px] font-bold"
                      >
                        நீக்கு
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="py-2 px-3 bg-white border border-dashed border-blue-300 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer hover:bg-blue-50 text-blue-800 font-bold text-[11px]">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Insurance ஆவணம் / போட்டோ அப்லோட் செய்யவும்</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleCompressedImageUpload(e, setInsurancePhoto, 'Insurance')}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* FC Details + Photo Upload */}
              <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-200 space-y-2">
                <span className="text-[11px] font-black text-amber-900 uppercase flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-amber-600" />
                  FC விவரம் & ஆவணம் (FC Detail & Photo)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">
                      FC Number
                    </label>
                    <input
                      type="text"
                      placeholder="FC No"
                      value={fcNumber}
                      onChange={(e) => setFcNumber(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">
                      FC Expiry Date
                    </label>
                    <input
                      type="date"
                      value={fcExpiryDate}
                      onChange={(e) => setFcExpiryDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                    />
                  </div>
                </div>
                {fcPhoto ? (
                  <div className="flex items-center justify-between bg-white p-2 rounded-lg border border-amber-200">
                    <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> FC படம் இணைக்கப்பட்டது
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewingPhoto({ url: fcPhoto, title: 'FC Certificate' })}
                        className="px-2 py-1 bg-amber-50 text-amber-800 rounded text-[10px] font-bold"
                      >
                        பார்
                      </button>
                      <button
                        type="button"
                        onClick={() => setFcPhoto('')}
                        className="px-2 py-1 bg-rose-50 text-rose-600 rounded text-[10px] font-bold"
                      >
                        நீக்கு
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="py-2 px-3 bg-white border border-dashed border-amber-300 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer hover:bg-amber-50 text-amber-900 font-bold text-[11px]">
                    <Camera className="w-3.5 h-3.5" />
                    <span>FC ஆவணம் / போட்டோ அப்லோட் செய்யவும்</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleCompressedImageUpload(e, setFcPhoto, 'FC')}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* Driving License Renewal Date */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  ஓட்டுநர் உரிமம் புதுப்பிக்கும் தேதி (DL Renewal Date)
                </label>
                <input
                  type="date"
                  value={licenseExpiryDate}
                  onChange={(e) => setLicenseExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Driving License Photo Upload */}
              <div className="p-3 bg-slate-50 rounded-xl border border-dashed border-slate-300 space-y-2">
                <label className="block text-[11px] font-bold text-slate-700 uppercase">
                  ஓட்டுநர் உரிமம் புகைப்படம் (Driving License Photo)
                </label>

                {licensePhoto ? (
                  <div className="space-y-2">
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 max-h-40 bg-slate-900 flex items-center justify-center">
                      <img src={licensePhoto} alt="License Preview" className="max-h-40 object-contain" />
                      <button
                        type="button"
                        onClick={() => setLicensePhoto('')}
                        className="absolute top-2 right-2 p-1.5 bg-rose-600 text-white rounded-full shadow-md"
                        title="Remove Photo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <label className="py-1.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-50">
                      <Camera className="w-3.5 h-3.5 text-blue-600" />
                      <span>படத்தை மாற்றுக (Change Photo)</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleCompressedImageUpload(e, setLicensePhoto, 'ஓட்டுநர் உரிம')}
                        className="hidden"
                      />
                    </label>
                  </div>
                ) : (
                  <label className="py-4 border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-50 rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer text-center transition-all">
                    <Camera className="w-6 h-6 text-blue-600" />
                    <span className="font-bold text-blue-900 text-xs">போட்டோ எடுக்க அல்லது அப்லோட் செய்ய அழுத்தவும்</span>
                    <span className="text-[10px] text-slate-400">Take Camera Photo or Select Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleCompressedImageUpload(e, setLicensePhoto, 'ஓட்டுநர் உரிம')}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  குறிப்புகள் (Notes)
                </label>
                <input
                  type="text"
                  placeholder="எ.கா: Fastag / Toll pass / Spare tyre details"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-800 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 border border-slate-200 text-slate-600 rounded-xl font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-black shadow-xs"
                >
                  {editingVehicle ? 'Update Vehicle' : 'Save Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. ADD SERVICE CHARGE MODAL */}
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
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    தேதி (Date) *
                  </label>
                  <input
                    type="date"
                    value={svcDate}
                    onChange={(e) => setSvcDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-800"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    தொகை (Amount ₹) *
                  </label>
                  <input
                    type="number"
                    placeholder="0.00"
                    value={svcAmount}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setSvcAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border-2 border-indigo-300 focus:border-indigo-600 rounded-xl font-black text-sm text-slate-900 focus:outline-none"
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  சர்வீஸ் வகை (Service Type) *
                </label>
                <select
                  value={svcType}
                  onChange={(e) => setSvcType(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-800"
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
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    தற்போதைய KM (Current KM)
                  </label>
                  <input
                    type="number"
                    placeholder="எ.கா: 45200"
                    value={svcKm}
                    onChange={(e) => setSvcKm(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    அடுத்த சர்வீஸ் KM (Next KM)
                  </label>
                  <input
                    type="number"
                    placeholder="எ.கா: 50200"
                    value={svcNextKm}
                    onChange={(e) => setSvcNextKm(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  குறிப்பு / ஒர்க்ஷாப் பெயர் (Notes)
                </label>
                <input
                  type="text"
                  placeholder="எ.கா: Erode Lorry Workshop - Oil & Filter"
                  value={svcNotes}
                  onChange={(e) => setSvcNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-800"
                />
              </div>

              {/* Service Bill Photo Upload */}
              <div className="p-2.5 bg-slate-50 rounded-xl border border-dashed border-slate-300 space-y-2">
                <label className="block text-[11px] font-bold text-slate-700 uppercase">
                  சர்வீஸ் பில் போட்டோ (Service Bill Photo)
                </label>
                {svcPhoto ? (
                  <div className="flex items-center justify-between bg-white p-2 rounded-lg border border-indigo-200">
                    <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> பில் படம் இணைக்கப்பட்டது
                    </span>
                    <button
                      type="button"
                      onClick={() => setSvcPhoto('')}
                      className="px-2 py-1 bg-rose-50 text-rose-600 rounded text-[10px] font-bold"
                    >
                      நீக்கு
                    </button>
                  </div>
                ) : (
                  <label className="py-2 px-3 bg-white border border-dashed border-indigo-300 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer hover:bg-indigo-50 text-indigo-800 font-bold text-[11px]">
                    <Camera className="w-3.5 h-3.5" />
                    <span>சர்வீஸ் பில் போட்டோ எடுக்க / அப்லோட்</span>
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
                <label className="flex items-center gap-2 p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={svcAddToExpense}
                    onChange={(e) => setSvcAddToExpense(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <span className="text-[11px] font-bold text-emerald-900">
                    மண்டி செலவு கணக்கிலும் (Expenses Tab) தானாக சேர்க்கவும்
                  </span>
                </label>
              )}

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setServiceVehicle(null)}
                  className="flex-1 py-2.5 border border-slate-200 text-slate-600 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black shadow-xs"
                >
                  Save Service
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. FULL PHOTO VIEWER MODAL */}
      {viewingPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in">
          <div className="relative max-w-xl w-full max-h-[90vh] flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-2 text-white">
              <span className="text-xs font-black">{viewingPhoto.title || 'Document Photo'}</span>
              <button
                type="button"
                onClick={() => setViewingPhoto(null)}
                className="p-2 bg-white/20 hover:bg-white/40 text-white rounded-full transition-all"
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
    </div>
  );
}
