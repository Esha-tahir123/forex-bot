import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Minus, AlertTriangle } from 'lucide-react';

interface CurrencyPair {
  symbol: string;
  name: string;
  basePrice: number;
}

interface SignalData {
  type: 'BUY' | 'SELL' | 'HOLD';
  confidence: number;
  price: number;
  change: number;
  changePercent: number;
  timestamp: Date;
  indicators: {
    rsi: number;
    ma5: number;
    ma20: number;
  };
}

const CURRENCY_PAIRS: CurrencyPair[] = [
  { symbol: 'EUR/USD', name: 'Euro / US Dollar', basePrice: 1.0850 },
  { symbol: 'GBP/USD', name: 'British Pound / US Dollar', basePrice: 1.2650 },
  { symbol: 'USD/JPY', name: 'US Dollar / Japanese Yen', basePrice: 149.80 },
  { symbol: 'USD/CHF', name: 'US Dollar / Swiss Franc', basePrice: 0.8920 },
  { symbol: 'AUD/USD', name: 'Australian Dollar / US Dollar', basePrice: 0.6580 },
  { symbol: 'USD/CAD', name: 'US Dollar / Canadian Dollar', basePrice: 1.3750 },
  { symbol: 'NZD/USD', name: 'New Zealand Dollar / US Dollar', basePrice: 0.5980 },
  { symbol: 'EUR/GBP', name: 'Euro / British Pound', basePrice: 0.8580 },
];

const TIMEFRAMES = [
  { value: '1m', label: '1 Minute' },
  { value: '5m', label: '5 Minutes' },
  { value: '15m', label: '15 Minutes' },
];

// ➡️ Backend URL: change if backend runs on different host/port
const BACKEND_URL = 'http://127.0.0.1:8000';

const ForexTradingBot: React.FC = () => {
  const [selectedPair, setSelectedPair] = useState<CurrencyPair>(CURRENCY_PAIRS[0]);
  const [timeframe, setTimeframe] = useState('5m');
  const [signalData, setSignalData] = useState<SignalData | null>(null);
  const [signalHistory, setSignalHistory] = useState<SignalData[]>([]);
  const [isLive, setIsLive] = useState(true);

  // 🔗 Fetch signal from backend
  const fetchSignal = async (): Promise<SignalData | null> => {
    try {
      const url = new URL('/api/signal', BACKEND_URL);
      url.searchParams.set('pair', selectedPair.symbol);
      url.searchParams.set('tf', timeframe);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      return {
        type: data.type,
        confidence: data.confidence,
        price: data.price,
        change: data.change,
        changePercent: data.change_percent,
        timestamp: new Date(data.timestamp),
        indicators: {
          rsi: data.indicators.rsi,
          ma5: data.indicators.ma5,
          ma20: data.indicators.ma20,
        },
      };
    } catch (err) {
      console.error('Failed to fetch signal:', err);
      return null;
    }
  };

  // 🟢 Poll backend when live
  useEffect(() => {
    if (!isLive) return;
    let active = true;

    const poll = async () => {
      const newSignal = await fetchSignal();
      if (!active || !newSignal) return;
      setSignalData(newSignal);
      setSignalHistory((prev) => [newSignal, ...prev.slice(0, 9)]);
    };

    poll(); // first fetch immediately
    const interval = setInterval(poll, 10000); // poll every 10s
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [selectedPair, timeframe, isLive]);

  const getSignalIcon = (type: string) => {
    switch (type) {
      case 'BUY':
        return <TrendingUp className="w-4 h-4" />;
      case 'SELL':
        return <TrendingDown className="w-4 h-4" />;
      default:
        return <Minus className="w-4 h-4" />;
    }
  };

  const getSignalClass = (type: string) => {
    switch (type) {
      case 'BUY':
        return 'signal-bull pulse-bull';
      case 'SELL':
        return 'signal-bear pulse-bear';
      default:
        return 'signal-neutral';
    }
  };

  const getPriceClass = (change: number) => {
    return change >= 0 ? 'price-up' : 'price-down';
  };

  return (
    <div className="min-h-screen p-4 space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
          Forex Signal Bot
        </h1>
        <p className="text-muted-foreground">Real-time scalping signals for currency pairs</p>
      </div>

      {/* Controls */}
      <Card className="trading-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            Trading Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Currency Pair</label>
              <Select
                value={selectedPair.symbol}
                onValueChange={(value) => {
                  const pair = CURRENCY_PAIRS.find((p) => p.symbol === value);
                  if (pair) setSelectedPair(pair);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_PAIRS.map((pair) => (
                    <SelectItem key={pair.symbol} value={pair.symbol}>
                      <div>
                        <div className="font-medium">{pair.symbol}</div>
                        <div className="text-xs text-muted-foreground">{pair.name}</div>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Timeframe</label>
              <Select value={timeframe} onValueChange={setTimeframe}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIMEFRAMES.map((tf) => (
                    <SelectItem key={tf.value} value={tf.value}>
                      {tf.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Button
                variant={isLive ? 'default' : 'secondary'}
                onClick={() => setIsLive(!isLive)}
                className="w-full"
              >
                {isLive ? '🟢 Live' : '🔴 Stopped'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Current Signal */}
      {signalData && (
        <Card className="trading-card">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Current Signal - {selectedPair.symbol}</span>
              <Badge variant="secondary" className="text-xs">
                {timeframe} • {signalData.timestamp.toLocaleTimeString()}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center space-y-4">
              <div
                className={`${getSignalClass(
                  signalData.type
                )} px-8 py-4 rounded-xl flex items-center justify-center gap-3 text-lg`}
              >
                {getSignalIcon(signalData.type)}
                <span>{signalData.type}</span>
                <span className="text-sm opacity-90">{signalData.confidence}%</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center space-y-2">
                <div className="text-sm text-muted-foreground">Current Price</div>
                <div className="text-2xl font-mono font-bold">{signalData.price}</div>
              </div>
              <div className="text-center space-y-2">
                <div className="text-sm text-muted-foreground">Change</div>
                <div className={`text-xl font-mono font-bold ${getPriceClass(signalData.change)}`}>
                  {signalData.change >= 0 ? '+' : ''}
                  {signalData.change}
                </div>
              </div>
              <div className="text-center space-y-2">
                <div className="text-sm text-muted-foreground">Change %</div>
                <div
                  className={`text-xl font-mono font-bold ${getPriceClass(
                    signalData.changePercent
                  )}`}
                >
                  {signalData.changePercent >= 0 ? '+' : ''}
                  {signalData.changePercent}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-border">
              <div className="text-center space-y-2">
                <div className="text-sm text-muted-foreground">RSI</div>
                <div
                  className={`text-lg font-mono ${
                    signalData.indicators.rsi < 30
                      ? 'price-up'
                      : signalData.indicators.rsi > 70
                      ? 'price-down'
                      : 'text-foreground'
                  }`}
                >
                  {signalData.indicators.rsi}
                </div>
              </div>
              <div className="text-center space-y-2">
                <div className="text-sm text-muted-foreground">MA(5)</div>
                <div className="text-lg font-mono">{signalData.indicators.ma5}</div>
              </div>
              <div className="text-center space-y-2">
                <div className="text-sm text-muted-foreground">MA(20)</div>
                <div className="text-lg font-mono">{signalData.indicators.ma20}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Signal History */}
      {signalHistory.length > 0 && (
        <Card className="trading-card">
          <CardHeader>
            <CardTitle>Signal History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {signalHistory.slice(0, 5).map((signal, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 rounded-lg bg-secondary/20 border border-border/50"
                >
                  <div className="flex items-center gap-3">
                    <Badge className={`${getSignalClass(signal.type)} px-3 py-1`}>
                      {getSignalIcon(signal.type)}
                      <span className="ml-1">{signal.type}</span>
                    </Badge>
                    <div className="font-mono text-sm">{signal.price}</div>
                  </div>
                  <div className="text-right">
                    <div className={`font-mono text-sm ${getPriceClass(signal.changePercent)}`}>
                      {signal.changePercent >= 0 ? '+' : ''}
                      {signal.changePercent}%
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {signal.timestamp.toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ForexTradingBot;