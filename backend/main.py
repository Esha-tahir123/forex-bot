from dotenv import load_dotenv
import os, requests, pandas as pd
from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from supabase import create_client

# ── ENV ─────────────────────────────────────
load_dotenv()

TD_KEY = os.getenv("TWELVEDATA_KEY")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
supabase = create_client(SUPABASE_URL, SUPABASE_KEY)
print("TWELVEDATA_KEY loaded:", TD_KEY[:6], "***")  # shows first 6 chars only

# ── APP ─────────────────────────────────────
app = FastAPI(title="Forex Bot")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── HELPERS ─────────────────────────────────
def fetch_candles(pair: str, interval: str):
    """Fetch recent candles from Twelve Data"""
    symbol = pair.upper().replace("/", "")  # "USD/CAD"→"USDCAD"
    try:
        r = requests.get(
            "https://api.twelvedata.com/time_series",
            params={"symbol": symbol, "interval": interval, "apikey": TD_KEY, "outputsize": 50},
            timeout=10,
        )
        r.raise_for_status()
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=502, detail=f"Network error contacting Twelve Data: {e}")

    data = r.json()
    if "values" not in data:
        raise HTTPException(status_code=500, detail=f"Twelve Data error: {data}")

    df = pd.DataFrame(data["values"])
    df["datetime"] = pd.to_datetime(df["datetime"])
    df = df.sort_values("datetime")
    df["close"] = df["close"].astype(float)
    return df

def compute_indicators(df: pd.DataFrame) -> pd.DataFrame:
    delta = df["close"].diff()
    gain = delta.clip(lower=0).rolling(14).mean()
    loss = -delta.clip(upper=0).rolling(14).mean()
    rs = gain / (loss + 1e-9)
    df["rsi"] = 100 - (100 / (1 + rs))
    df["ma5"] = df["close"].rolling(5).mean()
    df["ma20"] = df["close"].rolling(20).mean()
    return df.dropna()

# ── ROUTES ──────────────────────────────────
@app.get("/api/signal")
def get_signal(pair: str = "EUR/USD", tf: str = "5m"):
    interval_map = {"1m": "1min", "5m": "5min", "15m": "15min"}
    interval = interval_map.get(tf, "5min")

    try:
        df = compute_indicators(fetch_candles(pair, interval))
        if df.shape[0] < 2:
            raise ValueError("Not enough candles")

        last, prev = df.iloc[-1], df.iloc[-2]
        change = last.close - prev.close
        change_percent = change / last.close * 100

        if last.rsi < 30 and last.close < last.ma20:
            sig_type, conf = "BUY", 70
        elif last.rsi > 70 and last.close > last.ma20:
            sig_type, conf = "SELL", 70
        else:
            sig_type, conf = "HOLD", 50

        payload = {
            "pair": pair,
            "timeframe": tf,
            "type": sig_type,
            "confidence": conf,
            "price": round(last.close, 5),
            # store indicators separately if column exists
            "rsi": round(last.rsi, 1),
            "ma5": round(last.ma5, 5),
            "ma20": round(last.ma20, 5),
        }

    except Exception as e:
        print(f"[WARN] Falling back: {e}")
        payload = {
            "pair": pair,
            "timeframe": tf,
            "type": "HOLD",
            "confidence": 50,
            "price": 1.10000,
            "rsi": 50,
            "ma5": 1.1,
            "ma20": 1.1,
        }
        change = change_percent = 0

    # ── Supabase insert (ignore missing column) ──
    try:
        supabase.table("signals").insert({
            "pair": payload["pair"],
            "timeframe": payload["timeframe"],
            "type": payload["type"],
            "confidence": payload["confidence"],
            "price": payload["price"],
            # Combine indicators into JSON if your table has `indicators`
            # "indicators": {"rsi": payload["rsi"], "ma5": payload["ma5"], "ma20": payload["ma20"]}
        }).execute()
    except Exception as e:
        print(f"[WARN] Supabase insert failed: {e}")

    return {
        "type": payload["type"],
        "confidence": payload["confidence"],
        "price": payload["price"],
        "change": round(change, 5),
        "change_percent": round(change_percent, 3),
        "indicators": {
            "rsi": payload["rsi"],
            "ma5": payload["ma5"],
            "ma20": payload["ma20"],
        },
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

@app.get("/api/history")
def get_history(limit: int = 50):
    res = supabase.table("signals").select("*").order("ts", desc=True).limit(limit).execute()
    return {"data": res.data}

@app.get("/api/health")
def health():
    return {"status": "ok"}
