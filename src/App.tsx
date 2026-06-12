import React, { useState, useEffect, useCallback } from "react";
import { 
  ExternalLink,
  Scale,
  Coins,
  ArrowRightLeft,
  Calculator,
  Info,
  Flame,
  Globe,
  Gauge,
  LineChart,
  ChevronLeft,
  FileText,
  Printer,
  Sparkles,
  DollarSign,
  TrendingDown,
  Sun,
  Edit,
  Check,
  History,
  User,
  LogOut,
  RefreshCw,
  Plus,
  Trash2,
  Lock,
  ChevronRight,
  Database
} from "lucide-react";
import { 
  TradingViewTickerTape, 
  TradingViewSingleQuote,
  TradingViewSymbolInfo
} from "./components/TradingViewWidgets";
import { 
  initAuth, 
  googleSignIn, 
  logout, 
  getAccessToken,
  setAccessToken
} from "./firebaseAuth";
import { 
  findOrCreateSpreadsheet, 
  appendTransactionToSheet, 
  fetchTransactionsFromSheet, 
  TransactionRecord 
} from "./sheetsService";

export default function App() {
  const EMBED_URL = "https://s.tradingview.com/goldprice/widgetembed/?hideideas=1&overrides=%7B%7D&enabled_features=%5B%5D&disabled_features=%5B%5D&locale=ar_AE#%7B%22symbol%22%3A%22TVC%3AGOLD%22%2C%22frameElementId%22%3A%22tradingview_34a7b%22%2C%22interval%22%3A%22D%22%2C%22hide_side_toolbar%22%3A%220%22%2C%22allow_symbol_change%22%3A%221%22%2C%22save_image%22%3A%221%22%2C%22watchlist%22%3A%22TVC%3AGOLD%5Cu001fTVC%3ASILVER%5Cu001fTVC%3APLATINUM%5Cu001fTVC%3APALLADIUM%5Cu001fTVC%3AGOLDSILVER%5Cu001fTVC%3AUSOIL%5Cu001fOANDA%3AEURUSD%5Cu001fFX_IDC%3AUSDJPY%5Cu001fINDEX%3AHUI%5Cu001fINDEX%3AXAU%5Cu001fCOINBASE%3ABTCUSD%22%2C%22details%22%3A%221%22%2C%22studies%22%3A%22%5B%5D%22%2C%22theme%22%3A%22White%22%2C%22style%22%3A%221%22%2C%22timezone%22%3A%22America%2FNew_York%22%2C%22hideideasbutton%22%3A%221%22%2C%22withdateranges%22%3A%221%22%2C%22studies_overrides%22%3A%22%7B%7D%22%2C%22utm_source%22%3A%22goldprice.org%22%2C%22utm_medium%22%3A%22widget%22%2C%22utm_campaign%22%3A%22chart%22%2C%22utm_term%22%3A%22TVC%3AGOLD%22%2C%22page-uri%22%3A%22goldprice.org%22%7D";

  // Navigation tab/page: 'prices' represents TradingView board, 'calculator' is the Gold Standardization section, 'global-pricing' for Gold pricing calculation, and 'history' for spreadsheet synced logs.
  const [activePage, setActivePage] = useState<"prices" | "calculator" | "global-pricing" | "history">("prices");

  // State for Gold Equivalence (حاسبة التحييف)
  const [weight, setWeight] = useState<number>(2.20); 
  const [currentShares, setCurrentShares] = useState<number>(820); 
  const targetShares = 875; // العيار المستهدف ثابت لعيار 21 يعادل 875 سهم
  const [gramPrice, setGramPrice] = useState<number>(3700); 

  // New States requested by user
  const [analysisDeduction, setAnalysisDeduction] = useState<number>(0);
  const [rawShareDeduction, setRawShareDeduction] = useState<number>(0);

  // Derived calculations for Gold Equivalence
  const netShareDeduction = Math.floor(rawShareDeduction / 3);
  const adjustedShares = Math.max(0, currentShares - netShareDeduction);
  const standardizedWeight = (weight * adjustedShares) / targetShares;
  const initialValue = standardizedWeight * gramPrice;
  const actualValue = Math.max(0, initialValue - analysisDeduction);
  const pureGoldWeight = weight * (adjustedShares / 1000); 

  // Google Sheets Integration states
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(null);
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(() => localStorage.getItem("pg_spreadsheet_id"));
  const [customerName, setCustomerName] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // History sync states
  const [historyRecords, setHistoryRecords] = useState<TransactionRecord[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Local fallback history
  const [localHistory, setLocalHistory] = useState<TransactionRecord[]>(() => {
    try {
      const saved = localStorage.getItem("pg_local_history");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Keep local storage in sync
  useEffect(() => {
    localStorage.setItem("pg_local_history", JSON.stringify(localHistory));
  }, [localHistory]);

  // Handle Firebase OAuth initialization
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, accessToken) => {
        setUser(currentUser);
        setToken(accessToken);
        setAccessToken(accessToken);
        console.log("Firebase Auth established successfully with Google.");
      },
      () => {
        setUser(null);
        setToken(null);
        setAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Sync / fetch spreadsheet records when sheet or token changes
  const fetchSheetRecords = useCallback(async (activeToken = token, activeSpreadsheetId = spreadsheetId) => {
    if (!activeToken || !activeSpreadsheetId) return;
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const records = await fetchTransactionsFromSheet(activeToken, activeSpreadsheetId);
      setHistoryRecords(records);
    } catch (err: any) {
      console.error("Error fetching from sheet:", err);
      setHistoryError("فشل تحميل العمليات من جدول Google Sheets.");
    } finally {
      setIsLoadingHistory(false);
    }
  }, [token, spreadsheetId]);

  useEffect(() => {
    if (activePage === "history" && token && spreadsheetId) {
      fetchSheetRecords();
    }
  }, [activePage, token, spreadsheetId, fetchSheetRecords]);

  // Auth Functions
  const handleGoogleSignIn = async () => {
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setAccessToken(result.accessToken);
        
        // Find or create spreadsheet
        const sheetId = await findOrCreateSpreadsheet(result.accessToken);
        setSpreadsheetId(sheetId);
        localStorage.setItem("pg_spreadsheet_id", sheetId);
        
        // Refresh records
        fetchSheetRecords(result.accessToken, sheetId);
      }
    } catch (err: any) {
      console.error("Google login failed:", err);
      alert("فشل توصيل الحساب بجوجل: " + (err.message || err));
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await logout();
      setUser(null);
      setToken(null);
      setAccessToken(null);
      setSpreadsheetId(null);
      localStorage.removeItem("pg_spreadsheet_id");
      setHistoryRecords([]);
    } catch (err) {
      console.error("Sign out error:", err);
    }
  };

  // Perform transaction saving
  const handleSaveTransaction = async () => {
    setSaveError(null);
    setSaveSuccess(false);
    setIsSaving(true);

    const clientName = customerName.trim() || "عميل نقدي دائم";
    const arabDate = new Date().toLocaleString("ar-EG", {
      calendar: "gregory",
      dateStyle: "medium",
      timeStyle: "medium",
      hour12: true
    });

    const newRecord: TransactionRecord = {
      timestamp: arabDate,
      customerName: clientName,
      weight,
      currentShares,
      rawShareDeduction,
      adjustedShares,
      standardizedWeight,
      gramPrice,
      initialValue,
      analysisDeduction,
      actualValue,
      pureGoldWeight
    };

    try {
      // 1. Save to local fallback first so we never lose data
      setLocalHistory(prev => [newRecord, ...prev]);

      // 2. Clear inputs name
      setCustomerName("");

      // 3. Save to Google Sheets if connected
      if (token && spreadsheetId) {
        await appendTransactionToSheet(token, spreadsheetId, newRecord);
        // Reload in the background
        fetchSheetRecords(token, spreadsheetId);
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 5000);
    } catch (err: any) {
      console.error("Failed to append transaction:", err);
      setSaveError("حُفظت العملية محلياً بنجاح، لكن فشل إرسالها لـ Google Sheets. تحقق من اتصال الحساب.");
    } finally {
      setIsSaving(false);
    }
  };

  // Preset quick picker helper
  const handlePresetCurrentShares = (preset: number) => {
    setCurrentShares(preset);
  };

  // State for Gold valuation/pricing based on international rates
  const [ouncePrice, setOuncePrice] = useState<number>(2315);
  const [usdToEgp, setUsdToEgp] = useState<number>(47.80);
  const [customPremium, setCustomPremium] = useState<number>(0);

  // Troy ounce conversion factor
  const OUNCE_GRAMS = 31.1034768; // 1 Troy Ounce = 31.1034768 Grams (standard international gold weight)
  
  // 1. Gram 24K USD Price
  const gram24Usd = ouncePrice / OUNCE_GRAMS;
  // 2. Gram 24K EGP Price
  const gram24Egp = gram24Usd * usdToEgp;
  // 3. Gram 21K EGP Price (Pure price without premium)
  const baseGram21Egp = gram24Egp * 0.875;
  // 4. Final Gram 21K Price including premium
  const finalGram21Egp = baseGram21Egp + customPremium;

  // States for Yesterday's Close and Today's Open Prices (Ounce USD)
  const [yesterdayCloseOunce, setYesterdayCloseOunce] = useState<number>(2305.40);
  const [todayOpenOunce, setTodayOpenOunce] = useState<number>(2311.20);
  const [isEditingMetrics, setIsEditingMetrics] = useState<boolean>(false);

  // Derived 21K Gram Price equivalents based on standard gold pricing formula
  const yesterdayCloseGram21 = ((yesterdayCloseOunce / OUNCE_GRAMS) * usdToEgp) * 0.875;
  const todayOpenGram21 = ((todayOpenOunce / OUNCE_GRAMS) * usdToEgp) * 0.875;

  // React states to track API retrieval status
  const [isFetchingPrice, setIsFetchingPrice] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [lastFetchedTime, setLastFetchedTime] = useState<string>("");

  const fetchLiveGoldData = useCallback(async () => {
    setIsFetchingPrice(true);
    setFetchError(null);
    try {
      const response = await fetch("/api/gold-live-data");
      if (response.ok) {
        const data = await response.json();
        if (data.currentPrice) {
          setOuncePrice(data.currentPrice);
        }
        if (data.yesterdayClose) {
          setYesterdayCloseOunce(data.yesterdayClose);
        }
        if (data.todayOpen) {
          setTodayOpenOunce(data.todayOpen);
        }
        setLastFetchedTime(new Date().toLocaleTimeString("ar-EG", { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      } else {
        setFetchError("فشل تحديث أسعار الإغلاق والافتتاح الفورية");
      }
    } catch (err) {
      console.error("Error fetching live gold metrics:", err);
      setFetchError("خطأ في الاتصال بخادم أسعار الذهب الفورية");
    } finally {
      setIsFetchingPrice(false);
    }
  }, []);

  useEffect(() => {
    fetchLiveGoldData();
    // Refresh every 90 seconds
    const interval = setInterval(fetchLiveGoldData, 90000);
    return () => clearInterval(interval);
  }, [fetchLiveGoldData]);

  const applyPriceToCalculator = () => {
    setGramPrice(Math.round(finalGram21Egp));
    setActivePage("calculator");
  };

  return (
    <div id="tradingview-dashboard-root" className="min-h-screen bg-[#0e111a] text-[#d1d4dc] flex flex-col font-sans selection:bg-amber-600/30 selection:text-amber-100 antialiased overflow-x-hidden">
      
      {/* 1. Ticker Tape Widget */}
      <div id="tv-ticker-tape" className="w-full bg-[#131722] border-b border-[#2a2e39]/60 overflow-hidden">
        <TradingViewTickerTape theme="dark" />
      </div>

      {/* 2. Top Navigation Bar (With beautiful design-optimized PG Logo) */}
      <nav id="tradingview-navbar" className="min-h-[70px] md:min-h-[64px] border-b border-[#2a2e39]/80 bg-[#161a25] flex flex-col md:flex-row items-center justify-between px-4 lg:px-6 gap-3 md:gap-4 z-30 shadow-lg">
        
        {/* Brand Logo & Slogan */}
        <div className="flex items-center justify-between w-full md:w-auto gap-4">
          <div 
            onClick={() => setActivePage("prices")} 
            className="flex items-center gap-3 cursor-pointer group"
          >
            {/* PG Beautiful Logo: Glowing Gold Geometric Pyramids */}
            <div className="relative w-10 h-10 flex items-center justify-center bg-gradient-to-br from-amber-600 to-yellow-500 rounded-xl shadow-lg shadow-amber-500/10 group-hover:scale-105 transition-all duration-300">
              {/* Inner stylized pyramid wireframe */}
              <div className="absolute inset-[3px] bg-slate-950 rounded-[8px] flex items-center justify-center overflow-hidden">
                <svg className="w-6 h-6 text-amber-400" viewBox="0 0 24 24" fill="currentColor">
                  {/* Left pyramid facet */}
                  <path d="M12 2L4 18H12V2Z" fillOpacity="0.8" className="text-amber-500" />
                  {/* Right pyramid facet */}
                  <path d="M12 2L20 18H12V2Z" className="text-yellow-400" />
                  {/* Highlighted peak */}
                  <circle cx="12" cy="2" r="1" className="text-white fill-white animate-pulse" />
                </svg>
              </div>
              {/* Logo light glow effect */}
              <div className="absolute -inset-0.5 bg-gradient-to-r from-amber-500 to-yellow-400 rounded-xl blur opacity-30 group-hover:opacity-60 transition duration-300 -z-10"></div>
            </div>

            <div className="flex flex-col text-right">
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-black text-white tracking-widest font-mono">PG</span>
                <span className="text-xs text-amber-400 font-bold bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">بيراميدز جولد</span>
              </div>
              <span className="text-[10px] text-gray-500 tracking-tight font-medium">Pyramids Gold Trading System</span>
            </div>
          </div>

          {/* Quick Nav Toggles for mobile */}
          <div className="flex md:hidden items-center gap-1 bg-[#131722] p-1 rounded-lg border border-[#2a2e39] overflow-x-auto max-w-[210px] sm:max-w-none">
            <button 
              onClick={() => setActivePage("prices")}
              className={`px-2 py-1 rounded-md text-[10px] sm:text-xs font-bold transition-all whitespace-nowrap ${activePage === "prices" ? "bg-amber-500 text-slate-950" : "text-gray-400"}`}
            >
              الأسعار
            </button>
            <button 
              onClick={() => setActivePage("calculator")}
              className={`px-2 py-1 rounded-md text-[10px] sm:text-xs font-bold transition-all whitespace-nowrap ${activePage === "calculator" ? "bg-amber-500 text-slate-950" : "text-gray-400"}`}
            >
              التصفية
            </button>
            <button 
              onClick={() => setActivePage("global-pricing")}
              className={`px-2 py-1 rounded-md text-[10px] sm:text-xs font-bold transition-all whitespace-nowrap ${activePage === "global-pricing" ? "bg-amber-500 text-slate-950" : "text-gray-400"}`}
            >
              تسعير عيار 21
            </button>
            <button 
              onClick={() => setActivePage("history")}
              className={`px-2 py-1 rounded-md text-[10px] sm:text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1 ${activePage === "history" ? "bg-amber-500 text-slate-950" : "text-gray-400"}`}
            >
              <span>السجل</span>
              {user && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>}
            </button>
          </div>
        </div>

        {/* Navigation Tabs (Desktop View) */}
        <div className="hidden md:flex items-center gap-1 bg-[#0f121d] p-1 rounded-xl border border-[#2a2e39]/60">
          <button
            onClick={() => setActivePage("prices")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 ${
              activePage === "prices" 
                ? "bg-slate-800 text-amber-400 border border-slate-700/80 shadow-md translate-y-[1px]" 
                : "text-gray-400 hover:text-white"
            }`}
          >
            <LineChart className="w-4 h-4 text-amber-500" />
            <span>البث المباشر والرسوم البيانية</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          </button>
          
          <button
            onClick={() => setActivePage("calculator")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 ${
              activePage === "calculator" 
                ? "bg-slate-800 text-amber-400 border border-slate-700/80 shadow-md translate-y-[1px]" 
                : "text-gray-400 hover:text-white"
            }`}
          >
            <Calculator className="w-4 h-4 text-amber-500" />
            <span>حاسبة تحييف ومقاصة الذهب</span>
          </button>

          <button
            onClick={() => setActivePage("global-pricing")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 ${
              activePage === "global-pricing" 
                ? "bg-slate-800 text-amber-400 border border-slate-700/80 shadow-md translate-y-[1px]" 
                : "text-gray-400 hover:text-white"
            }`}
          >
            <Coins className="w-4 h-4 text-amber-500" />
            <span>حساب السعر العالمي لعيار 21</span>
            <span className="bg-amber-500/15 text-amber-400 text-[9px] px-1.5 py-0.5 rounded font-mono font-normal animate-pulse">جديد</span>
          </button>

          <button
            onClick={() => setActivePage("history")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 relative ${
              activePage === "history" 
                ? "bg-slate-800 text-amber-400 border border-slate-700/80 shadow-md translate-y-[1px]" 
                : "text-gray-400 hover:text-white"
            }`}
          >
            <History className="w-4 h-4 text-amber-500" />
            <span>سجل العمليات والتقارير</span>
            {user ? (
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-slate-600"></span>
            )}
          </button>
        </div>

        {/* Live Official Exchange Rate & Fast Info */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Live Official TradingView USD/EGP Feed */}
          <div className="flex items-center gap-2 bg-[#131722] py-1 px-3 rounded-xl border border-[#2a2e39]/60 text-[11px] h-9">
            <span className="text-emerald-500 animate-ping w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            <span className="text-gray-400 font-bold hidden lg:inline">دولار / جنيه مباشر:</span>
            <span className="text-gray-400 font-bold lg:hidden">البنك:</span>
            <div className="w-[110px] md:w-[130px] overflow-hidden flex items-center h-full">
              <TradingViewSingleQuote symbol="FX_IDC:USDEGP" theme="dark" />
            </div>
          </div>
          
          {/* Main Direct Anchor Link */}
          <a
            href={EMBED_URL}
            target="_blank"
            rel="noreferrer"
            className="text-[11px] text-gray-400 hover:text-white flex items-center gap-1.5 bg-[#131722] px-3 py-2 rounded-xl border border-[#2a2e39]/60 hover:bg-[#1a1f2e] transition-all"
          >
            <span className="hidden sm:inline">نافذة مستقلة</span>
            <ExternalLink className="w-3.5 h-3.5 text-gray-500" />
          </a>
        </div>
      </nav>

      {/* 3. Main Dynamic Content Switch */}
      <main className="flex-1 w-full bg-[#0e111a] p-3 md:p-6 flex flex-col gap-4">
        
        {activePage === "prices" && (
          /* ==================== PAGE 1: TradingView Gold Price Live Dashboard ==================== */
          <div id="page-live-prices" className="flex flex-col gap-4 animated fadeIn">
            
            {/* Quick Header Tip */}
            <div className="bg-gradient-to-r from-amber-500/10 to-transparent border-r-4 border-amber-500 p-4 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md">
              <div>
                <h1 className="text-white font-bold text-base md:text-lg">لوحة تداول ومرصد الذهب العالمي - بيراميدز جولد</h1>
                <p className="text-xs text-gray-400 mt-0.5">البث اللحظي لأسعار الأونصة والمعامل المباشر لتسهيل دراسات السوق والتحوّط.</p>
              </div>
              <button
                onClick={() => setActivePage("calculator")}
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-lg shadow-amber-500/15"
              >
                <span>الذهاب لحساب تحييف الأعيار</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            {/* Live Feed Status & Refresher */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#161a25]/60 border border-slate-800/80 px-4 py-2.5 rounded-xl text-xs -mt-1 shadow-inner">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${isFetchingPrice ? "bg-amber-500 animate-ping" : "bg-emerald-500"}`}></span>
                <span className="text-gray-300 font-bold">مزامنة الأسعار اللحظية:</span>
                {isFetchingPrice ? (
                  <span className="text-amber-400 font-medium">جاري تحديث السعر الحالي من البورصة العالمية...</span>
                ) : fetchError ? (
                  <span className="text-red-400 font-medium">{fetchError}</span>
                ) : (
                  <span className="text-emerald-400 font-medium">
                    مباشر ومطابق لعقود الذهب الفورية {lastFetchedTime && `(آخر تحديث تلقائي: ${lastFetchedTime})`}
                  </span>
                )}
              </div>
              <button
                onClick={() => fetchLiveGoldData()}
                disabled={isFetchingPrice}
                className="text-[11px] text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 px-2.5 py-1 rounded-md border border-amber-500/20 disabled:opacity-50 transition-all font-bold"
              >
                {isFetchingPrice ? "جاري الموازنة..." : "تحديث فوري الآن"}
              </button>
            </div>

            {/* Live Gold Price Metrics (Direct from TradingView) */}
            <div className="grid grid-cols-1 gap-4">
              
              {/* Card 1: Official Live TradingView Gold Rates (الأسعار المباشرة دقيقة 100% من البورصة) */}
              <div className="bg-[#161a25] rounded-2xl border border-amber-500/30 p-5 shadow-lg flex flex-col justify-between min-h-[190px]">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <h3 className="text-xs font-bold text-gray-200">مؤشرات الذهب الرسمية والأسعار الحرة (مباشر من TradingView)</h3>
                  </div>
                  <span className="text-[10px] text-amber-400 font-mono bg-amber-500/10 px-2 py-0.5 rounded font-bold">مباشر ومطابق</span>
                </div>
                <div className="py-2 flex-1 flex items-center justify-center min-h-[90px] w-full">
                  <TradingViewSymbolInfo symbol="TVC:GOLD" theme="dark" />
                </div>
                <span className="text-[10px] text-gray-400 text-center mt-1 leading-normal">
                  * تظهر على اليمين أسعار الافتتاح والإغلاق السابق للتحليل الفني وأسعار التغير اللحظي.
                </span>
              </div>

            </div>

            {/* Embedded Live Gold Chart (Full-Screen Focus) */}
            <div className="w-full rounded-2xl overflow-hidden border border-[#2a2e39] bg-[#161a25] shadow-2xl relative min-h-[600px] lg:min-h-[750px] flex flex-col">
              <div className="bg-[#161a25] border-b border-[#2a2e39]/80 px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-bold text-gray-400 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <Globe className="w-4 h-4 text-blue-400" />
                  شاشة الأسعار الفورية اللحظية من البورصة العالمية (عقود الذهب والذهب الفوري)
                </span>
                <span className="text-xs text-amber-500 font-mono bg-amber-500/10 px-2.5 py-0.5 rounded border border-amber-500/20">
                  TradingView Feed: TVC:GOLD
                </span>
              </div>
              <div className="flex-1 w-full relative">
                <iframe 
                  id="tradingview-embed-page"
                  src={EMBED_URL}
                  className="absolute inset-0 w-full h-full"
                  style={{ border: "none" }}
                  title="TradingView Goldprice Embed"
                  allowFullScreen
                />
              </div>
            </div>
          </div>
        )}

        {activePage === "calculator" && (
          /* ==================== PAGE 2: Immersive Dedicated Gold Standardization & settlement Calculator ==================== */
          <div id="page-gold-calculator" className="flex flex-col gap-4 animated fadeIn">
            
            {/* Quick Header Navigation Tip */}
            <div className="flex items-center justify-between bg-[#161a25] p-3 rounded-xl border border-[#2a2e39]/60">
              <button
                onClick={() => setActivePage("prices")}
                className="text-xs text-gray-400 hover:text-amber-400 flex items-center gap-1 bg-[#0f121d] px-3 py-1.5 rounded-lg border border-[#2a2e39]/50 transition-all font-bold"
              >
                <span>العودة لشاشة رسم الأسعار البياني</span>
                <ChevronLeft className="w-4 h-4 rotate-180" />
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">الصفحة الحالية:</span>
                <span className="text-xs text-amber-400 font-bold bg-amber-500/10 px-2.5 py-0.5 rounded">حاسبة ومقاصة التحييف الفني</span>
              </div>
            </div>

            {/* Immersive Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              
              {/* Left Column: Settlement Receipt & Analytical Explainer (5 Columns) */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                
                {/* 1. Styled Premium printable Gold Settlement Receipt (بون مقاصة الذهب) */}
                <div className="relative bg-gradient-to-b from-[#1c2234] to-[#121622] rounded-2xl border border-amber-500/30 p-6 shadow-2xl overflow-hidden">
                  
                  {/* Decorative corner accents */}
                  <div className="absolute top-0 right-0 w-16 h-16 border-t-2 border-r-2 border-amber-500/40 rounded-tr-2xl"></div>
                  <div className="absolute top-0 left-0 w-16 h-16 border-t-2 border-l-2 border-amber-500/40 rounded-tl-2xl"></div>
                  <div className="absolute bottom-0 right-0 w-16 h-16 border-b-2 border-r-2 border-amber-500/40 rounded-br-2xl"></div>
                  <div className="absolute bottom-0 left-0 w-16 h-16 border-b-2 border-l-2 border-amber-500/40 rounded-bl-2xl"></div>
                  
                  {/* Top stamp */}
                  <div className="flex justify-between items-start border-b border-dashed border-slate-700 pb-4 mb-4">
                    <div className="text-right">
                      <div className="text-[10px] text-gray-400 tracking-wider">سند تسوية الذهب</div>
                      <h4 className="text-sm font-black text-amber-400">مؤسسة بيراميدز جولد (PG)</h4>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/30">
                      <FileText className="w-4 h-4 text-amber-400" />
                    </div>
                  </div>

                  {/* Receipt Items */}
                  <div className="flex flex-col gap-3.5 my-2">
                    
                    <div className="flex justify-between items-center bg-[#0f121d]/40 p-2.5 rounded-lg">
                      <span className="text-xs text-gray-400">الوزن المسلّم الإجمالي:</span>
                      <span className="text-sm font-bold font-mono text-white">
                        {weight.toFixed(3)} <span className="text-[10px] font-sans text-gray-500">جرام</span>
                      </span>
                    </div>

                    <div className="flex flex-col bg-[#0f121d]/40 p-2.5 rounded-lg gap-1.5">
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-gray-400">عيار قطعة الذهب الحالية:</span>
                        <span className="text-sm font-bold font-mono text-amber-400">
                          {currentShares} <span className="text-[10px] font-sans text-gray-500">سهم</span>
                        </span>
                      </div>
                      {rawShareDeduction > 0 && (
                        <div className="flex justify-between items-center text-[11px] border-t border-slate-850 pt-1.5">
                          <span className="text-red-400/80">خصم السهم (1 لكل 3 من {rawShareDeduction}):</span>
                          <span className="font-mono text-red-400 font-bold">-{netShareDeduction} سهم</span>
                        </div>
                      )}
                      {rawShareDeduction > 0 && (
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-emerald-400 font-bold">العيار الصافي الحسابي:</span>
                          <span className="font-mono text-emerald-400 font-bold">{adjustedShares} سهم</span>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-between items-center bg-[#0f121d]/40 p-2.5 rounded-lg">
                      <span className="text-xs text-gray-400">العيار القياسي المطلوب (المستهدف):</span>
                      <span className="text-sm font-bold font-mono text-emerald-400">
                        {targetShares} <span className="text-[10px] font-sans text-gray-500">سهم</span>
                      </span>
                    </div>

                    <div className="flex justify-between items-center bg-[#0f121d]/40 p-2.5 rounded-lg">
                      <span className="text-xs text-gray-400">السعر المعتمد لغايات التسوية:</span>
                      <span className="text-sm font-bold font-mono text-white">
                        {gramPrice.toLocaleString()} <span className="text-[10px] font-sans text-gray-500">ج.م / جرام</span>
                      </span>
                    </div>

                    {/* Divider line */}
                    <div className="border-t border-dashed border-slate-700/80 my-2"></div>

                    {/* Highly highlighted output weight */}
                    <div className="bg-amber-500/10 border border-amber-500/20 p-3 rounded-lg flex flex-col gap-1 text-center">
                      <span className="text-[10px] text-gray-400 font-bold">الوزن المعدل المحيف (عيار {targetShares}):</span>
                      <span className="text-2xl font-black font-mono text-amber-400">
                        {standardizedWeight.toFixed(3)} <span className="text-xs font-normal font-sans text-gray-300">جرام عيار {targetShares === 875 ? "21" : targetShares}</span>
                      </span>
                    </div>

                    {/* Cash components and final settle */}
                    {analysisDeduction > 0 ? (
                      <div className="bg-[#0f121d]/80 border border-slate-800 p-2.5 rounded-lg text-xs flex flex-col gap-1 text-right">
                        <div className="flex justify-between text-gray-400">
                          <span>سعر الذهب الإجمالي:</span>
                          <span className="font-mono font-bold text-white">{initialValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج.م</span>
                        </div>
                        <div className="flex justify-between text-red-400">
                          <span>خصم مبلغ التحليل:</span>
                          <span className="font-mono font-bold">-{analysisDeduction.toLocaleString()} ج.م</span>
                        </div>
                      </div>
                    ) : null}

                    {/* Cash balance output */}
                    <div className="bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-lg flex flex-col gap-1 text-center">
                      <span className="text-[10px] text-gray-400 font-bold">القيمة النقدية الفعلية للتسوية والمقاصة:</span>
                      <span className="text-xl font-black font-mono text-emerald-400">
                        {actualValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs font-bold font-sans text-gray-300">ج.م</span>
                      </span>
                    </div>

                    {/* Pure gold content stamp */}
                    <div className="flex justify-between text-[11px] text-gray-500 font-medium px-1">
                      <span>الذهب الصافي الخالص (عيار 24):</span>
                      <span className="font-mono font-bold text-gray-400">{pureGoldWeight.toFixed(3)} جرام</span>
                    </div>

                  </div>

                  {/* Stamp seal at bottom */}
                  <div className="mt-4 pt-4 border-t border-slate-700/60 flex items-center justify-between text-[10px] text-gray-500">
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                      <span>سند صادر وموثق مالياً</span>
                    </div>
                    <div className="font-mono">Pyramids Gold {new Date().toLocaleDateString("ar-EG")}</div>
                  </div>

                </div>

                {/* 2. Educational & Informative Section on Gold Standardizing (مبدأ التحييف) */}
                <div className="bg-[#161a25] rounded-xl border border-[#2a2e39]/60 p-5 flex flex-col gap-3">
                  <h3 className="text-xs font-bold text-gray-300 flex items-center gap-2">
                    <Info className="w-4 h-4 text-blue-400" />
                    خطوات التحييف والمعالجة الفنية للأوزان
                  </h3>
                  <div className="text-xs text-gray-400 space-y-2.5 leading-relaxed text-right dir-rtl">
                    <p>
                      <strong>ما هو قانون التحييف المعتمد لدى البورصة والصاغة؟</strong>
                    </p>
                    <p className="bg-[#0f121d] p-3 rounded-lg font-mono text-[11px] text-center text-amber-500 border border-slate-800">
                      الوزن المكافئ = (الوزن الأصلي × العيار الفعلي بالسهم) ÷ عيار السهم المستهدف
                    </p>
                    <p>
                      على سبيل المثال، عند تسليم قطعة وزنها <span className="text-white font-bold">2.20 جرام</span> وعيارها الفعلي هو <span className="text-amber-400 font-bold">820 سهم</span>، ونرغب في معرفة وزنها بعد تحييفها وإرجاعها لعيار قياسي مثل <span className="text-white font-bold">عيار 21 (الذي تبلغ أسهمه 875)</span>، نقوم بالآتي:
                    </p>
                    <ul className="list-decimal list-inside pr-2 text-gray-300 space-y-1">
                      <li>نضرب الوزن الأصلي (2.20) في قيمة السهم الأصلي (820) = 1.804 جرام من الذهب الصافي الخالص.</li>
                      <li>نقسم النتيجة على أسهم السهم المستهدف (875) = <span className="text-amber-400 font-bold">2.061 جرام</span>.</li>
                      <li>لتحديد السعر النقدي الفعلي، نضرب هذا الوزن المحيّف والنهائي في سعر جرام العيار المعتمد.</li>
                    </ul>
                  </div>
                </div>

              </div>

              {/* Right Column: Interaction Input controls & Variables Setup (7 Columns) */}
              <div className="lg:col-span-12 xl:col-span-7 bg-[#161a25] rounded-2xl border border-[#2a2e39] p-5 md:p-6 shadow-xl flex flex-col gap-6 justify-between">
                
                <div className="flex flex-col gap-5">
                  {/* Dynamic Custom Header with subtitle */}
                  <div className="border-b border-[#2a2e39] pb-4">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-widest flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      إعداد المتغيرات وحساب المقاصة الحية
                    </span>
                    <h2 className="text-base text-white font-bold mt-1">
                      التحكم الكامل في معايير ومقادير المقاصة
                    </h2>
                    <p className="text-xs text-gray-400 mt-1">قم بتعديل الوزن والأسهم لتحديث بون فحص وتصفية الذهب تلقائياً بلحظة وسلاسة.</p>
                  </div>

                  {/* 1. Control Weigh (وزن الذهب) */}
                  <div className="bg-[#0f121d] p-4 rounded-xl border border-slate-800 flex flex-col gap-2">
                    <label className="text-xs font-bold text-gray-300 flex justify-between items-center">
                      <span className="flex items-center gap-1.5">
                        <Scale className="w-4 h-4 text-amber-500" />
                        <span>وزن قطعة الذهب الحالية:</span>
                      </span>
                      <span className="text-amber-500 font-mono text-xs">(بالجرام)</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={weight || ""}
                        onChange={(e) => setWeight(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full bg-[#131722] text-white font-mono text-base font-bold py-3 px-4 rounded-xl border border-slate-700/80 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-right"
                        placeholder="أدخل الوزن بالجرام..."
                      />
                    </div>
                  </div>

                  {/* 2. Control Shares Source (عيار السهم الفعلي) */}
                  <div className="bg-[#0f121d] p-4 rounded-xl border border-slate-800 flex flex-col gap-2">
                    <label className="text-xs font-bold text-gray-300 flex justify-between items-center">
                      <span className="flex items-center gap-1.5">
                        <Coins className="w-4 h-4 text-amber-500" />
                        <span>عيار السهم الأصلي للقطعة:</span>
                      </span>
                      <span className="text-amber-400 font-mono text-xs">(مثال: 820 سهم)</span>
                    </label>

                    <input
                      type="number"
                      min="0"
                      max="1000"
                      value={currentShares || ""}
                      onChange={(e) => setCurrentShares(Math.min(1000, Math.max(0, parseInt(e.target.value) || 0)))}
                      className="w-full bg-[#131722] text-white font-mono text-base font-bold py-3 px-4 rounded-xl border border-slate-700/80 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-right"
                      placeholder="أدخل العيار بالسهم..."
                    />

                    {/* Shortcuts indicators */}
                    <div className="flex flex-wrap gap-2 justify-end mt-1">
                      <button
                        onClick={() => handlePresetCurrentShares(875)}
                        className={`text-[10px] font-bold px-3 py-1 rounded transition-all border ${currentShares === 875 ? "bg-amber-500/20 text-amber-400 border-amber-500/50" : "bg-slate-900 border-slate-800 text-gray-400 hover:text-white"}`}
                      >
                        عيار 21 (875)
                      </button>
                      <button
                        onClick={() => handlePresetCurrentShares(820)}
                        className={`text-[10px] font-bold px-3 py-1 rounded transition-all border ${currentShares === 820 ? "bg-amber-500/20 text-amber-400 border-amber-500/50" : "bg-slate-900 border-slate-800 text-gray-400 hover:text-white"}`}
                      >
                        عيار 820 بندق
                      </button>
                      <button
                        onClick={() => handlePresetCurrentShares(750)}
                        className={`text-[10px] font-bold px-3 py-1 rounded transition-all border ${currentShares === 750 ? "bg-amber-500/20 text-amber-400 border-amber-500/50" : "bg-slate-900 border-slate-800 text-gray-400 hover:text-white"}`}
                      >
                        عيار 18 (750)
                      </button>
                      <button
                        onClick={() => handlePresetCurrentShares(1000)}
                        className={`text-[10px] font-bold px-3 py-1 rounded transition-all border ${currentShares === 1000 ? "bg-amber-500/20 text-amber-400 border-amber-500/50" : "bg-slate-900 border-slate-800 text-gray-400 hover:text-white"}`}
                      >
                        عيار 24 (1000)
                      </button>
                    </div>
                  </div>

                  {/* 3. Control Shares Target (العيار القياسي المطلوب - ثابت ومغلق) */}
                  <div className="bg-[#0f121d] p-4 rounded-xl border border-emerald-500/20 flex flex-col gap-2 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-2 h-full bg-emerald-500/30"></div>
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold text-gray-300 flex items-center gap-1.5">
                        <ArrowRightLeft className="w-4 h-4 text-emerald-400" />
                        <span>العيار القياسي المستهدف للتحييف:</span>
                      </label>
                      <span className="text-xs text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded">ثابت ومغلق</span>
                    </div>

                    <div className="bg-[#131722] p-3 rounded-xl border border-slate-800 flex justify-between items-center mt-1">
                      <span className="text-xs text-gray-400 font-bold">العيار المعتمد رسمياً:</span>
                      <span className="text-base font-black font-mono text-emerald-400">عيار 21 (875 سهم)</span>
                    </div>
                  </div>

                  {/* 4. Current Gold Gram Price (سعر الجرام الحالي) */}
                  <div className="bg-[#0f121d] p-4 rounded-xl border border-slate-800 flex flex-col gap-2">
                    <label className="text-xs font-bold text-gray-300 flex justify-between items-center">
                      <span className="flex items-center gap-1.5">
                        <Coins className="w-4 h-4 text-amber-500" />
                        <span>سعر جرام عيار 21 المعتمد حالياً:</span>
                      </span>
                      <span className="text-gray-500 text-xs">(بالجنيه أو العملة المحلية)</span>
                    </label>
                    
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        value={gramPrice || ""}
                        onChange={(e) => setGramPrice(Math.max(0, parseInt(e.target.value) || 0))}
                        className="w-full bg-[#131722] text-white font-mono text-base font-bold py-3 px-4 rounded-xl border border-slate-700/80 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-right pr-12"
                        placeholder="أدخل سعر جرام عيار 21..."
                      />
                      <span className="absolute right-4 top-3.5 text-xs text-gray-500 font-bold">ج.م</span>
                    </div>
                  </div>

                  {/* 5. Analysis Fee Deduction (خصم مبلغ التحليل) */}
                  <div className="bg-[#0f121d] p-4 rounded-xl border border-red-500/10 flex flex-col gap-2">
                    <label className="text-xs font-bold text-red-400 flex justify-between items-center">
                      <span className="flex items-center gap-1.5 font-bold">
                        <Coins className="w-4 h-4 text-red-400" />
                        <span>خصم مبلغ التحليل (يُخصم من القيمة الإجمالية في التسعير النهائي):</span>
                      </span>
                      <span className="text-gray-500 text-xs">(ج.م)</span>
                    </label>
                    
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        value={analysisDeduction || ""}
                        onChange={(e) => setAnalysisDeduction(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full bg-[#131722] text-white font-mono text-base font-bold py-3 px-4 rounded-xl border border-red-500/20 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 text-right pr-12"
                        placeholder="أدخل قيمة خصم التحليل..."
                      />
                      <span className="absolute right-4 top-3.5 text-xs text-red-400 font-bold">ج.م</span>
                    </div>
                  </div>

                  {/* 6. Original Share Gauge Deduction (خصم من عيار السهم الأصلي - لكل 3 يخصم 1) */}
                  <div className="bg-[#0f121d] p-4 rounded-xl border border-amber-500/10 flex flex-col gap-2">
                    <label className="text-xs font-bold text-amber-400 flex justify-between items-center">
                      <span className="flex items-center gap-1.5 font-bold">
                        <Gauge className="w-4 h-4 text-amber-500" />
                        <span>خصم من عيار السهم الأصلي (لكل 3 اخصم 1 سهم تلقائياً):</span>
                      </span>
                      <span className="text-gray-500 text-xs">(بالسهم)</span>
                    </label>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          value={rawShareDeduction || ""}
                          onChange={(e) => setRawShareDeduction(Math.max(0, parseInt(e.target.value) || 0))}
                          className="w-full bg-[#131722] text-white font-mono text-base font-bold py-3 px-4 rounded-xl border border-[#2a2e39] focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-right"
                          placeholder="مثال: خصم 3 أسهم..."
                        />
                      </div>
                      
                      <div className="bg-[#131722] py-3 px-4 rounded-xl border border-slate-800 flex justify-between items-center">
                        <span className="text-xs text-slate-400 font-bold">الخصم الفعلي المستنزل (سهم):</span>
                        <span className="text-sm font-black font-mono text-red-400">-{netShareDeduction} سهم</span>
                      </div>
                    </div>
                  </div>

                  {/* 7. Customer Name Field (اسم العميل) */}
                  <div className="bg-[#0f121d] p-4 rounded-xl border border-amber-500/10 flex flex-col gap-2">
                    <label className="text-xs font-bold text-gray-300 flex justify-between items-center">
                      <span className="flex items-center gap-1.5 font-bold">
                        <User className="w-4 h-4 text-amber-500" />
                        <span>اسم العميل / رقم الفاتورة أو المعاملة:</span>
                      </span>
                      <span className="text-gray-500 text-xs">(مطلوب للحجز والتوثيق)</span>
                    </label>
                    
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full bg-[#131722] text-white font-sans text-sm py-3 px-4 rounded-xl border border-slate-700/80 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-right font-medium"
                      placeholder="أدخل اسم العميل (مثال: شركة ومجوهرات الأمل)..."
                    />
                  </div>

                  {/* 8. Google Sheets Synchronization & Logging Status Card */}
                  <div className="bg-[#0f121d] p-4 rounded-xl border border-[#2a2e39] flex flex-col gap-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-gray-300">مزامنة البيانات مع Google Sheets:</span>
                      {user ? (
                        <span className="text-emerald-400 font-bold flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                          <span>متصل بـ Google</span>
                        </span>
                      ) : (
                        <span className="text-amber-500 font-bold flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                          <span>غير متصل (الحفظ محلي فقط)</span>
                        </span>
                      )}
                    </div>

                    {user ? (
                      <div className="text-[11px] text-gray-400 flex flex-col gap-2 bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
                        <div className="flex justify-between items-center text-right dir-rtl">
                          <span>الحساب المتصل: <span className="text-white font-black">{user.email}</span></span>
                          <button 
                            type="button"
                            onClick={handleGoogleSignOut} 
                            className="text-red-400 hover:text-red-300 font-bold flex items-center gap-0.5"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>قطع الاتصال</span>
                          </button>
                        </div>
                        {spreadsheetId && (
                          <div className="flex justify-between items-center border-t border-slate-800/80 pt-1.5 text-right dir-rtl">
                            <span>ملف السفر الإكسل المعتمد:</span>
                            <a 
                              href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`} 
                              target="_blank" 
                              rel="noreferrer" 
                              className="text-amber-400 hover:underline font-bold flex items-center gap-1"
                            >
                              <span>فتح الجدول في Google Sheets</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        className="w-full bg-[#1f2937]/90 hover:bg-[#253043] text-white font-bold text-xs py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all border border-slate-700 shadow-md"
                      >
                        <svg className="w-4 h-4 fill-white animate-pulse" viewBox="0 0 24 24">
                          <path d="M12.24 10.285V13.4h6.887C18.2 15.614 15.645 18 12.24 18c-3.86 0-7-3.14-7-7s3.14-7 7-7c1.7 0 3.25.61 4.46 1.643l2.434-2.435C17.385 1.54 14.945 1 12.24 1 6.58 1 2 5.58 2 11.24s4.58 10.24 10.24 10.24c5.91 0 9.83-4.15 9.83-10 0-.67-.06-1.32-.16-1.954h-9.67z" />
                        </svg>
                        <span>ربط حساب جوجل ومزامنة الأكسل فورياً</span>
                      </button>
                    )}

                    {/* Trigger Save/Sync button */}
                    <button
                      type="button"
                      onClick={handleSaveTransaction}
                      disabled={isSaving}
                      className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-slate-950 font-black text-xs py-3 px-4 rounded-xl transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 mt-1 disabled:opacity-50"
                    >
                      {isSaving ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                          <span>جاري تدوين وحفظ العملية...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4 text-slate-950" />
                          <span>حفظ العملية وأرشفة بون المقاصة {user ? "وجوجل شيت" : ""}</span>
                        </>
                      )}
                    </button>

                    {/* Custom Feedback Alerts */}
                    {saveSuccess && (
                      <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-2.5 rounded-lg text-[11px] font-bold text-center animate-pulse">
                        🟢 تم تدوين وحفظ بون التسوية والعملية بالكامل بنجاح!
                      </div>
                    )}
                    {saveError && (
                      <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-2.5 rounded-lg text-[11px] font-bold text-center border-dashed">
                        ⚠️ {saveError}
                      </div>
                    )}
                  </div>

                </div>

                {/* Info status banner */}
                <div className="bg-amber-500/5 border border-amber-500/10 rounded-xl p-3.5 mt-4 text-[11px] text-gray-400 text-right dir-rtl leading-relaxed">
                  💡 تنبيه: يتم تحديث الحسابات والتسوية تلقائياً بمجرد تغيير أي مؤشر. هذا البرنامج معد للاستعمال اليومي لشركات ومؤسسات تجارة المعادن الثمينة تحت مظلة <strong>مؤسسة بيراميدز جولد</strong>.
                </div>

              </div>

            </div>

          </div>
        )}

        {/* ==================== PAGE 3: Global Ounce Pricing to Gram 21K Calculator ==================== */}
        {activePage === "global-pricing" && (
          <div id="page-global-pricing" className="flex flex-col gap-4 animated fadeIn">
            
            {/* Quick Header Navigation Tip */}
            <div className="flex items-center justify-between bg-[#161a25] p-3 rounded-xl border border-[#2a2e39]/60">
              <button
                onClick={() => setActivePage("prices")}
                className="text-xs text-gray-400 hover:text-amber-400 flex items-center gap-1 bg-[#0f121d] px-3 py-1.5 rounded-lg border border-[#2a2e39]/50 transition-all font-bold"
              >
                <span>العودة لشاشة رسم الأسعار البياني</span>
                <ChevronLeft className="w-4 h-4 rotate-180" />
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">الصفحة الحالية:</span>
                <span className="text-xs text-amber-400 font-bold bg-amber-500/10 px-2.5 py-0.5 rounded">تسعير عيار 21 من البورصة العالمية</span>
              </div>
            </div>

            {/* Immersive Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              
              {/* Left Column: Settlement Receipt & Analytical Explainer (5 Columns) */}
              <div className="lg:col-span-12 xl:col-span-5 flex flex-col gap-6">
                
                {/* 1. Styled Premium printable Gold Pricing Receipt */}
                <div className="relative bg-[#161a25] rounded-2xl border border-amber-500/30 p-6 shadow-2xl overflow-hidden">
                  
                  {/* Decorative corner accents */}
                  <div className="absolute top-0 right-0 w-16 h-16 border-t-2 border-r-2 border-amber-500/40 rounded-tr-2xl"></div>
                  <div className="absolute top-0 left-0 w-16 h-16 border-t-2 border-l-2 border-amber-500/40 rounded-tl-2xl"></div>
                  <div className="absolute bottom-0 right-0 w-16 h-16 border-b-2 border-r-2 border-amber-500/40 rounded-br-2xl"></div>
                  <div className="absolute bottom-0 left-0 w-16 h-16 border-b-2 border-l-2 border-amber-500/40 rounded-bl-2xl"></div>
                  
                  {/* Top stamp */}
                  <div className="flex justify-between items-start border-b border-dashed border-slate-700 pb-4 mb-4">
                    <div className="text-right">
                      <div className="text-[10px] text-gray-400 tracking-wider">تقرير حساب وتحديد السعر</div>
                      <h4 className="text-sm font-black text-amber-400">مؤسسة بيراميدز جولد (PG)</h4>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/30">
                      <Coins className="w-4 h-4 text-amber-400" />
                    </div>
                  </div>

                  {/* Pricing Items Steps */}
                  <div className="flex flex-col gap-3.5 my-2">
                    
                    <div className="flex justify-between items-center bg-[#0f121d]/40 p-2.5 rounded-lg text-right dir-rtl">
                      <span className="text-xs text-gray-400">سعر الأونصة العالمي الفعلي:</span>
                      <span className="text-sm font-bold font-mono text-white">
                        {ouncePrice.toLocaleString(undefined, { minimumFractionDigits: 2 })} <span className="text-[10px] text-gray-500">USD</span>
                      </span>
                    </div>

                    <div className="flex justify-between items-center bg-[#0f121d]/40 p-2.5 rounded-lg text-right dir-rtl">
                      <span className="text-xs text-gray-400">سعر صرف الدولار المعتمد:</span>
                      <span className="text-sm font-bold font-mono text-white">
                        {usdToEgp.toFixed(2)} <span className="text-[10px] text-gray-500">ج.م / USD</span>
                      </span>
                    </div>

                    {customPremium > 0 && (
                      <div className="flex justify-between items-center bg-[#0f121d]/40 p-2.5 rounded-lg text-right dir-rtl">
                        <span className="text-xs text-gray-400">المصنعية / علاوة التحوط لكل جرام:</span>
                        <span className="text-sm font-bold font-mono text-amber-500">
                          +{customPremium.toLocaleString()} <span className="text-[10px] text-gray-500">ج.م</span>
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col gap-1.5 p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-right dir-rtl">
                      <span className="text-[11px] text-gray-400 font-bold">تسلسل العمليات الحسابية:</span>
                      <div className="text-[11px] text-gray-300 space-y-1 font-mono leading-relaxed">
                        <div>1. سعر الجرام (عيار 24) بالدولار = <br className="sm:hidden" /> {ouncePrice.toLocaleString()} ÷ {OUNCE_GRAMS.toFixed(4)} = <span className="text-slate-200">{gram24Usd.toFixed(4)} $</span></div>
                        <div className="mt-1">2. سعر الجرام (عيار 24) بالجنيه = <br className="sm:hidden" /> {gram24Usd.toFixed(4)} × {usdToEgp} = <span className="text-slate-200">{gram24Egp.toLocaleString(undefined, { maximumFractionDigits: 2 })} ج.م</span></div>
                        <div className="mt-1">3. سعر الجرام (عيار 21) الصافي = <br className="sm:hidden" /> {gram24Egp.toLocaleString(undefined, { maximumFractionDigits: 2 })} × 0.875 = <span className="text-amber-400 font-bold">{baseGram21Egp.toLocaleString(undefined, { maximumFractionDigits: 2 })} ج.م</span></div>
                      </div>
                    </div>

                    {/* Divider line */}
                    <div className="border-t border-dashed border-slate-700/80 my-1"></div>

                    {/* Highly highlighted output weight */}
                    <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-xl flex flex-col gap-1 text-center">
                      <span className="text-[11px] text-gray-400 font-bold">السعر النهائي المقدر لجرام عيار 21:</span>
                      <span className="text-3xl font-black font-mono text-amber-400">
                        {finalGram21Egp.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs font-normal font-sans text-gray-300">ج.م للجرام</span>
                      </span>
                    </div>

                    {/* Active Action Button to link the state */}
                    <button
                      onClick={applyPriceToCalculator}
                      className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-slate-950 font-black text-xs py-3 px-4 rounded-xl transition-all shadow-lg shadow-amber-500/15 flex items-center justify-center gap-2 mt-2 group"
                    >
                      <span>اعتماد هذا السعر تلقائياً في حاسبة التحييف</span>
                      <ChevronLeft className="w-4 h-4 text-slate-950 group-hover:-translate-x-1 transition-transform" />
                    </button>

                  </div>

                  {/* Stamp seal at bottom */}
                  <div className="mt-4 pt-4 border-t border-slate-700/60 flex items-center justify-between text-[10px] text-gray-500">
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-amber-500 inline-block animate-pulse"></span>
                      <span>سند تسعير معتمد ومحلي</span>
                    </div>
                    <div className="font-mono">Pyramids Gold {new Date().toLocaleDateString("ar-EG")}</div>
                  </div>

                </div>

                {/* Educational Box */}
                <div className="bg-[#161a25] rounded-xl border border-[#2a2e39]/60 p-5 flex flex-col gap-3">
                  <h3 className="text-xs font-bold text-gray-300 flex items-center gap-2">
                    <Info className="w-4 h-4 text-blue-400" />
                    شرح معادلة التسعير الدولية للعيارات المحلية
                  </h3>
                  <div className="text-xs text-gray-400 space-y-2.5 leading-relaxed text-right dir-rtl">
                    <p>
                      <strong>لماذا نقسم على {OUNCE_GRAMS.toFixed(4)} ونضرب في 0.875؟</strong>
                    </p>
                    <p>
                      1. الأونصة (أو تروي أونصة) هي المقياس الدولي المتعارف عليه في بورصة نيويورك ولندن لتسعير المعادن النفيسة، وتزن بدقة <span className="text-white font-bold">{OUNCE_GRAMS.toFixed(5)} جراماً</span> من الذهب خالص النقاوة (عيار 24).
                    </p>
                    <p>
                      2. عيار 21 المحلي يحتوي على نقاء قدره طردياً <span className="text-white font-bold">875 سهماً</span> من أصل 1000 سهم (أي 87.5% ذهب صافي و 12.5% معادن أخرى كالمرج السكك أو النحاس)، ولهذا نضرب السعر المحسوب لعيار 24 بالمعامِل <span className="text-amber-400 font-bold">0.875</span> للوصول لسعر جرام عيار 21.
                    </p>
                  </div>
                </div>

              </div>

              {/* Right Column: Interaction Input controls (7 Columns) */}
              <div className="lg:col-span-12 xl:col-span-7 bg-[#161a25] rounded-2xl border border-[#2a2e39] p-5 md:p-6 shadow-xl flex flex-col gap-6 justify-between">
                
                <div className="flex flex-col gap-5">
                  
                  {/* Header */}
                  <div className="border-b border-[#2a2e39] pb-4">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-widest flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      إعداد معايير تسعير الذهب العالمي
                    </span>
                    <h2 className="text-base text-white font-bold mt-1">
                      حساب تسعير عيار 21 تلقائياً بالجنيه
                    </h2>
                    <p className="text-xs text-gray-400 mt-1">أدخل القيم في مربعات النص المتاحة لتوليف المعادل السعري وتحديث بون تصفية الأسعار فورياً.</p>
                  </div>

                  {/* 1. Ounce International Price Input (دولار أمريكي) */}
                  <div className="bg-[#0f121d] p-4 rounded-xl border border-slate-800 flex flex-col gap-2">
                    <label className="text-xs font-bold text-gray-300 flex justify-between items-center">
                      <span className="flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-amber-500" />
                        <span>سعر أونصة الذهب العالمي (دولار أمريكي):</span>
                      </span>
                      <span className="text-amber-400 font-mono text-[10px] select-none">(مثال: 2315)</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={ouncePrice || ""}
                        onChange={(e) => setOuncePrice(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full bg-[#131722] text-white font-mono text-base font-bold py-3 px-4 rounded-xl border border-slate-700/80 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-right pr-12"
                        placeholder="أدخل سعر الأونصة بالدولار..."
                      />
                      <span className="absolute right-4 top-3.5 text-xs text-gray-500 font-bold">USD</span>
                    </div>
                  </div>

                  {/* 2. USD to EGP Exchange rate */}
                  <div className="bg-[#0f121d] p-4 rounded-xl border border-slate-800 flex flex-col gap-2">
                    <label className="text-xs font-bold text-gray-300 flex justify-between items-center">
                      <span className="flex items-center gap-1.5">
                        <DollarSign className="w-4 h-4 text-emerald-500" />
                        <span>سعر صرف الدولار مقابل الجنيه (ج.م):</span>
                      </span>
                      <span className="text-emerald-400 font-mono text-[10px] select-none">(مثال: 47.80)</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={usdToEgp || ""}
                        onChange={(e) => setUsdToEgp(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full bg-[#131722] text-white font-mono text-base font-bold py-3 px-4 rounded-xl border border-slate-700/80 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-right pr-12"
                        placeholder="أدخل سعر الصرف..."
                      />
                      <span className="absolute right-4 top-3.5 text-xs text-gray-500 font-bold">EGP</span>
                    </div>
                  </div>

                  {/* 3. Maker fee / Premium */}
                  <div className="bg-[#0f121d] p-4 rounded-xl border border-slate-800 flex flex-col gap-2">
                    <label className="text-xs font-bold text-gray-300 flex justify-between items-center">
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-500" />
                        <span>منظومة التحوط والمصنعية المضافة للجرام (اختياري):</span>
                      </span>
                      <span className="text-gray-500 font-mono text-[10px] select-none">(يمكن تركه 0)</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        value={customPremium || ""}
                        onChange={(e) => setCustomPremium(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full bg-[#131722] text-white font-mono text-base font-bold py-3 px-4 rounded-xl border border-slate-700/80 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-right pr-12"
                        placeholder="0"
                      />
                      <span className="absolute right-4 top-3.5 text-xs text-slate-500 font-bold">ج.م / جرام</span>
                    </div>
                  </div>

                </div>

                {/* Bottom interactive recommendation */}
                <div className="bg-amber-500/5 border border-amber-500/10 rounded-xl p-4 mt-6 text-right dir-rtl leading-relaxed text-xs text-gray-400">
                  📌 <strong>ملاحظة تسعيرية:</strong> هذه الحاسبة تتبع المعادلة القياسية المعمول بها في الصاغة المصرية والعالمية لربط سعر الأونصة الفوري بسعر الجرام عيار 21 دون احتساب فوارق العرض والطلب المحلي المتغيرين.
                </div>

              </div>
              
            </div>

          </div>
        )}

        {/* ==================== PAGE 4: Complete Transaction Records & Reports (سجل العمليات) ==================== */}
        {activePage === "history" && (
          <div id="page-transaction-history" className="flex flex-col gap-4 animated fadeIn">
            
            {/* Page Header */}
            <div className="bg-gradient-to-r from-amber-500/10 to-transparent border-r-4 border-amber-500 p-4 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md">
              <div>
                <h1 className="text-white font-bold text-base md:text-lg flex items-center gap-2">
                  <History className="w-5 h-5 text-amber-500" />
                  <span>أرشيف وسجل العمليات الموحد - مؤسسة بيراميدز جولد</span>
                </h1>
                <p className="text-xs text-gray-400 mt-0.5">
                  جميع عمليات مقاصة وتحييف الذهب الحسابية محفوظة ومزامنة بطريقة احترافية مع شيت اكسل والسجل الداخلي.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {user ? (
                  <button
                    onClick={() => fetchSheetRecords()}
                    disabled={isLoadingHistory}
                    className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-lg"
                  >
                    <RefreshCw className={`w-4 h-4 ${isLoadingHistory ? "animate-spin" : ""}`} />
                    <span>تحديث ومزامنة Google Sheets</span>
                  </button>
                ) : (
                  <button
                    onClick={handleGoogleSignIn}
                    className="bg-slate-800 hover:bg-slate-700 text-white px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5"
                  >
                    <span>ربط Google Sheets لتفعيل المزامنة</span>
                  </button>
                )}
              </div>
            </div>

            {/* Config Sync Status Card */}
            {user && spreadsheetId && (
              <div className="bg-[#161a25]/60 border border-emerald-500/20 px-4 py-3 rounded-xl text-xs flex justify-between items-center shadow-inner">
                <div className="flex items-center gap-2 flex-wrap text-right dir-rtl">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-gray-300">الملف السحابي نشط ويعمل حالياً: </span>
                  <span className="text-emerald-400 font-mono font-bold mr-1">سجل تسويات ومعاملات الذهب - Pyramids Gold</span>
                </div>
                <a 
                  href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`} 
                  target="_blank" 
                  rel="noreferrer" 
                  className="text-amber-400 hover:underline font-bold flex items-center gap-1"
                >
                  <span>افتح جدول Google Sheets الأصلي</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {/* Quick Metrics Statistics Overview */}
            {(() => {
              const activeRecords = user && historyRecords.length > 0 ? historyRecords : localHistory;
              const totalOps = activeRecords.length;
              const totalWeight = activeRecords.reduce((sum, r) => sum + r.weight, 0);
              const totalSettled = activeRecords.reduce((sum, r) => sum + r.actualValue, 0);
              const totalPure = activeRecords.reduce((sum, r) => sum + r.pureGoldWeight, 0);

              return (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-[#161a25] p-4 rounded-xl border border-slate-800 flex flex-col gap-1 text-right">
                    <span className="text-[10px] text-gray-500 font-bold">عدد التسويات الحسابية:</span>
                    <span className="text-xl font-black font-mono text-amber-400">{totalOps} <span className="text-xs font-sans text-gray-400 font-medium">معاملة</span></span>
                  </div>
                  <div className="bg-[#161a25] p-4 rounded-xl border border-slate-800 flex flex-col gap-1 text-right">
                    <span className="text-[10px] text-gray-500 font-bold">إجمالي أوزان الذهب المسلّم:</span>
                    <span className="text-xl font-black font-mono text-white">{totalWeight.toFixed(3)} <span className="text-xs font-sans text-gray-400 font-medium">جرام</span></span>
                  </div>
                  <div className="bg-[#161a25] p-4 rounded-xl border border-slate-800 flex flex-col gap-1 text-right">
                    <span className="text-[10px] text-gray-500 font-bold">إجمالي نقدية المقاصة والتسوية:</span>
                    <span className="text-xl font-black font-mono text-emerald-400">{totalSettled.toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="text-xs font-sans text-gray-400 font-medium">ج.م</span></span>
                  </div>
                  <div className="bg-[#161a25] p-4 rounded-xl border border-slate-800 flex flex-col gap-1 text-right">
                    <span className="text-[10px] text-gray-500 font-bold">إجمالي كمية الذهب الصافي الخالص:</span>
                    <span className="text-xl font-black font-mono text-amber-500">{totalPure.toFixed(3)} <span className="text-xs font-sans text-gray-400 font-medium">جرام عيار 24</span></span>
                  </div>
                </div>
              );
            })()}

            {/* Table or Empty State Box */}
            <div className="bg-[#161a25] rounded-2xl border border-slate-800/80 p-4 md:p-6 shadow-xl flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-xs font-bold text-gray-200 flex items-center gap-2">
                  <Database className="w-4 h-4 text-amber-500" />
                  <span>قائمة بونات التصفية والعمليات ({user ? "عرض من Google Sheets" : "سجل محلي مؤقت"})</span>
                </h3>
                {localHistory.length > 0 && !user && (
                  <button
                    onClick={() => {
                      if (confirm("هل تريد بالتأكيد تصفير وحذف جميع السجلات المحلية الفورية؟")) {
                        setLocalHistory([]);
                      }
                    }}
                    className="text-[10px] text-red-400 hover:text-red-300 hover:bg-red-500/10 px-2 py-1 rounded border border-red-500/20 font-bold"
                  >
                    تصفير السجل المحلي
                  </button>
                )}
              </div>

              {isLoadingHistory ? (
                <div className="py-12 flex flex-col items-center justify-center gap-3">
                  <RefreshCw className="w-8 h-8 text-amber-500 animate-spin" />
                  <span className="text-xs text-gray-400 font-bold">جاري تحميل المعاملات المحدثة من Google Sheets...</span>
                </div>
              ) : historyError && user ? (
                <div className="py-8 text-center flex flex-col items-center gap-2">
                  <span className="text-red-400 font-bold text-xs">⚠️ {historyError}</span>
                  <button 
                    onClick={() => fetchSheetRecords()} 
                    className="text-[11px] text-amber-400 hover:underline font-bold"
                  >
                    انقر هنا لإعادة المحاولة ومزامنة الاتصال
                  </button>
                </div>
              ) : (user && historyRecords.length === 0) || (!user && localHistory.length === 0) ? (
                <div className="py-16 text-center text-gray-500 flex flex-col items-center gap-4 max-w-md mx-auto">
                  <div className="w-12 h-12 rounded-full bg-slate-900 border border-dashed border-slate-700 flex items-center justify-center">
                    <Calculator className="w-6 h-6 text-slate-500" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-300">لا توجد عمليات مقيدة حالياً</h4>
                    <p className="text-xs text-gray-400 mt-1 leading-relaxed text-right">
                      هذا السجل يوثّق كل الحسابات التي تنفذها وتضغط فيها على "حفظ العملية". قم بإجراء جولة حسابية في حاسبة التحييف واحفظها!
                    </p>
                  </div>
                  <button
                    onClick={() => setActivePage("calculator")}
                    className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/25 text-xs font-bold px-4 py-2 rounded-lg transition-all"
                  >
                    الذهاب لحاسبة التحييف الآن
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right dir-rtl border-collapse min-w-[900px] text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-gray-400 font-bold bg-[#0f121d]/40 rounded-lg">
                        <th className="p-3">التاريخ والوقت</th>
                        <th className="p-3">اسم العميل</th>
                        <th className="p-3">الوزن المسلّم (جرام)</th>
                        <th className="p-3">عيار القطعة (سهم)</th>
                        <th className="p-3 font-medium">العيار الصافي بعد الخصم</th>
                        <th className="p-3 text-amber-400">الوزن المكافئ (21ك)</th>
                        <th className="p-3">سعر جرام 21ك</th>
                        <th className="p-3 text-red-400">خصم المعمل والتحليل</th>
                        <th className="p-3 text-emerald-400">نقدية التسوية والمقاصة</th>
                        <th className="p-3 text-left">التوثيق والمصدر</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono text-gray-300">
                      {(user && historyRecords.length > 0 ? historyRecords : localHistory).map((record, index) => (
                        <tr key={index} className="hover:bg-slate-900/40 transition-all">
                          <td className="p-3 whitespace-nowrap text-gray-400 font-sans">{record.timestamp}</td>
                          <td className="p-3 whitespace-nowrap font-sans font-bold text-white">{record.customerName}</td>
                          <td className="p-3 font-bold text-gray-100">{record.weight.toFixed(3)} جرام</td>
                          <td className="p-3 text-amber-400 font-bold">{record.currentShares} سهم</td>
                          <td className="p-3 text-gray-400 font-sans">
                            {record.adjustedShares} سهم
                            {record.rawShareDeduction > 0 && <span className="text-[10px] text-red-400 mr-1">(خصم {Math.floor(record.rawShareDeduction/3)})</span>}
                          </td>
                          <td className="p-3 font-bold text-amber-400">{record.standardizedWeight.toFixed(3)} جرام</td>
                          <td className="p-3">{record.gramPrice.toLocaleString()} ج.م</td>
                          <td className="p-3 text-red-400 font-sans font-bold">-{record.analysisDeduction.toLocaleString()} ج.م</td>
                          <td className="p-3 text-emerald-400 font-bold text-sm">
                            {record.actualValue.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ج.م
                          </td>
                          <td className="p-3 text-left">
                            {user && historyRecords.length > 0 ? (
                              <span className="bg-emerald-500/10 text-emerald-400 font-bold font-sans text-[10px] px-2 py-0.5 rounded border border-emerald-500/20">
                                سحابي Google Sheet 🟢
                              </span>
                            ) : (
                              <span className="bg-slate-800 text-slate-400 font-bold font-sans text-[10px] px-2 py-0.5 rounded border border-slate-700">
                                محلي مؤقت 📂
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  
                  {!user && localHistory.length > 0 && (
                    <div className="mt-4 p-3.5 bg-amber-500/5 rounded-xl border border-amber-500/10 text-right dir-rtl leading-relaxed flex flex-col sm:flex-row gap-3 items-center justify-between text-xs text-gray-300">
                      <span>💡 <strong>ملاحظة هامة:</strong> هذه البيانات محفوظة في متصفحك محلياً فقط. للحفظ الآمن والدائم في ملف جوجل إكسل والوصول إليها من كل الأجهزة، قم بربط حساب جوجل من أعلى أو من صفحة الحاسبة.</span>
                      <button
                        onClick={handleGoogleSignIn}
                        className="bg-[#24292e] text-amber-400 hover:text-amber-300 border border-amber-500/20 font-bold px-3 py-1.5 rounded-lg whitespace-nowrap"
                      >
                        ربط حساب جوجل الآن
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>
        )}

      </main>

      {/* 4. Bottom Footer */}
      <footer id="dashboard-footer" className="bg-[#161a25] border-t border-[#2a2e39]/80 py-4 px-6 text-center text-xs text-gray-500 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="dir-rtl text-right sm:text-left">
          © {new Date().getFullYear()} لوحة مقاصة وأسعار الذهب المباشرة - بيراميدز جولد (PG). الأسعار والرسوم البيانية مدعومة بالكامل وبث مباشر من TradingView للتحوط الصحيح والمعتمد رسمياً.
        </p>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 text-emerald-400 font-semibold text-[11px]">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
            شبكة الأسواق: نشطة ومحدثة
          </span>
        </div>
      </footer>
    </div>
  );
}
