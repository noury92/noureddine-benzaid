import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  DoorOpen, 
  ClipboardCheck, 
  AlertTriangle, 
  Users, 
  LogOut, 
  Plus, 
  QrCode, 
  Edit2, 
  CheckCircle2,
  Calendar,
  BrainCircuit,
  ChevronRight,
  Search,
  Menu,
  X,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import Markdown from 'react-markdown';
import { cn, User, Room, InventoryItem, Check, Report, Stay } from './types';
import { analyzeWorkerPerformance } from './services/geminiService';

// --- Components ---

const Button = ({ className, variant = 'primary', ...props }: any) => {
  const variants = {
    primary: 'bg-emerald-600 text-white hover:bg-emerald-700',
    secondary: 'bg-slate-100 text-slate-900 hover:bg-slate-200',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
    outline: 'border border-slate-200 text-slate-600 hover:bg-slate-50',
  };
  return (
    <button 
      className={cn('px-4 py-2 rounded-lg font-medium transition-all active:scale-95 disabled:opacity-50', variants[variant as keyof typeof variants], className)} 
      {...props} 
    />
  );
};

const Input = ({ className, ...props }: any) => (
  <input 
    className={cn('w-full px-4 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all', className)} 
    {...props} 
  />
);

const Card = ({ children, className }: any) => (
  <div className={cn('bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden', className)}>
    {children}
  </div>
);

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState('dashboard');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [checks, setChecks] = useState<Check[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [stays, setStays] = useState<Stay[]>([]);
  const [loading, setLoading] = useState(false);
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [error, setError] = useState('');

  // Admin State
  const [aiReport, setAiReport] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showQR, setShowQR] = useState<Room | null>(null);

  // Reception State
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [notes, setNotes] = useState('');

  // Room State
  const [reportMsg, setReportMsg] = useState('');
  const [stayDates, setStayDates] = useState({ entry: '', exit: '' });
  const [guestDetails, setGuestDetails] = useState({ name: '', profession: '', company: '' });
  const [newItemName, setNewItemName] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setDeferredPrompt(null);
    }
  };

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [roomsRes, checksRes, reportsRes, staysRes, usersRes] = await Promise.all([
        fetch('/api/rooms').then(r => r.json()),
        fetch('/api/checks').then(r => r.json()),
        fetch('/api/reports').then(r => r.json()),
        fetch('/api/stays').then(r => r.json()),
        fetch('/api/users').then(r => r.json()),
      ]);
      setRooms(roomsRes);
      setChecks(checksRes);
      setReports(reportsRes);
      setStays(staysRes);
      setUsers(usersRes);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginData),
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        if (data.user.role === 'admin') setView('dashboard');
        else if (data.user.role === 'reception') setView('rooms');
        else setView('room-panel');
      } else {
        setError(data.message);
      }
    } catch (e) {
      setError('فشل الاتصال بالخادم');
    }
  };

  const handleAddRoom = async () => {
    const name = prompt('أدخل اسم الغرفة الجديدة:');
    if (!name) return;
    const res = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (res.ok) fetchData();
  };

  const handleUpdateRoom = async (id: number, oldName: string) => {
    const name = prompt('تعديل اسم الغرفة:', oldName);
    if (!name || name === oldName) return;
    const res = await fetch(`/api/rooms/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (res.ok) fetchData();
  };

  const startCheck = async (room: Room) => {
    setSelectedRoom(room);
    const res = await fetch(`/api/inventory/${room.id}`);
    const data = await res.json();
    setInventory(data.map((item: any) => ({ ...item, status: item.status || 'intact' })));
    setView('check-room');
  };

  const submitCheck = async () => {
    if (!user || !selectedRoom) return;
    const res = await fetch('/api/checks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room_id: selectedRoom.id,
        receptionist_id: user.id,
        notes,
        items: inventory,
      }),
    });
    if (res.ok) {
      fetchData();
      setView('rooms');
      setSelectedRoom(null);
      setNotes('');
    }
  };

  const submitReport = async () => {
    if (!user || !user.room_id) return;
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room_id: user.room_id,
        user_id: user.id,
        message: reportMsg,
      }),
    });
    if (res.ok) {
      setReportMsg('');
      alert('تم إرسال البلاغ بنجاح');
      fetchData();
    }
  };

  const submitStay = async () => {
    if (!user) return;
    const targetRoomId = user.role === 'room' ? user.room_id : selectedRoom?.id;
    if (!targetRoomId) return;

    const res = await fetch('/api/stays', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room_id: targetRoomId,
        user_id: user.role === 'room' ? user.id : null,
        guest_name: guestDetails.name,
        guest_profession: guestDetails.profession,
        guest_company: guestDetails.company,
        entry_date: stayDates.entry,
        exit_date: stayDates.exit,
      }),
    });
    if (res.ok) {
      alert('تم تحديث بيانات الإقامة');
      setGuestDetails({ name: '', profession: '', company: '' });
      setStayDates({ entry: '', exit: '' });
      fetchData();
    }
  };

  const handleAddItem = async () => {
    const targetRoomId = user?.role === 'room' ? user.room_id : selectedRoom?.id;
    if (!targetRoomId || !newItemName) return;

    const res = await fetch(`/api/inventory/${targetRoomId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item_name: newItemName }),
    });
    if (res.ok) {
      setNewItemName('');
      const invRes = await fetch(`/api/inventory/${targetRoomId}`);
      const data = await invRes.json();
      setInventory(data);
    }
  };

  const generateAIReport = async () => {
    setIsAnalyzing(true);
    const report = await analyzeWorkerPerformance(checks, reports);
    setAiReport(report || '');
    setIsAnalyzing(false);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans" dir="rtl">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <Card className="p-8">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <DoorOpen size={32} />
              </div>
              <h1 className="text-2xl font-bold text-slate-900">محطة مدربة</h1>
              <p className="text-slate-500">نظام إدارة الغرف والمتابعة</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">اسم المستخدم</label>
                <Input 
                  value={loginData.username}
                  onChange={(e: any) => setLoginData({ ...loginData, username: e.target.value })}
                  placeholder="أدخل اسم المستخدم"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">كلمة المرور</label>
                <Input 
                  type="password"
                  value={loginData.password}
                  onChange={(e: any) => setLoginData({ ...loginData, password: e.target.value })}
                  placeholder="••••••••"
                  required
                />
              </div>
              {error && <p className="text-rose-600 text-sm text-center">{error}</p>}
              <Button type="submit" className="w-full py-3 text-lg">دخول</Button>
            </form>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans" dir="rtl">
      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-slate-200 z-40 flex items-center justify-between px-4">
        <button onClick={() => setIsMobileMenuOpen(true)} className="p-2 text-slate-600">
          <Menu size={24} />
        </button>
        <div className="flex items-center gap-2 text-emerald-600 font-bold">
          <DoorOpen size={20} />
          <span>مدربة</span>
        </div>
        <div className="w-10" /> {/* Spacer */}
      </div>

      {/* Sidebar / Mobile Menu Overlay */}
      <AnimatePresence>
        {(isMobileMenuOpen || window.innerWidth >= 768) && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 md:hidden"
            />
            <motion.aside 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className={cn(
                "fixed md:static inset-y-0 right-0 w-72 bg-white border-l border-slate-200 flex flex-col z-50 md:z-auto transition-transform md:translate-x-0",
                !isMobileMenuOpen && "hidden md:flex"
              )}
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3 text-emerald-600">
                  <DoorOpen size={24} />
                  <span className="font-bold text-lg">مدربة</span>
                </div>
                <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden p-2 text-slate-400">
                  <X size={20} />
                </button>
              </div>
              
              <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                {user.role === 'admin' && (
                  <>
                    <NavItem active={view === 'dashboard'} onClick={() => { setView('dashboard'); setIsMobileMenuOpen(false); }} icon={<LayoutDashboard size={20} />} label="لوحة التحكم" />
                    <NavItem active={view === 'rooms'} onClick={() => { setView('rooms'); setIsMobileMenuOpen(false); }} icon={<DoorOpen size={20} />} label="الغرف" />
              <NavItem active={view === 'checks'} onClick={() => { setView('checks'); setIsMobileMenuOpen(false); }} icon={<ClipboardCheck size={20} />} label="عمليات الفحص" />
              <NavItem active={view === 'stays'} onClick={() => { setView('stays'); setIsMobileMenuOpen(false); }} icon={<Users size={20} />} label="سجل الإقامة" />
              <NavItem active={view === 'reports'} onClick={() => { setView('reports'); setIsMobileMenuOpen(false); }} icon={<AlertTriangle size={20} />} label="البلاغات" />
                    <NavItem active={view === 'users'} onClick={() => { setView('users'); setIsMobileMenuOpen(false); }} icon={<Users size={20} />} label="إدارة المستخدمين" />
                    <NavItem active={view === 'ai-analysis'} onClick={() => { setView('ai-analysis'); setIsMobileMenuOpen(false); }} icon={<BrainCircuit size={20} />} label="تحليل الذكاء الاصطناعي" />
                  </>
                )}
                {user.role === 'reception' && (
                  <>
                    <NavItem active={view === 'rooms'} onClick={() => { setView('rooms'); setIsMobileMenuOpen(false); }} icon={<DoorOpen size={20} />} label="الغرف للفحص" />
                    <NavItem active={view === 'stays'} onClick={() => { setView('stays'); setIsMobileMenuOpen(false); }} icon={<Users size={20} />} label="سجل الإقامة" />
                    <NavItem active={view === 'reports'} onClick={() => { setView('reports'); setIsMobileMenuOpen(false); }} icon={<AlertTriangle size={20} />} label="البلاغات" />
                  </>
                )}
                {user.role === 'room' && (
                  <>
                    <NavItem active={view === 'room-panel'} onClick={() => { setView('room-panel'); setIsMobileMenuOpen(false); }} icon={<LayoutDashboard size={20} />} label="غرفتي" />
                  </>
                )}

                {deferredPrompt && (
                  <button 
                    onClick={handleInstall}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-emerald-600 text-white shadow-lg shadow-emerald-200 mt-4"
                  >
                    <Download size={20} />
                    <span className="font-bold">تثبيت التطبيق</span>
                  </button>
                )}
              </nav>

              <div className="p-4 border-t border-slate-100">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 mb-4">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                    {user.full_name[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{user.full_name}</p>
                    <p className="text-xs text-slate-500 capitalize">{user.role}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setUser(null)}
                  className="w-full flex items-center gap-3 px-4 py-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                >
                  <LogOut size={20} />
                  <span className="font-medium">تسجيل الخروج</span>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden pt-16 md:pt-0">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0">
          <h2 className="text-xl font-bold text-slate-900">
            {view === 'dashboard' && 'لوحة التحكم'}
            {view === 'rooms' && 'إدارة الغرف'}
            {view === 'checks' && 'سجل عمليات الفحص'}
            {view === 'stays' && 'سجل الإقامة'}
            {view === 'reports' && 'البلاغات والشكاوى'}
            {view === 'ai-analysis' && 'التحليل الذكي'}
            {view === 'users' && 'إدارة المستخدمين'}
            {view === 'room-panel' && 'لوحة تحكم الغرفة'}
            {view === 'check-room' && `فحص ${selectedRoom?.name}`}
          </h2>
          <div className="flex items-center gap-4">
            <div className="relative hidden sm:block">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text" 
                placeholder="بحث..." 
                className="bg-slate-100 border-none rounded-full py-2 pr-10 pl-4 text-sm focus:ring-2 focus:ring-emerald-500/20 w-64"
              />
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            {view === 'dashboard' && (
              <motion.div key="dashboard" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <StatCard icon={<DoorOpen className="text-blue-600" />} label="إجمالي الغرف" value={rooms.length} />
                  <StatCard icon={<ClipboardCheck className="text-emerald-600" />} label="فحوصات اليوم" value={checks.filter(c => new Date(c.timestamp).toDateString() === new Date().toDateString()).length} />
                  <StatCard icon={<AlertTriangle className="text-amber-600" />} label="بلاغات معلقة" value={reports.filter(r => r.status === 'pending').length} />
                  <StatCard icon={<Users className="text-purple-600" />} label="المقيمين حالياً" value={stays.length} />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <Card className="p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="font-bold text-lg">آخر عمليات الفحص</h3>
                      <Button variant="outline" onClick={() => setView('checks')}>عرض الكل</Button>
                    </div>
                    <div className="space-y-4">
                      {checks.slice(0, 5).map(check => (
                        <div key={check.id} className="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 transition-colors">
                          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <CheckCircle2 size={20} />
                          </div>
                          <div className="flex-1">
                            <p className="font-semibold text-slate-900">{check.room_name}</p>
                            <p className="text-xs text-slate-500">بواسطة: {check.receptionist_name}</p>
                          </div>
                          <div className="text-left">
                            <p className="text-xs text-slate-400">{new Date(check.timestamp).toLocaleDateString('ar-DZ')}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card className="p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="font-bold text-lg">البلاغات الأخيرة</h3>
                      <Button variant="outline" onClick={() => setView('reports')}>عرض الكل</Button>
                    </div>
                    <div className="space-y-4">
                      {reports.slice(0, 5).map(report => (
                        <div key={report.id} className="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 transition-colors">
                          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                            <AlertTriangle size={20} />
                          </div>
                          <div className="flex-1">
                            <p className="font-semibold text-slate-900">{report.room_name}</p>
                            <p className="text-xs text-slate-500">{report.message}</p>
                          </div>
                          <div className="text-left">
                            <span className={cn("text-[10px] px-2 py-1 rounded-full font-bold uppercase", report.status === 'pending' ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700")}>
                              {report.status === 'pending' ? 'معلق' : 'محلول'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              </motion.div>
            )}

            {view === 'rooms' && (
              <motion.div key="rooms" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="flex justify-between items-center">
                  <p className="text-slate-500">إجمالي {rooms.length} غرفة مسجلة</p>
                  {user.role === 'admin' && (
                    <Button onClick={handleAddRoom} className="flex items-center gap-2">
                      <Plus size={20} />
                      إضافة غرفة
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {rooms.map(room => (
                    <Card key={room.id} className="group hover:border-emerald-500/50 transition-all">
                      <div className="p-6">
                        <div className="flex justify-between items-start mb-4">
                          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors">
                            <DoorOpen size={24} />
                          </div>
                          {user.role === 'admin' && (
                            <button onClick={() => handleUpdateRoom(room.id, room.name)} className="p-2 text-slate-400 hover:text-emerald-600">
                              <Edit2 size={18} />
                            </button>
                          )}
                        </div>
                        <h4 className="text-lg font-bold text-slate-900 mb-1">{room.name}</h4>
                        <p className="text-sm text-slate-500 mb-6">معرف الغرفة: #{room.id}</p>
                        
                        <div className="flex gap-2">
                          {user.role === 'reception' ? (
                            <Button onClick={() => startCheck(room)} className="flex-1">فحص الغرفة</Button>
                          ) : (
                            <Button variant="outline" className="flex-1 flex items-center justify-center gap-2" onClick={() => setShowQR(room)}>
                              <QrCode size={18} />
                              كود QR
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </motion.div>
            )}

            {view === 'check-room' && selectedRoom && (
              <motion.div key="check-room" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto">
                <Card className="p-8">
                  <div className="mb-8">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">قائمة فحص {selectedRoom.name}</h3>
                    <p className="text-slate-500">يرجى التأكد من وجود جميع المحتويات وحالتها</p>
                  </div>

                  <div className="space-y-6 mb-8">
                    {inventory.map((item, idx) => (
                      <div key={item.id} className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                        <span className="font-semibold text-slate-700">{item.item_name}</span>
                        <div className="flex gap-2">
                          <button 
                            onClick={() => {
                              const newInv = [...inventory];
                              newInv[idx].status = 'intact';
                              setInventory(newInv);
                            }}
                            className={cn("px-3 py-1 rounded-full text-xs font-bold transition-all", item.status === 'intact' ? "bg-emerald-600 text-white" : "bg-white text-slate-400 border border-slate-200")}
                          >
                            سليم
                          </button>
                          <button 
                            onClick={() => {
                              const newInv = [...inventory];
                              newInv[idx].status = 'broken';
                              setInventory(newInv);
                            }}
                            className={cn("px-3 py-1 rounded-full text-xs font-bold transition-all", item.status === 'broken' ? "bg-rose-600 text-white" : "bg-white text-slate-400 border border-slate-200")}
                          >
                            مكسور
                          </button>
                          <button 
                            onClick={() => {
                              const newInv = [...inventory];
                              newInv[idx].status = 'missing';
                              setInventory(newInv);
                            }}
                            className={cn("px-3 py-1 rounded-full text-xs font-bold transition-all", item.status === 'missing' ? "bg-amber-600 text-white" : "bg-white text-slate-400 border border-slate-200")}
                          >
                            مفقود
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mb-8">
                    <label className="block text-sm font-medium text-slate-700 mb-2">ملاحظات إضافية</label>
                    <textarea 
                      className="w-full p-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 h-32 resize-none"
                      placeholder="اكتب أي ملاحظات حول حالة الغرفة..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>

                  <div className="flex gap-4">
                    <Button onClick={submitCheck} className="flex-1 py-3">تأكيد الفحص</Button>
                    <Button variant="outline" onClick={() => setView('rooms')} className="px-8">إلغاء</Button>
                  </div>
                </Card>
              </motion.div>
            )}

            {view === 'room-panel' && (
              <motion.div key="room-panel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-4xl mx-auto space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <Card className="p-8">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                        <Calendar size={24} />
                      </div>
                      <h3 className="text-xl font-bold">بيانات الإقامة</h3>
                    </div>
                    <div className="space-y-4">
                      {user.role !== 'room' && (
                        <>
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">اسم الساكن</label>
                            <Input value={guestDetails.name} onChange={(e: any) => setGuestDetails({...guestDetails, name: e.target.value})} placeholder="الاسم الكامل" />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">المهنة</label>
                            <Input value={guestDetails.profession} onChange={(e: any) => setGuestDetails({...guestDetails, profession: e.target.value})} placeholder="مثال: مهندس" />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">الشركة</label>
                            <Input value={guestDetails.company} onChange={(e: any) => setGuestDetails({...guestDetails, company: e.target.value})} placeholder="اسم الشركة" />
                          </div>
                        </>
                      )}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">تاريخ الدخول</label>
                        <Input type="date" value={stayDates.entry} onChange={(e: any) => setStayDates({...stayDates, entry: e.target.value})} />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">تاريخ الخروج المتوقع</label>
                        <Input type="date" value={stayDates.exit} onChange={(e: any) => setStayDates({...stayDates, exit: e.target.value})} />
                      </div>
                      <Button onClick={submitStay} className="w-full mt-4">حفظ البيانات</Button>
                    </div>
                  </Card>

                  <Card className="p-8">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                        <AlertTriangle size={24} />
                      </div>
                      <h3 className="text-xl font-bold">تبليغ عن مشكلة</h3>
                    </div>
                    <div className="space-y-4">
                      <textarea 
                        className="w-full p-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500/20 h-32 resize-none"
                        placeholder="صف المشكلة التي تواجهها في الغرفة..."
                        value={reportMsg}
                        onChange={(e) => setReportMsg(e.target.value)}
                      />
                      <Button onClick={submitReport} variant="danger" className="w-full">إرسال التبليغ</Button>
                    </div>
                  </Card>
                </div>

                <Card className="p-8">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold">محتويات الغرفة</h3>
                    {(user.role === 'room' || user.role === 'admin') && (
                      <div className="flex gap-2">
                        <Input 
                          placeholder="إضافة غرض جديد..." 
                          className="w-48" 
                          value={newItemName}
                          onChange={(e: any) => setNewItemName(e.target.value)}
                        />
                        <Button onClick={handleAddItem}><Plus size={18} /></Button>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {inventory.length > 0 ? inventory.map(item => (
                      <div key={item.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={cn("w-2 h-2 rounded-full", item.status === 'intact' ? "bg-emerald-500" : item.status === 'broken' ? "bg-rose-500" : "bg-amber-500")} />
                          <span className="font-medium text-slate-700">{item.item_name}</span>
                        </div>
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          {item.status === 'intact' ? 'سليم' : item.status === 'broken' ? 'مكسور' : 'مفقود'}
                        </span>
                      </div>
                    )) : (
                      <p className="text-slate-500 col-span-full text-center py-8">لا توجد محتويات مسجلة حالياً</p>
                    )}
                  </div>
                </Card>
              </motion.div>
            )}

            {view === 'users' && (
              <motion.div key="users" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-bold">المستخدمين المسجلين</h3>
                  <Button onClick={async () => {
                    const full_name = prompt('الاسم الكامل للعامل:');
                    const username = prompt('اسم المستخدم:');
                    const password = prompt('كلمة المرور:');
                    if (full_name && username && password) {
                      await fetch('/api/users', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ full_name, username, password, role: 'reception' }),
                      });
                      fetchData();
                    }
                  }} className="flex items-center gap-2">
                    <Plus size={20} />
                    إضافة عامل استقبال
                  </Button>
                </div>
                <Card>
                  <table className="w-full text-right">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100">
                        <th className="px-6 py-4 font-bold text-slate-700">الاسم</th>
                        <th className="px-6 py-4 font-bold text-slate-700">اسم المستخدم</th>
                        <th className="px-6 py-4 font-bold text-slate-700">الدور</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {users.map(u => (
                        <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4 font-medium text-slate-900">{u.full_name}</td>
                          <td className="px-6 py-4 text-slate-600">{u.username}</td>
                          <td className="px-6 py-4 text-slate-500">
                            <span className={cn("px-2 py-1 rounded-full text-xs font-bold", u.role === 'admin' ? "bg-purple-100 text-purple-700" : u.role === 'reception' ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-700")}>
                              {u.role === 'admin' ? 'مدير' : u.role === 'reception' ? 'استقبال' : 'غرفة'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              </motion.div>
            )}

            {view === 'ai-analysis' && (
              <motion.div key="ai-analysis" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-4xl mx-auto space-y-8">
                <Card className="p-8">
                  <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                        <BrainCircuit size={24} />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold">تحليل الأداء الذكي</h3>
                        <p className="text-slate-500">تحليل بيانات الفحص والبلاغات بواسطة الذكاء الاصطناعي</p>
                      </div>
                    </div>
                    <Button 
                      onClick={generateAIReport} 
                      disabled={isAnalyzing}
                      className="flex items-center gap-2"
                    >
                      {isAnalyzing ? 'جاري التحليل...' : 'توليد تقرير جديد'}
                    </Button>
                  </div>

                  {aiReport ? (
                    <div className="prose prose-slate max-w-none bg-slate-50 p-8 rounded-2xl border border-slate-100">
                      <Markdown>{aiReport}</Markdown>
                    </div>
                  ) : (
                    <div className="text-center py-16 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      <BrainCircuit size={48} className="mx-auto text-slate-300 mb-4" />
                      <p className="text-slate-500">اضغط على الزر أعلاه للحصول على تحليل شامل لأداء العمال وحالة الغرف</p>
                    </div>
                  )}
                </Card>
              </motion.div>
            )}

            {view === 'checks' && (
              <motion.div key="checks" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Card>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100">
                          <th className="px-6 py-4 font-bold text-slate-700">الغرفة</th>
                          <th className="px-6 py-4 font-bold text-slate-700">المسؤول</th>
                          <th className="px-6 py-4 font-bold text-slate-700">التاريخ</th>
                          <th className="px-6 py-4 font-bold text-slate-700">الملاحظات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {checks.map(check => (
                          <tr key={check.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-6 py-4 font-medium text-slate-900">{check.room_name}</td>
                            <td className="px-6 py-4 text-slate-600">{check.receptionist_name}</td>
                            <td className="px-6 py-4 text-slate-500">{new Date(check.timestamp).toLocaleString('ar-DZ')}</td>
                            <td className="px-6 py-4 text-slate-500 max-w-xs truncate">{check.notes || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </motion.div>
            )}

            {view === 'stays' && (
              <motion.div key="stays" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Card>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100">
                          <th className="px-6 py-4 font-bold text-slate-700">الغرفة</th>
                          <th className="px-6 py-4 font-bold text-slate-700">الساكن</th>
                          <th className="px-6 py-4 font-bold text-slate-700">المهنة / الشركة</th>
                          <th className="px-6 py-4 font-bold text-slate-700">الفترة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {stays.map(stay => (
                          <tr key={stay.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-6 py-4 font-medium text-slate-900">{stay.room_name}</td>
                            <td className="px-6 py-4 text-slate-600">{stay.guest_name || stay.user_name || 'غير مسجل'}</td>
                            <td className="px-6 py-4 text-slate-500">
                              {stay.guest_profession && <span>{stay.guest_profession}</span>}
                              {stay.guest_company && <span className="text-xs block text-slate-400">{stay.guest_company}</span>}
                              {!stay.guest_profession && !stay.guest_company && '-'}
                            </td>
                            <td className="px-6 py-4 text-slate-500 text-sm">
                              <div>من: {stay.entry_date || '-'}</div>
                              <div>إلى: {stay.exit_date || '-'}</div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </motion.div>
            )}

            {view === 'reports' && (
              <motion.div key="reports" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div className="grid grid-cols-1 gap-4">
                  {reports.map(report => (
                    <Card key={report.id} className="p-6">
                      <div className="flex justify-between items-start">
                        <div className="flex gap-4">
                          <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                            <AlertTriangle size={20} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-bold text-slate-900">{report.room_name}</h4>
                              <span className="text-xs text-slate-400">•</span>
                              <span className="text-xs text-slate-400">{new Date(report.timestamp).toLocaleString('ar-DZ')}</span>
                            </div>
                            <p className="text-slate-600">{report.message}</p>
                            <p className="text-xs text-slate-400 mt-2">بواسطة: {report.user_name}</p>
                          </div>
                        </div>
                        <span className={cn("px-3 py-1 rounded-full text-xs font-bold", report.status === 'pending' ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700")}>
                          {report.status === 'pending' ? 'معلق' : 'محلول'}
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* QR Modal */}
      <AnimatePresence>
        {showQR && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl"
            >
              <h3 className="text-2xl font-bold mb-2">{showQR.name}</h3>
              <p className="text-slate-500 mb-8">امسح الكود للدخول إلى لوحة تحكم الغرفة</p>
              
              <div className="bg-slate-50 p-6 rounded-2xl inline-block mb-8 border border-slate-100">
                <QRCodeSVG 
                  value={`${window.location.origin}?room=${showQR.id}`} 
                  size={200}
                  level="H"
                  includeMargin
                />
              </div>

              <div className="flex flex-col gap-3">
                <Button onClick={() => window.print()} variant="outline" className="flex items-center justify-center gap-2">
                  <ClipboardCheck size={18} />
                  طباعة الكود
                </Button>
                <Button onClick={() => setShowQR(null)} variant="secondary">إغلاق</Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Sub-components ---

const NavItem = ({ active, onClick, icon, label }: any) => (
  <button 
    onClick={onClick}
    className={cn(
      "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
      active 
        ? "bg-emerald-50 text-emerald-700 shadow-sm shadow-emerald-100/50" 
        : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
    )}
  >
    {icon}
    <span className="font-medium">{label}</span>
    {active && <ChevronRight size={16} className="mr-auto" />}
  </button>
);

const StatCard = ({ icon, label, value }: any) => (
  <Card className="p-6">
    <div className="flex items-center gap-4">
      <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center">
        {icon}
      </div>
      <div>
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
      </div>
    </div>
  </Card>
);
