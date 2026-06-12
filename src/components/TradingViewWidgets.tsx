import { useEffect, useRef } from "react";

interface WidgetProps {
  symbol?: string;
  theme?: "dark" | "light";
}

// 1. Ticker Tape Widget (شريط الأسعار اللحظية في الأعلى)
export function TradingViewTickerTape({ theme = "dark" }: { theme?: "dark" | "light" }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const currentContainer = containerRef.current;
    if (!currentContainer) return;

    currentContainer.innerHTML = "";
    
    // Create inner widget container
    const widgetDiv = document.createElement("div");
    widgetDiv.className = "tradingview-widget-container__widget";
    currentContainer.appendChild(widgetDiv);

    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      symbols: [
        { proName: "TVC:GOLD", description: "الذهب الفوري $" },
        { proName: "COMEX:GC1!", description: "عقود الذهب الآجلة" },
        { proName: "TVC:SILVER", description: "الفضة الفورية $" },
        { proName: "FX_IDC:USDEGP", description: "الدولار / الجنيه المصري" },
        { proName: "CAPITALCOM:DXY", description: "مؤشر الدولار الأمريكي" },
        { proName: "FX_IDC:XAUSTY", description: "الذهب / الريال السعودي" },
        { proName: "OANDA:XAUUSD", description: "الذهب مقابل الدولار" },
        { proName: "OANDA:XAUEUR", description: "الذهب مقابل اليورو" },
        { proName: "TVC:UKOIL", description: "نفط برنت الخام" }
      ],
      showSymbolLogo: true,
      colorTheme: theme,
      isTransparent: false,
      displayMode: "adaptive",
      locale: "ar"
    });
    
    currentContainer.appendChild(script);

    return () => {
      if (currentContainer) {
        currentContainer.innerHTML = "";
      }
    };
  }, [theme]);

  return (
    <div id="tv-ticker-tape-container" className="tradingview-widget-container w-full" ref={containerRef}>
      <div className="tradingview-widget-container__widget"></div>
    </div>
  );
}

// 1b. Single Quote Widget (بطاقة الأسعار اللحظية المنفردة)
export function TradingViewSingleQuote({ symbol = "FX_IDC:USDEGP", theme = "dark" }: WidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const currentContainer = containerRef.current;
    if (!currentContainer) return;

    currentContainer.innerHTML = "";

    // Create inner widget container
    const widgetDiv = document.createElement("div");
    widgetDiv.className = "tradingview-widget-container__widget";
    currentContainer.appendChild(widgetDiv);

    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-single-quote.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      symbol: symbol,
      width: "100%",
      colorTheme: theme,
      isTransparent: true,
      locale: "ar"
    });

    currentContainer.appendChild(script);

    return () => {
      if (currentContainer) {
        currentContainer.innerHTML = "";
      }
    };
  }, [symbol, theme]);

  return (
    <div id="tv-single-quote-container" className="tradingview-widget-container w-full max-w-[240px]" ref={containerRef}>
      <div className="tradingview-widget-container__widget"></div>
    </div>
  );
}

// 1c. Symbol Info Widget (تفاصيل الرمز الفني المباشر من TradingView)
export function TradingViewSymbolInfo({ symbol = "TVC:GOLD", theme = "dark" }: WidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const currentContainer = containerRef.current;
    if (!currentContainer) return;

    currentContainer.innerHTML = "";

    const widgetDiv = document.createElement("div");
    widgetDiv.className = "tradingview-widget-container__widget";
    currentContainer.appendChild(widgetDiv);

    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-symbol-info.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      symbol: symbol,
      width: "100%",
      locale: "ar",
      colorTheme: theme,
      isTransparent: true
    });

    currentContainer.appendChild(script);

    return () => {
      if (currentContainer) {
        currentContainer.innerHTML = "";
      }
    };
  }, [symbol, theme]);

  return (
    <div id="tv-symbol-info-container" className="tradingview-widget-container w-full" ref={containerRef}>
      <div className="tradingview-widget-container__widget"></div>
    </div>
  );
}


