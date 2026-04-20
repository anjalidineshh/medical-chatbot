import { useState, useEffect, useRef } from 'react';
import { auth, signInWithGoogle, db } from './lib/firebase';
import { 
  onAuthStateChanged, 
  signOut, 
  User 
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  doc, 
  setDoc, 
  getDoc,
  deleteDoc
} from 'firebase/firestore';
import { 
  Plus, 
  LogOut, 
  TrendingUp, 
  PieChart, 
  MessageSquare, 
  User as UserIcon,
  Trash2,
  Brain,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Wallet,
  Calendar,
  Send,
  Mic,
  MicOff,
  Sun,
  Moon,
  ArrowUpCircle,
  ArrowDownCircle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart as RPieChart,
  Pie,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis
} from 'recharts';
import { UserProfile, Expense, Category } from './types';
import { parseExpense, getSpendingInsights, chatWithAssistant, predictNextMonthExpenses } from './services/geminiService';
import { cn, formatCurrency } from './lib/utils';
import Markdown from 'react-markdown';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [isDark, setIsDark] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant', content: string }[]>([]);
  const [insights, setInsights] = useState<any>(null);
  const [prediction, setPrediction] = useState<{ predictedTotal: number, reasoning: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'history' | 'profile'>('dashboard');
  const [historyView, setHistoryView] = useState<'list' | 'calendar'>('list');
  const [calendarDate, setCalendarDate] = useState(new Date());

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      setIsDark(true);
      root.classList.add('dark');
    } else {
      setIsDark(false);
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        // Fetch or create profile
        const profileRef = doc(db, 'users', user.uid);
        const profileSnap = await getDoc(profileRef);
        
        if (profileSnap.exists()) {
          const data = profileSnap.data() as UserProfile;
          setProfile(data);
          setTheme(data.theme === 'dark' ? 'dark' : 'light');
        } else {
          const newProfile: UserProfile = {
            uid: user.uid,
            name: user.displayName || 'Student',
            email: user.email || '',
            monthlyBudget: 5000,
            currency: 'INR',
            theme: 'light',
            createdAt: new Date().toISOString(),
          };
          await setDoc(profileRef, newProfile);
          setProfile(newProfile);
          setTheme('light');
        }

        // Setup real-time expenses listener
        const expensesQuery = query(
          collection(db, 'users', user.uid, 'expenses'),
          orderBy('date', 'desc')
        );
        const unsubExpenses = onSnapshot(expensesQuery, (snapshot) => {
          const fetchedExpenses = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          } as Expense));
          setExpenses(fetchedExpenses);
          setLoading(false);
        }, (error) => {
          console.error("Expenses snapshot error:", error);
          setLoading(false);
        });

        return () => unsubExpenses();
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (expenses.length > 0 && profile) {
      // Periodic automatic insights and prediction
      const timer = setTimeout(async () => {
        try {
          const [insightsResult, predictionResult] = await Promise.all([
            getSpendingInsights(expenses, profile.monthlyBudget),
            predictNextMonthExpenses(expenses, profile.monthlyBudget)
          ]);
          setInsights(insightsResult);
          setPrediction(predictionResult);
        } catch (err) {
          console.error('Failed to get AI data', err);
        }
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [expenses, profile]);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (chatOpen) scrollToBottom();
  }, [chatMessages, chatOpen]);

  const handleAddExpenseAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInput.trim() || !user) return;

    setAiLoading(true);
    try {
      const parsed = await parseExpense(aiInput);
      if (parsed.amount) {
        await addDoc(collection(db, 'users', user.uid, 'expenses'), {
          ...parsed,
          userId: user.uid,
          paymentMethod: parsed.paymentMethod || 'Other',
          isRecurring: parsed.isRecurring || false,
          createdAt: new Date().toISOString()
        });
        setAiInput('');
      } else {
        alert("Sorry, I couldn't understand that expense. Please try something like: 'Spent 500 on lunch today'");
      }
    } catch (err) {
      console.error(err);
      alert("AI processing failed. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = aiInput.trim();
    if (!input || !user) return;

    const newMessages = [...chatMessages, { role: 'user' as const, content: input }];
    setChatMessages(newMessages);
    setAiInput('');
    setAiLoading(true);

    try {
      const response = await chatWithAssistant(input, expenses);
      setChatMessages([...newMessages, { role: 'assistant', content: response || '' }]);
    } catch (err) {
      console.error(err);
    } finally {
      setAiLoading(false);
    }
  };

  const deleteExpense = async (id: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'expenses', id));
    } catch (err) {
      console.error(err);
    }
  };

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setAiInput(transcript);
    };

    recognition.start();
  };

  const totalIncomeValue = expenses
    .filter(e => e.type === 'income')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalExpenseValue = expenses
    .filter(e => e.type === 'expense')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const categoryData = expenses
    .filter(e => e.type === 'expense')
    .reduce((acc: any[], curr) => {
      const existing = acc.find(a => a.name === curr.category);
      if (existing) {
        existing.value += curr.amount;
      } else {
        acc.push({ name: curr.category, value: curr.amount });
      }
      return acc;
    }, []);

  // Use the sum of category values for percentage breakdown to ensure it's always visible correctly
  const breakdownTotal = categoryData.reduce((acc, curr) => acc + curr.value, 0);

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

  const currentMonthExpenses = expenses.filter(e => e.type === 'expense' && new Date(e.date).getMonth() === new Date().getMonth());
  const monthlyTotal = currentMonthExpenses.reduce((acc, curr) => acc + curr.amount, 0);
  const currentMonthIncome = expenses.filter(e => e.type === 'income' && new Date(e.date).getMonth() === new Date().getMonth()).reduce((acc, curr) => acc + curr.amount, 0);
  const budgetRemaining = (profile?.monthlyBudget || 0) - monthlyTotal;
  const budgetUsagePercent = profile ? (monthlyTotal / profile.monthlyBudget) * 100 : 0;
  const currentBalance = currentMonthIncome - monthlyTotal;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-sage-50 font-sans text-sage-900">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-sage-900 border-t-transparent rounded-full animate-spin" />
          <p className="text-sage-500 animate-pulse uppercase tracking-widest text-xs font-semibold">Initializing Your AI Assistant...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 font-sans">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center space-y-8"
        >
          <div className="space-y-2">
            <div className="w-16 h-16 bg-sage-900 rounded-2xl flex items-center justify-center mx-auto shadow-xl rotate-3 mb-6">
              <TrendingUp className="text-white w-8 h-8" />
            </div>
            <h1 className="text-5xl font-extrabold text-sage-900 tracking-tight">Academic Spend</h1>
            <p className="text-sage-500 font-medium">Smart AI Expense Tracking for Students</p>
          </div>

          <div className="bg-sage-50 p-8 rounded-3xl border border-sage-200">
            <p className="text-sm text-sage-600 mb-8 leading-relaxed">
              Log expenses using natural language, get AI-powered saving insights, and stay on budget effortlessly.
            </p>
            <button
              onClick={signInWithGoogle}
              className="w-full flex items-center justify-center gap-3 bg-white text-sage-900 px-6 py-4 rounded-xl border-2 border-sage-900 hover:bg-sage-900 hover:text-white transition-all font-bold group"
            >
              <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5 group-hover:brightness-200 transition-all" />
              Sign in with Google
            </button>
          </div>

          <footer className="text-[10px] text-sage-400 uppercase tracking-widest font-bold">
            Built with Gemini 3 Flash & Firebase
          </footer>
        </motion.div>
      </div>
    );
  }

  return (
    <div className={cn(
      "min-h-screen font-sans transition-colors duration-300 pb-24 lg:pb-0 lg:pl-20",
      isDark ? "bg-sage-950 text-sage-100" : "bg-sage-50 text-sage-900"
    )}>
      {/* Sidebar / Bottom Nav */}
      <nav className={cn(
        "fixed bottom-0 left-0 right-0 border-t p-4 flex justify-around items-center z-50 lg:top-0 lg:bottom-0 lg:left-0 lg:w-20 lg:flex-col lg:justify-center lg:gap-12 lg:border-r lg:border-t-0",
        isDark ? "bg-sage-900 border-sage-800" : "bg-white border-sage-200"
      )}>
        <button onClick={() => setActiveTab('dashboard')} className={cn("p-2 rounded-xl transition-colors", activeTab === 'dashboard' ? (isDark ? "bg-emerald-500 text-sage-900" : "bg-sage-900 text-white") : "text-sage-400 hover:text-sage-900")}>
          <TrendingUp className="w-6 h-6" />
        </button>
        <button onClick={() => setActiveTab('history')} className={cn("p-2 rounded-xl transition-colors", activeTab === 'history' ? "bg-sage-900 text-white" : "text-sage-400 hover:text-sage-900")}>
          <PieChart className="w-6 h-6" />
        </button>
        <button onClick={() => setActiveTab('profile')} className={cn("p-2 rounded-xl transition-colors", activeTab === 'profile' ? "bg-sage-900 text-white" : "text-sage-400 hover:text-sage-900")}>
          <UserIcon className="w-6 h-6" />
        </button>
        <div className="lg:mt-auto">
          <button onClick={() => signOut(auth)} className="p-2 text-sage-400 hover:text-red-500 transition-colors">
            <LogOut className="w-6 h-6" />
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto p-6 space-y-8">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[10px] uppercase font-bold tracking-[0.2em] text-sage-400">Welcome Back</p>
            <h2 className="text-3xl font-black text-sage-900">{profile?.name}</h2>
          </div>
          
          <form onSubmit={handleAddExpenseAI} className="w-full md:max-w-md relative">
            <div className="relative group">
              <input
                type="text"
                placeholder="Log activity or income: 'Received 1000'"
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                className={cn(
                  "w-full border-2 rounded-2xl px-5 py-4 pr-24 focus:outline-none transition-all font-medium placeholder:text-sage-400",
                  isDark ? "bg-sage-900 border-sage-800 text-white focus:border-emerald-500" : "bg-white border-sage-200 focus:border-sage-900"
                )}
              />
              <div className="absolute right-2 top-2 bottom-2 flex gap-1">
                <button 
                  type="button"
                  onClick={startListening}
                  className={cn(
                    "aspect-square rounded-xl flex items-center justify-center transition-all",
                    isListening ? "bg-red-500 text-white animate-pulse" : (isDark ? "bg-sage-800 text-sage-400 hover:text-white" : "bg-sage-100 text-sage-400 hover:text-sage-900")
                  )}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <button 
                  type="submit"
                  disabled={aiLoading}
                  className={cn(
                    "aspect-square rounded-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-all disabled:opacity-50",
                    isDark ? "bg-emerald-500 text-sage-900" : "bg-sage-900 text-white"
                  )}
                >
                  {aiLoading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Plus className="w-5 h-5" />}
                </button>
              </div>
            </div>
            <div className="absolute -bottom-6 left-2 flex items-center gap-1">
               <Brain className="w-3 h-3 text-slate-400" />
               <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest">AI Categorization Enabled</span>
            </div>
          </form>
        </header>

        {activeTab === 'dashboard' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4">
            {/* Summary Cards */}
            <div className="lg:col-span-2 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                  className={cn(
                    "p-6 rounded-3xl relative overflow-hidden shadow-xl",
                    isDark ? "bg-sage-900 text-white" : "bg-sage-900 text-white"
                  )}
                >
                  <div className="relative z-10 space-y-1">
                    <div className="flex items-center gap-2 text-[10px] uppercase font-bold tracking-widest opacity-60">
                      <ArrowDownCircle className="w-3 h-3 text-red-400" />
                      Spending
                    </div>
                    <p className="text-3xl font-black">{formatCurrency(monthlyTotal, profile?.currency)}</p>
                    <div className="pt-3 flex items-center gap-2">
                       <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded-full", budgetUsagePercent > 90 ? "bg-red-500/20 text-red-400" : "bg-emerald-500/20 text-emerald-400")}>
                        {Math.round(budgetUsagePercent)}% of budget
                       </span>
                    </div>
                  </div>
                </motion.div>

                <motion.div 
                   initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }}
                   className={cn(
                     "p-6 rounded-3xl border shadow-sm flex flex-col justify-between",
                     isDark ? "bg-emerald-500 text-sage-900 border-emerald-400" : "bg-emerald-50 text-emerald-900 border-emerald-100"
                   )}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[10px] uppercase font-bold tracking-widest opacity-60">
                      <ArrowUpCircle className="w-3 h-3" />
                      Income
                    </div>
                    <p className="text-3xl font-black">{formatCurrency(currentMonthIncome, profile?.currency)}</p>
                  </div>
                  <p className="text-[10px] opacity-60 font-bold uppercase tracking-tighter">This Month</p>
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }}
                  className={cn(
                    "p-6 rounded-3xl border shadow-sm flex flex-col justify-between",
                    isDark ? "bg-sage-800 border-sage-700 text-white" : "bg-white border-sage-200 text-sage-900"
                  )}
                >
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase font-bold tracking-widest opacity-40">Net Balance</p>
                    <p className={cn("text-3xl font-black", currentBalance < 0 ? "text-red-500" : "text-emerald-500")}>
                      {formatCurrency(currentBalance, profile?.currency)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-[10px] opacity-40 font-bold uppercase tracking-widest">
                    <span>{budgetRemaining < 0 ? 'Over' : 'Safe'}</span>
                    <span>Rem: {formatCurrency(Math.max(0, budgetRemaining), profile?.currency)}</span>
                  </div>
                </motion.div>
              </div>

              {/* Prediction Widget */}
              {prediction && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  className="bg-emerald-50 border border-emerald-100 p-5 rounded-3xl flex flex-col md:flex-row md:items-center gap-4"
                >
                  <div className="p-3 bg-emerald-600 text-white rounded-2xl">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-xs font-black text-emerald-900 uppercase tracking-widest mb-1">AI Projection</h4>
                    <p className="text-sm text-emerald-700 leading-tight">Next month you're likely to spend <span className="font-bold">{formatCurrency(prediction.predictedTotal, profile?.currency)}</span>. {prediction.reasoning}</p>
                  </div>
                </motion.div>
              )}

              {/* Monthly Performance Report (Month-End Logic) */}
              {(new Date().getDate() >= 25 || (expenses.length > 0 && monthlyTotal > profile?.monthlyBudget * 0.9)) && (
                <motion.div 
                  initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
                  className={cn(
                    "p-8 rounded-[3rem] border-2 overflow-hidden relative group",
                    isDark ? "bg-sage-900 border-emerald-500/30" : "bg-emerald-50 border-emerald-100"
                  )}
                >
                  <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform">
                     <TrendingUp className="w-32 h-32 text-emerald-500" />
                  </div>
                  <div className="relative z-10 space-y-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-500 flex items-center justify-center text-white">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-xl font-black tracking-tight">Month-End Summary</h3>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-500 opacity-80">Cycle Review</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                       <div className="space-y-1">
                          <p className="text-[10px] font-black uppercase tracking-widest opacity-40">Efficiency</p>
                          <p className="text-2xl font-black text-emerald-600">
                             {Math.min(100, Math.max(0, 100 - (budgetUsagePercent - 100)))}%
                          </p>
                       </div>
                       <div className="space-y-1">
                          <p className="text-[10px] font-black uppercase tracking-widest opacity-40">Top Category</p>
                          <p className="text-2xl font-black truncate">{categoryData.sort((a,b) => b.value - a.value)[0]?.name || 'N/A'}</p>
                       </div>
                       <div className="space-y-1">
                          <p className="text-[10px] font-black uppercase tracking-widest opacity-40">Saved Potential</p>
                          <p className="text-2xl font-black text-emerald-500">{formatCurrency(Math.max(0, budgetRemaining), profile?.currency)}</p>
                       </div>
                       <div className="space-y-1">
                          <p className="text-[10px] font-black uppercase tracking-widest opacity-40">Health Score</p>
                          <p className="text-2xl font-black text-emerald-600">{budgetUsagePercent < 100 ? 'EXCELLENT' : 'CRITICAL'}</p>
                       </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm">
                       <p className="text-xs font-bold leading-relaxed opacity-70">
                          {budgetUsagePercent < 100 
                            ? "You've stayed within budget this month! Great job maintaining financial discipline. Consider moving the surplus to a savings account."
                            : "You've exceeded your monthly budget. AI suggests reviewing your 'Top Category' spending and setting stricter limits for next month."}
                       </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Financial Footprint Improved */}
              <div className={cn(
                "p-8 rounded-[3rem] border shadow-2xl space-y-12",
                isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
              )}>
                 <div className="flex items-center justify-between">
                    <div className="space-y-2">
                      <h3 className="text-3xl font-black tracking-tighter">Financial Footprint</h3>
                      <p className="text-xs opacity-50 font-black uppercase tracking-[0.2em]">Dense Behavioral Graph</p>
                    </div>
                    <div className={cn("p-4 rounded-3xl", isDark ? "bg-sage-800" : "bg-sage-50")}>
                      <PieChart className="w-6 h-6 text-emerald-400" />
                    </div>
                 </div>
                 
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
                    <div className={cn("relative rounded-[2.5rem] p-6 overflow-hidden", isDark ? "bg-sage-800/20" : "bg-sage-50")}>
                       <div className="h-[350px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <RadarChart cx="50%" cy="50%" outerRadius="80%" data={categoryData}>
                              <PolarGrid stroke={isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"} />
                              <PolarAngleAxis dataKey="name" tick={{ fontSize: 9, fontWeight: 900, fill: isDark ? '#94a3b8' : '#475569' }} />
                              <PolarRadiusAxis angle={30} domain={[0, 'auto']} tick={false} axisLine={false} />
                              <Radar
                                name="Spending"
                                dataKey="value"
                                stroke="#10b981"
                                fill="#10b981"
                                fillOpacity={0.6}
                              />
                              <Tooltip 
                                contentStyle={{ 
                                  borderRadius: '24px', 
                                  border: 'none', 
                                  boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.25)',
                                  backgroundColor: isDark ? '#424d41' : '#ffffff',
                                  color: isDark ? '#f8fafc' : '#0f172a'
                                }}
                              />
                            </RadarChart>
                          </ResponsiveContainer>
                       </div>
                       <div className="absolute top-6 left-6">
                         <span className="text-[40px] font-black leading-none">{categoryData.length}</span>
                         <p className="text-[10px] font-black uppercase tracking-widest opacity-30 mt-1">Active Segments</p>
                       </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                       <div className={cn("p-6 rounded-[2.5rem] flex flex-col justify-center gap-4", isDark ? "bg-sage-800/40" : "bg-white border-2 border-sage-50")}>
                          <div className="flex justify-between items-center bg-sage-900 text-white p-6 rounded-3xl group overflow-hidden relative">
                             <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                             <div className="relative z-10">
                                <p className="text-[10px] font-black uppercase tracking-widest opacity-50 mb-1">Total Lifetime</p>
                                <h4 className="text-2xl font-black">{formatCurrency(totalExpenseValue, profile?.currency)}</h4>
                             </div>
                             <div className="relative z-10 bg-emerald-500/20 p-3 rounded-2xl">
                                <TrendingUp className="w-5 h-5 text-emerald-400" />
                             </div>
                          </div>
                          
                          <div className={cn("p-6 rounded-3xl border-2", isDark ? "bg-sage-900 border-sage-800" : "bg-sage-50 border-sage-100")}>
                             <p className="text-[10px] font-black uppercase tracking-widest opacity-50 mb-1">Income Ratio</p>
                             <div className="flex items-end gap-2">
                                <h4 className="text-2xl font-black">{Math.round((totalIncomeValue / (totalExpenseValue + totalIncomeValue)) * 100) || 0}%</h4>
                                <p className="text-[10px] font-black text-emerald-500 uppercase pb-1">Positive delta</p>
                             </div>
                             <div className="h-1.5 w-full bg-sage-200 dark:bg-sage-800 rounded-full mt-4 overflow-hidden">
                                <div 
                                  className="h-full bg-emerald-500 rounded-full" 
                                  style={{ width: `${(totalIncomeValue / (totalExpenseValue + totalIncomeValue)) * 100}%` }} 
                                />
                             </div>
                          </div>
                       </div>
                       
                       <div className={cn("p-6 rounded-[2.5rem] overflow-hidden relative", isDark ? "bg-emerald-500/10" : "bg-emerald-50")}>
                          <h4 className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40 mb-4 px-1">Top Volume Breakdown</h4>
                          <div className="space-y-4">
                             {categoryData.sort((a,b) => b.value - a.value).slice(0, 3).map((cat, idx) => {
                               const percentage = breakdownTotal > 0 ? (cat.value / breakdownTotal) * 100 : 0;
                               return (
                                 <div key={cat.name} className="flex items-center justify-between gap-4">
                                   <div className="flex items-center gap-3 flex-1 min-w-0">
                                     <div className="w-2 h-8 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                                     <div className="truncate">
                                       <p className="text-xs font-black uppercase truncate">{cat.name}</p>
                                       <p className="text-[9px] font-bold opacity-40">{Math.round(percentage)}% of Spend</p>
                                     </div>
                                   </div>
                                   <p className="text-sm font-black whitespace-nowrap">{formatCurrency(cat.value, profile?.currency)}</p>
                                 </div>
                               );
                             })}
                          </div>
                       </div>
                    </div>
                 </div>
              </div>
            </div>

            {/* Sidebar AI Insights */}
            <div className="space-y-4">
              <motion.div 
                 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                 className="bg-sage-900 rounded-3xl p-5 text-white overflow-hidden relative"
              >
                <div className="flex items-center gap-2 mb-3">
                  <Brain className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-[10px] font-black uppercase tracking-widest italic">Smart Pulse</h3>
                </div>
                
                {!insights ? (
                  <div className="space-y-2">
                    <div className="h-3 bg-white/10 rounded-full w-3/4 animate-pulse" />
                    <div className="h-3 bg-white/10 rounded-full w-full animate-pulse" />
                    <div className="h-3 bg-white/10 rounded-full w-1/2 animate-pulse" />
                  </div>
                ) : (
                  <div className="space-y-5">
                    <p className="text-xs text-sage-300 leading-relaxed italic">"{insights.summary}"</p>
                    
                    {insights.overspendingAlerts?.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-red-400">
                          <CircleAlert className="w-3 h-3" />
                          <span className="text-[9px] font-black uppercase tracking-widest">Alerts</span>
                        </div>
                        {insights.overspendingAlerts.map((alert: string, i: number) => (
                          <div key={i} className="text-[11px] font-medium text-sage-200 bg-white/5 p-2 rounded-xl border border-white/5">
                            {alert}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2">
                      <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400">Saving Protocol</span>
                      <div className="space-y-1.5">
                        {insights.savingTips?.map((tip: string, i: number) => (
                          <div key={i} className="flex gap-2 items-start text-[11px] text-sage-300">
                            <span className="w-4 h-4 flex-shrink-0 bg-emerald-500/20 text-emerald-400 rounded-md flex items-center justify-center font-black text-[9px]">
                              {i + 1}
                            </span>
                            {tip}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </div>
          </div>
        )}

        {/* Floating AI Assistant Button */}
        <motion.button 
          whileHover={{ scale: 1.1, rotate: 5 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setChatOpen(true)}
          className="fixed bottom-24 right-6 lg:bottom-8 lg:right-8 w-14 h-14 bg-sage-900 text-white rounded-full flex items-center justify-center shadow-2xl z-[55] group overflow-hidden border-2 border-white/20"
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-emerald-500 to-sage-600 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          <Brain className="w-6 h-6 relative z-10" />
        </motion.button>

        {activeTab === 'history' && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="space-y-6"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-3xl font-black tracking-tighter">Activity Stream</h3>
                <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-40">History & Analysis</p>
              </div>
              <div className={cn(
                "p-1 rounded-2xl flex gap-1",
                isDark ? "bg-sage-900 border border-sage-800" : "bg-white border border-sage-200"
              )}>
                <button 
                  onClick={() => setHistoryView('list')}
                  className={cn("px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all", historyView === 'list' ? (isDark ? "bg-emerald-500 text-sage-900" : "bg-sage-900 text-white") : "text-sage-400 hover:text-sage-900")}
                >
                  List
                </button>
                <button 
                   onClick={() => setHistoryView('calendar')}
                   className={cn("px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all", historyView === 'calendar' ? (isDark ? "bg-emerald-500 text-sage-900" : "bg-sage-900 text-white") : "text-sage-400 hover:text-sage-900")}
                >
                  Calendar
                </button>
              </div>
            </div>

            {historyView === 'list' ? (
              <div className={cn("rounded-3xl border overflow-hidden shadow-sm", isDark ? "bg-sage-900 border-sage-800" : "bg-white border-sage-200")}>
                <div className="overflow-x-auto text-left">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-sage-100 dark:border-sage-800 uppercase tracking-[0.2em] text-[9px] font-black text-sage-400">
                        <th className="px-6 py-4">Date</th>
                        <th className="px-6 py-4">Category</th>
                        <th className="px-6 py-4">Details</th>
                        <th className="px-6 py-4 text-right">Amount</th>
                        <th className="px-6 py-4 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sage-50 dark:divide-sage-800/50">
                      {expenses.map((expense) => (
                        <tr key={expense.id} className="hover:bg-sage-50 dark:hover:bg-sage-800/50 transition-colors group">
                          <td className="px-6 py-4 text-[11px] font-bold text-sage-400">
                            {new Date(expense.date).toLocaleDateString([], { day: '2-digit', month: 'short' })}
                          </td>
                          <td className="px-6 py-4">
                            <span className={cn(
                              "px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase",
                              expense.type === 'income' ? "bg-emerald-500/10 text-emerald-500" : "bg-sage-100 dark:bg-sage-800 text-sage-600 dark:text-sage-400"
                            )}>
                              {expense.category}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col">
                              <span className="text-[11px] font-bold flex items-center gap-1">
                                {expense.notes || '-'}
                                {expense.isRecurring && <motion.span animate={{ rotate: 360 }} transition={{ duration: 4, repeat: Infinity, ease: "linear" }}><TrendingUp className="w-2.5 h-2.5 text-emerald-500" /></motion.span>}
                              </span>
                              <span className="text-[9px] opacity-40 uppercase font-black tracking-widest">{expense.paymentMethod}</span>
                            </div>
                          </td>
                          <td className={cn("px-6 py-4 text-right font-black text-sm", expense.type === 'income' ? "text-emerald-500" : "")}>
                            {expense.type === 'income' ? '+' : '-'}{formatCurrency(expense.amount, profile?.currency)}
                          </td>
                          <td className="px-6 py-4">
                            <button 
                              onClick={() => expense.id && deleteExpense(expense.id)}
                              className="p-1.5 text-sage-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className={cn("p-8 rounded-[3rem] border shadow-sm", isDark ? "bg-sage-900 border-sage-800" : "bg-white border-sage-200")}>
                <div className="flex items-center justify-between mb-8">
                   <div className="space-y-1">
                      <h4 className="text-xl font-black">{calendarDate.toLocaleDateString([], { month: 'long', year: 'numeric' })}</h4>
                      <p className="text-[10px] font-black uppercase tracking-widest opacity-40">Monthly Spend Calendar</p>
                   </div>
                   <div className="flex gap-2">
                     <button 
                        onClick={() => setCalendarDate(new Date(calendarDate.setFullYear(calendarDate.getFullYear() - 1)))}
                        className="p-3 rounded-2xl bg-sage-100 dark:bg-sage-800 hover:bg-sage-900 hover:text-white transition-all text-[10px] font-bold"
                     >
                       YY-
                     </button>
                     <button 
                        onClick={() => setCalendarDate(new Date(calendarDate.setMonth(calendarDate.getMonth() - 1)))}
                        className="p-3 rounded-2xl bg-sage-100 dark:bg-sage-800 hover:bg-sage-900 hover:text-white transition-all"
                     >
                       <ChevronLeft className="w-4 h-4" />
                     </button>
                     <button 
                        onClick={() => setCalendarDate(new Date(calendarDate.setMonth(calendarDate.getMonth() + 1)))}
                        className="p-3 rounded-2xl bg-sage-100 dark:bg-sage-800 hover:bg-sage-900 hover:text-white transition-all"
                     >
                       <ChevronRight className="w-4 h-4" />
                     </button>
                     <button 
                        onClick={() => setCalendarDate(new Date(calendarDate.setFullYear(calendarDate.getFullYear() + 1)))}
                        className="p-3 rounded-2xl bg-sage-100 dark:bg-sage-800 hover:bg-sage-900 hover:text-white transition-all text-[10px] font-bold"
                     >
                       YY+
                     </button>
                   </div>
                </div>

                <div className="grid grid-cols-7 gap-3">
                   {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                     <div key={d} className="text-center py-2 text-[9px] font-black uppercase tracking-[0.2em] opacity-30">{d}</div>
                   ))}
                   {Array.from({ length: new Date(calendarDate.getFullYear(), calendarDate.getMonth(), 1).getDay() }).map((_, i) => (
                     <div key={`empty-${i}`} className="aspect-square" />
                   ))}
                   {Array.from({ length: new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 0).getDate() }).map((_, i) => {
                     const day = i + 1;
                     const dayExpenses = expenses.filter(e => {
                       const d = new Date(e.date);
                       return d.getDate() === day && d.getMonth() === calendarDate.getMonth() && d.getFullYear() === calendarDate.getFullYear();
                     });
                     const dailyTotal = dayExpenses.reduce((acc, curr) => curr.type === 'expense' ? acc + curr.amount : acc - curr.amount, 0);

                     return (
                       <div 
                         key={day}
                         className={cn(
                           "aspect-square p-2 rounded-2xl rounded-tr-none flex flex-col justify-between border-t-2 border-l-2 transition-all group overflow-hidden relative",
                           isDark ? "bg-sage-800/30 border-sage-800/10" : "bg-sage-50 border-white",
                           dailyTotal > 0 ? "hover:scale-105" : ""
                         )}
                       >
                         <span className="text-[10px] font-black opacity-30">{day}</span>
                         {dailyTotal > 0 && (
                           <div className="space-y-1">
                              <p className="text-[9px] font-black text-red-400 leading-none truncate">{formatCurrency(dailyTotal, profile?.currency)}</p>
                              <div className="flex gap-0.5">
                                 {dayExpenses.slice(0, 3).map((e, idx) => (
                                   <div key={idx} className="w-1 h-1 rounded-full bg-sage-400 group-hover:bg-emerald-400 transition-colors" />
                                 ))}
                              </div>
                           </div>
                         )}
                       </div>
                     )
                   })}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'profile' && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="max-w-2xl mx-auto space-y-8"
          >
            <div className="flex flex-col items-center gap-4">
               <div className="w-24 h-24 rounded-[2rem] bg-sage-900 flex items-center justify-center text-white shadow-xl rotate-3">
                  <UserIcon className="w-10 h-10" />
               </div>
               <div className="text-center">
                  <h3 className="text-3xl font-black text-sage-900">{profile?.name}</h3>
                  <p className="text-sage-400 font-bold uppercase tracking-widest text-[10px]">{profile?.email}</p>
               </div>
            </div>

            <div className="bg-white p-8 rounded-[2.5rem] border border-sage-200 shadow-sm space-y-8">
               <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-widest text-sage-400 px-1">University / College</label>
                  <input 
                    type="text" 
                    value={profile?.college || ''}
                    onChange={(e) => setProfile(p => p ? {...p, college: e.target.value} : null)}
                    onBlur={() => profile && user && setDoc(doc(db, 'users', user.uid), profile)}
                    className="w-full p-4 rounded-2xl bg-sage-50 border-2 border-transparent focus:border-sage-900 transition-all font-bold placeholder:text-sage-300"
                    placeholder="Enter your college name"
                  />
               </div>

               <div className="space-y-4">
                  <div className="flex justify-between px-1">
                    <label className="text-[10px] font-black uppercase tracking-widest text-sage-400">Monthly Budget</label>
                    <span className="text-sm font-black text-sage-900">{formatCurrency(profile?.monthlyBudget || 0, profile?.currency)}</span>
                  </div>
                  <input 
                    type="range" 
                    min="1000" 
                    max="50000" 
                    step="500"
                    value={profile?.monthlyBudget || 0}
                    onChange={(e) => setProfile(p => p ? {...p, monthlyBudget: parseInt(e.target.value)} : null)}
                    onBlur={() => profile && user && setDoc(doc(db, 'users', user.uid), profile)}
                    className="w-full accent-sage-900 h-2 bg-sage-100 rounded-lg appearance-none cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-black text-sage-400 uppercase tracking-widest px-1">
                    <span>1k</span>
                    <span>50k</span>
                  </div>
               </div>

               <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-widest text-sage-400 px-1">App Theme</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'light', icon: Sun, label: 'Light' },
                      { id: 'dark', icon: Moon, label: 'Dark' }
                    ].map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          setTheme(t.id as any);
                          if (user && profile) setDoc(doc(db, 'users', user.uid), {...profile, theme: t.id as any});
                        }}
                        className={cn(
                          "flex flex-col items-center gap-2 p-3 rounded-2xl border-2 transition-all",
                          theme === t.id 
                            ? "bg-sage-900 border-sage-900 text-white" 
                            : (isDark ? "bg-sage-800 border-transparent text-sage-400" : "bg-sage-50 border-transparent text-sage-400")
                        )}
                      >
                        <t.icon className="w-5 h-5" />
                        <span className="text-[10px] font-bold uppercase">{t.label}</span>
                      </button>
                    ))}
                  </div>
               </div>

               <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-widest text-sage-400 px-1">Primary Currency</label>
                  <select 
                    value={profile?.currency || 'INR'}
                    onChange={(e) => {
                      const newCurrency = e.target.value;
                      setProfile(p => p ? {...p, currency: newCurrency} : null);
                      if (user && profile) setDoc(doc(db, 'users', user.uid), {...profile, currency: newCurrency});
                    }}
                    className="w-full p-4 rounded-2xl bg-sage-50 border-2 border-transparent focus:border-sage-900 transition-all font-bold"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="JPY">JPY (¥)</option>
                  </select>
               </div>

               <div className="pt-4 border-t border-sage-100">
                  <button 
                    onClick={() => signOut(auth)}
                    className="w-full p-4 rounded-2xl bg-red-50 text-red-600 font-black uppercase tracking-widest text-xs hover:bg-red-500 hover:text-white transition-all"
                  >
                    Logout Account
                  </button>
               </div>
            </div>
            
            <p className="text-center text-[10px] font-bold text-sage-300 uppercase tracking-widest">
              Account Created {new Date(profile?.createdAt || '').toLocaleDateString()}
            </p>
          </motion.div>
        )}
      </main>

      {/* Chat Overlay */}
      <AnimatePresence>
        {chatOpen && (
          <>
            <motion.div 
               initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
               onClick={() => setChatOpen(false)}
               className="fixed inset-0 bg-sage-900/40 backdrop-blur-sm z-[60]"
            />
            <motion.div 
               initial={{ y: 100, opacity: 0, scale: 0.9 }} 
               animate={{ y: 0, opacity: 1, scale: 1 }}
               exit={{ y: 100, opacity: 0, scale: 0.9 }}
               className="fixed inset-x-4 bottom-4 md:inset-x-auto md:right-8 md:bottom-8 md:w-[450px] bg-white rounded-[2.5rem] shadow-2xl z-[70] flex flex-col max-h-[80vh] border border-sage-200"
            >
              <div className="p-6 border-b border-sage-100 flex items-center justify-between bg-sage-900 text-white rounded-t-[2.5rem]">
                 <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-emerald-400 flex items-center justify-center">
                       <Brain className="w-5 h-5 text-sage-900" />
                    </div>
                    <div>
                       <h4 className="font-black text-sm">Your AI Assistant</h4>
                       <p className="text-[10px] font-bold uppercase tracking-widest opacity-60">Personal Mentor</p>
                    </div>
                 </div>
                 <button onClick={() => setChatOpen(false)} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                    <ChevronDown className="w-5 h-5" />
                 </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {chatMessages.length === 0 && (
                  <div className="text-center space-y-4 py-8">
                     <MessageSquare className="w-12 h-12 text-sage-200 mx-auto" />
                     <div className="space-y-1">
                        <p className="text-sm font-black text-sage-900">Ask me anything!</p>
                        <p className="text-xs text-sage-400">"Where did I spend the most this week?"</p>
                     </div>
                  </div>
                )}
                {chatMessages.map((msg, i) => (
                  <div key={i} className={cn("flex", msg.role === 'user' ? "justify-end" : "justify-start")}>
                    <div className={cn(
                      "max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed",
                      msg.role === 'user' ? "bg-sage-900 text-white rounded-tr-none" : "bg-sage-50 text-sage-800 rounded-tl-none border border-sage-100 prose prose-sm prose-sage"
                    )}>
                       <Markdown>{msg.content}</Markdown>
                    </div>
                  </div>
                ))}
                {aiLoading && (
                  <div className="flex justify-start">
                    <div className="bg-sage-50 p-4 rounded-2xl rounded-tl-none border border-sage-100">
                      <div className="flex gap-1">
                        <div className="w-1.5 h-1.5 bg-sage-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <div className="w-1.5 h-1.5 bg-sage-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <div className="w-1.5 h-1.5 bg-sage-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleChat} className={cn(
                "p-6 rounded-b-[2.5rem] border-t",
                isDark ? "bg-sage-900 border-sage-800" : "bg-sage-50 border-sage-100"
              )}>
                <div className="relative">
                  <input 
                    type="text" 
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    placeholder="Ask your mentor..."
                    className={cn(
                      "w-full border rounded-2xl px-5 py-4 pr-24 focus:outline-none transition-all text-sm font-medium",
                      isDark ? "bg-sage-800 border-sage-700 text-white focus:border-emerald-500" : "bg-white border-sage-200 focus:border-sage-900"
                    )}
                  />
                  <div className="absolute right-2 top-2 bottom-2 flex gap-1">
                    <button 
                      type="button"
                      onClick={startListening}
                      className={cn(
                        "aspect-square rounded-xl flex items-center justify-center transition-all",
                        isListening ? "bg-red-500 text-white animate-pulse" : (isDark ? "bg-sage-700 text-sage-400 hover:text-white" : "bg-sage-100 text-sage-400 hover:text-sage-900")
                      )}
                    >
                      {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                    <button 
                      type="submit"
                      className={cn(
                        "aspect-square rounded-xl flex items-center justify-center hover:scale-105 transition-all text-white",
                        isDark ? "bg-emerald-500 text-sage-900" : "bg-sage-900"
                      )}
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
