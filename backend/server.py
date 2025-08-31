from fastapi import FastAPI, APIRouter, HTTPException, Depends, BackgroundTasks, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any, Union
import uuid
from datetime import datetime, timedelta
import yfinance as yf
import pandas as pd
import numpy as np
import asyncio
from concurrent.futures import ThreadPoolExecutor
import ta
import time
import schedule
import threading
from passlib.context import CryptContext
from jose import JWTError, jwt
import bcrypt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
SECRET_KEY = os.environ.get('SECRET_KEY', 'your-secret-key-here')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 480  # 8 hours instead of 30 minutes
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Create the main app without a prefix
app = FastAPI(title="Stock Trading Assistant", version="1.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Thread pool for CPU-intensive tasks
thread_pool = ThreadPoolExecutor(max_workers=4)

# Top 100 popular stocks for analysis
TOP_100_STOCKS = [
    'AAPL', 'MSFT', 'GOOGL', 'GOOG', 'AMZN', 'NVDA', 'META', 'TSLA', 'AVGO', 'WMT',
    'LLY', 'JPM', 'V', 'XOM', 'UNH', 'MA', 'ORCL', 'HD', 'PG', 'COST',
    'JNJ', 'ABBV', 'BAC', 'CRM', 'CVX', 'KO', 'AMD', 'PEP', 'TMO', 'WFC',
    'CSCO', 'ACN', 'LIN', 'DIS', 'ABT', 'ADBE', 'DHR', 'VZ', 'COP', 'NFLX',
    'IBM', 'QCOM', 'PM', 'CMCSA', 'CAT', 'GE', 'INTU', 'TXN', 'AMAT', 'HON',
    'RTX', 'NEE', 'LOW', 'SPGI', 'UPS', 'T', 'ISRG', 'GS', 'AXP', 'MS',
    'BLK', 'SYK', 'BKNG', 'ELV', 'MDT', 'PFE', 'DE', 'ADP', 'TJX', 'BMY',
    'VRTX', 'SCHW', 'BA', 'LRCX', 'C', 'SBUX', 'GILD', 'AMT', 'MO', 'PYPL',
    'ADI', 'TMUS', 'CI', 'CB', 'SO', 'BSX', 'MDLZ', 'DUK', 'ZTS', 'EOG',
    'BDX', 'CME', 'PLD', 'SHW', 'ITW', 'AON', 'FCX', 'CSX', 'MMC', 'USB'
]

# Pydantic Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    username: str
    hashed_password: str
    initial_capital: float = 100000.0
    current_cash: float = 100000.0
    watchlist: List[str] = []  # User's stocks to monitor
    created_at: datetime = Field(default_factory=datetime.utcnow)
    is_active: bool = True

class UserCreate(BaseModel):
    email: EmailStr
    username: str
    password: str
    initial_capital: Optional[float] = 100000.0

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class WatchlistRequest(BaseModel):
    symbol: str
    action: str  # "ADD" or "REMOVE"

class Token(BaseModel):
    access_token: str
    token_type: str

class StockData(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    symbol: str
    name: str
    current_price: float
    previous_close: float
    change_percent: float
    volume: int
    market_cap: Optional[float] = None
    pe_ratio: Optional[float] = None
    sector: Optional[str] = None
    last_updated: datetime = Field(default_factory=datetime.utcnow)

class MACDData(BaseModel):
    symbol: str
    macd_line: float
    signal_line: float
    histogram: float
    ema_12: float
    ema_26: float
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class Signal(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    symbol: str
    signal_type: str  # "BUY" or "SELL"
    price: float
    macd_data: MACDData
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    is_active: bool = True

class Trade(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    symbol: str
    trade_type: str  # "BUY" or "SELL"
    quantity: int
    price: float
    total_amount: float
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class Portfolio(BaseModel):
    user_id: str
    symbol: str
    quantity: int
    average_cost: float
    current_value: float
    profit_loss: float
    profit_loss_percent: float
    last_updated: datetime = Field(default_factory=datetime.utcnow)

class HistoricalAnalysis(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    week_start: datetime
    week_end: datetime
    total_stocks_analyzed: int
    buy_signals_found: int
    buy_recommendations: List[Dict[str, Any]]
    analysis_timestamp: datetime = Field(default_factory=datetime.utcnow)

async def analyze_historical_week(start_date: datetime, end_date: datetime) -> Dict[str, Any]:
    """Analyze historical stock data for a specific week and find buy signals"""
    print(f"📊 Analyzing historical data from {start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}")
    
    # Use top 50 S&P stocks for analysis
    symbols_to_analyze = TOP_100_STOCKS[:50]
    
    buy_recommendations = []
    total_analyzed = 0
    
    for symbol in symbols_to_analyze:
        try:
            print(f"📈 Analyzing {symbol}...")
            
            # Get extended historical data (need extra days for MACD calculation)
            extended_start = start_date - timedelta(days=60)  # Get 60 days before for proper MACD
            
            stock = yf.Ticker(symbol)
            hist = stock.history(start=extended_start, end=end_date + timedelta(days=1))
            
            if hist.empty or len(hist) < 35:  # Need sufficient data for MACD
                print(f"⚠️  {symbol}: Insufficient historical data")
                continue
            
            # Calculate MACD for the entire period
            prices = hist['Close']
            if len(prices) < 35:
                continue
                
            # Calculate EMAs
            ema_12 = prices.ewm(span=12, adjust=False).mean()
            ema_26 = prices.ewm(span=26, adjust=False).mean()
            
            # Calculate MACD line
            macd_line = ema_12 - ema_26
            
            # Calculate Signal line
            signal_line = macd_line.ewm(span=9, adjust=False).mean()
            
            # Calculate Histogram
            histogram = macd_line - signal_line
            
            # Look for buy signals (MACD crosses above Signal) during the target week
            week_data = hist[start_date.strftime('%Y-%m-%d'):end_date.strftime('%Y-%m-%d')]
            if len(week_data) < 2:
                continue
                
            # Check each day in the target week for crossovers
            for i in range(1, len(week_data)):
                current_date = week_data.index[i]
                current_idx = hist.index.get_loc(current_date)
                prev_idx = current_idx - 1
                
                if prev_idx < 26:  # Need sufficient data for MACD
                    continue
                    
                current_histogram = histogram.iloc[current_idx]
                prev_histogram = histogram.iloc[prev_idx]
                
                # Buy signal: MACD crosses above Signal line (histogram goes from negative to positive)
                if prev_histogram < 0 and current_histogram > 0:
                    current_price = week_data['Close'].iloc[i]
                    prev_price = week_data['Close'].iloc[i-1] if i > 0 else current_price
                    change_percent = ((current_price - prev_price) / prev_price) * 100
                    
                    # Get stock info
                    info = stock.info
                    
                    buy_recommendation = {
                        'symbol': symbol,
                        'name': info.get('longName', symbol),
                        'signal_date': current_date.strftime('%Y-%m-%d'),
                        'signal_day': current_date.strftime('%A'),
                        'price_at_signal': float(current_price),
                        'change_percent': float(change_percent),
                        'volume': int(week_data['Volume'].iloc[i]) if not pd.isna(week_data['Volume'].iloc[i]) else 0,
                        'macd_data': {
                            'macd_line': float(macd_line.iloc[current_idx]),
                            'signal_line': float(signal_line.iloc[current_idx]),
                            'histogram': float(current_histogram),
                            'ema_12': float(ema_12.iloc[current_idx]),
                            'ema_26': float(ema_26.iloc[current_idx])
                        },
                        'sector': info.get('sector'),
                        'market_cap': info.get('marketCap')
                    }
                    
                    buy_recommendations.append(buy_recommendation)
                    print(f"🚨 BUY SIGNAL: {symbol} on {current_date.strftime('%A, %Y-%m-%d')} at ${current_price:.2f}")
                    break  # Only record first signal in the week
            
            total_analyzed += 1
            
            # Small delay to respect rate limits
            await asyncio.sleep(0.3)
            
        except Exception as e:
            print(f"❌ Error analyzing {symbol}: {e}")
            continue
    
    # Sort by signal strength (histogram value)
    buy_recommendations.sort(key=lambda x: x['macd_data']['histogram'], reverse=True)
    
    print(f"📊 Historical Analysis Complete:")
    print(f"   • Stocks Analyzed: {total_analyzed}")
    print(f"   • Buy Signals Found: {len(buy_recommendations)}")
    
    return {
        'week_start': start_date,
        'week_end': end_date,
        'total_stocks_analyzed': total_analyzed,
        'buy_signals_found': len(buy_recommendations),
        'buy_recommendations': buy_recommendations,
        'analysis_summary': f"Found {len(buy_recommendations)} MACD buy signals from {total_analyzed} stocks analyzed"
    }

class TradeRequest(BaseModel):
    symbol: str
    trade_type: str  # "BUY" or "SELL"
    quantity: int

# Authentication functions
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)  # Use the configured expiration
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = await db.users.find_one({"id": user_id})
    if user is None:
        raise credentials_exception
    return User(**user)

# MACD Calculation Functions
def calculate_ema(data: pd.Series, period: int) -> pd.Series:
    """Calculate Exponential Moving Average"""
    return data.ewm(span=period, adjust=False).mean()

def calculate_macd(prices: pd.Series, fast_period: int = 12, slow_period: int = 26, signal_period: int = 9) -> Dict[str, float]:
    """Calculate MACD indicator"""
    if len(prices) < slow_period + signal_period:
        return None
    
    # Calculate EMAs
    ema_12 = calculate_ema(prices, fast_period)
    ema_26 = calculate_ema(prices, slow_period)
    
    # Calculate MACD line
    macd_line = ema_12 - ema_26
    
    # Calculate Signal line
    signal_line = calculate_ema(macd_line, signal_period)
    
    # Calculate Histogram
    histogram = macd_line - signal_line
    
    # Return latest values
    return {
        'macd_line': float(macd_line.iloc[-1]),
        'signal_line': float(signal_line.iloc[-1]),
        'histogram': float(histogram.iloc[-1]),
        'ema_12': float(ema_12.iloc[-1]),
        'ema_26': float(ema_26.iloc[-1])
    }

def detect_macd_signals(current_macd: Dict[str, float], previous_macd: Dict[str, float]) -> Optional[str]:
    """Detect buy/sell signals based on MACD crossover"""
    if not current_macd or not previous_macd:
        return None
    
    current_histogram = current_macd['histogram']
    previous_histogram = previous_macd['histogram']
    
    # Buy signal: MACD crosses above Signal line (histogram goes from negative to positive)
    if previous_histogram < 0 and current_histogram > 0:
        return "BUY"
    
    # Sell signal: MACD crosses below Signal line (histogram goes from positive to negative)
    if previous_histogram > 0 and current_histogram < 0:
        return "SELL"
    
    return None

async def get_stock_data_with_retry(symbol: str, max_retries: int = 3) -> Optional[Dict[str, Any]]:
    """Fetch stock data with retry mechanism and rate limiting"""
    for attempt in range(max_retries):
        try:
            # Add delay to respect rate limits
            await asyncio.sleep(0.5 + (attempt * 0.5))
            
            stock = yf.Ticker(symbol)
            info = stock.info
            
            # Get historical data for MACD calculation (prefer 3 months, fallback to shorter periods)
            periods = ["3mo", "1mo", "5d"]
            hist = None
            
            for period in periods:
                try:
                    hist = stock.history(period=period)
                    if not hist.empty and len(hist) >= 26:  # Need at least 26 periods for MACD
                        break
                except:
                    continue
            
            if hist is None or hist.empty or len(hist) < 26:
                print(f"⚠️  {symbol}: Insufficient historical data")
                return None
            
            # Calculate MACD
            macd_data = calculate_macd(hist['Close'])
            if not macd_data:
                return None
            
            # Get current stock info
            current_price = float(hist['Close'].iloc[-1])
            previous_close = float(hist['Close'].iloc[-2]) if len(hist) > 1 else current_price
            change_percent = ((current_price - previous_close) / previous_close) * 100
            
            return {
                'symbol': symbol,
                'name': info.get('longName', symbol),
                'current_price': current_price,
                'previous_close': previous_close,
                'change_percent': change_percent,
                'volume': int(hist['Volume'].iloc[-1]) if not pd.isna(hist['Volume'].iloc[-1]) else 0,
                'market_cap': info.get('marketCap'),
                'pe_ratio': info.get('trailingPE'),
                'sector': info.get('sector'),
                'macd_data': macd_data,
                'data_timestamp': datetime.utcnow()
            }
            
        except Exception as e:
            print(f"❌ {symbol} attempt {attempt + 1}: {e}")
            if "rate limit" in str(e).lower() or "too many requests" in str(e).lower():
                wait_time = 5 * (attempt + 1)  # Exponential backoff
                print(f"⏱️  Rate limited, waiting {wait_time} seconds...")
                await asyncio.sleep(wait_time)
                continue
            
    print(f"❌ {symbol}: Failed after {max_retries} attempts")
    return None

async def monitor_user_watchlists():
    """Monitor all user watchlists and generate signals"""
    print("🔍 Starting user watchlist monitoring...")
    
    # Get all users with watchlists
    users = await db.users.find({"watchlist": {"$exists": True, "$ne": []}}).to_list(1000)
    
    user_symbols = set()
    if users:
        # Collect all unique symbols from all watchlists
        for user in users:
            user_symbols.update(user.get('watchlist', []))
        print(f"👁️ Monitoring {len(user_symbols)} user watchlist symbols for {len(users)} users")
    else:
        print("📝 No users with watchlists found")
    
    return await monitor_stocks(user_symbols, "User Watchlists")

async def monitor_top100_stocks():
    """Monitor top 100 S&P stocks for buy signals"""
    print("📈 Starting Top 100 S&P stock monitoring...")
    
    # Monitor top 50 stocks to avoid excessive rate limiting (can increase gradually)
    top_symbols = set(TOP_100_STOCKS[:50])
    print(f"🏆 Monitoring {len(top_symbols)} Top S&P stocks")
    
    return await monitor_stocks(top_symbols, "Top S&P 500")

async def monitor_stocks(symbols_set, source_name):
    """Generic function to monitor a set of stocks and generate signals"""
    if not symbols_set:
        print(f"📝 No symbols to monitor for {source_name}")
        return []
    
    signals_generated = []
    
    # Monitor each symbol
    for symbol in symbols_set:
        try:
            # Get current data
            current_data = await get_stock_data_with_retry(symbol)
            if not current_data:
                continue
            
            # Store stock data
            stock_data = StockData(**current_data)
            await db.stocks.update_one(
                {"symbol": symbol},
                {"$set": stock_data.dict()},
                upsert=True
            )
            
            # Get previous MACD data for signal detection
            previous_macd = await db.macd_data.find_one(
                {"symbol": symbol},
                sort=[("timestamp", -1)]
            )
            
            # Store current MACD data
            macd_data = MACDData(symbol=symbol, **current_data['macd_data'])
            await db.macd_data.insert_one(macd_data.dict())
            
            # Detect signals
            if previous_macd:
                signal_type = detect_macd_signals(current_data['macd_data'], previous_macd)
                
                if signal_type:
                    signal = Signal(
                        symbol=symbol,
                        signal_type=signal_type,
                        price=current_data['current_price'],
                        macd_data=macd_data
                    )
                    
                    await db.signals.insert_one(signal.dict())
                    signals_generated.append({
                        'symbol': symbol,
                        'signal_type': signal_type,
                        'price': current_data['current_price'],
                        'source': source_name
                    })
                    
                    print(f"🚨 {signal_type} signal generated for {symbol} at ${current_data['current_price']:.2f} ({source_name})")
            
            print(f"✅ {symbol}: ${current_data['current_price']:.2f} ({current_data['change_percent']:+.2f}%)")
            
        except Exception as e:
            print(f"❌ Error monitoring {symbol}: {e}")
    
    print(f"📊 {source_name} monitoring complete. Generated {len(signals_generated)} signals")
    return signals_generated

async def comprehensive_stock_monitoring():
    """Monitor both user watchlists AND top 100 S&P stocks"""
    print("🚀 Starting COMPREHENSIVE stock monitoring...")
    print("=" * 60)
    
    # Monitor user watchlists first (higher priority)
    watchlist_signals = await monitor_user_watchlists()
    
    # Add delay to respect rate limits
    await asyncio.sleep(2)
    
    # Monitor top 100 S&P stocks
    top100_signals = await monitor_top100_stocks()
    
    total_signals = len(watchlist_signals) + len(top100_signals)
    print(f"🎯 TOTAL SIGNALS GENERATED: {total_signals}")
    print(f"   • User Watchlists: {len(watchlist_signals)} signals")
    print(f"   • Top S&P 500: {len(top100_signals)} signals")
    print("=" * 60)
    
    return watchlist_signals + top100_signals

# Global monitoring state
monitoring_active = False
monitoring_task = None

async def start_continuous_monitoring():
    """Start continuous monitoring of user watchlists AND top 100 S&P stocks"""
    global monitoring_active, monitoring_task
    
    if monitoring_active:
        print("📊 Comprehensive monitoring already active")
        return
    
    monitoring_active = True
    print("🚀 Starting COMPREHENSIVE stock monitoring (every 3 minutes)")
    print("   • User Watchlists: Real-time monitoring")
    print("   • Top 50 S&P Stocks: Continuous opportunity discovery")
    
    async def monitoring_loop():
        while monitoring_active:
            try:
                await comprehensive_stock_monitoring()
                # Wait 3 minutes between monitoring cycles (increased to handle more stocks)
                await asyncio.sleep(180)
            except Exception as e:
                print(f"❌ Monitoring error: {e}")
                await asyncio.sleep(120)  # Wait 2 minutes on error
    
    monitoring_task = asyncio.create_task(monitoring_loop())

async def stop_continuous_monitoring():
    """Stop continuous monitoring"""
    global monitoring_active, monitoring_task
    
    monitoring_active = False
    if monitoring_task:
        monitoring_task.cancel()
        try:
            await monitoring_task
        except asyncio.CancelledError:
            pass
    print("🛑 Continuous monitoring stopped")

# Legacy function for backward compatibility with scheduler
async def analyze_all_stocks():
    """Legacy function - now calls comprehensive monitoring for compatibility"""
    return await comprehensive_stock_monitoring()

# Background task scheduler
def run_scheduled_tasks():
    """Run scheduled tasks in background"""
    def job():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        loop.run_until_complete(analyze_all_stocks())
        loop.close()
    
    schedule.every().hour.do(job)
    
    while True:
        schedule.run_pending()
        time.sleep(60)

# Start background scheduler
scheduler_thread = threading.Thread(target=run_scheduled_tasks, daemon=True)
scheduler_thread.start()

# API Routes
@api_router.get("/")
async def root():
    return {"message": "Stock Trading Assistant API Ready", "version": "1.0.0", "documentation": "/api/docs"}

@api_router.get("/docs")
async def get_api_documentation():
    """Get comprehensive API documentation with all available endpoints"""
    return {
        "api_name": "Stock Trading Assistant API",
        "version": "1.0.0",
        "description": "MACD-based stock analysis and trading simulation platform",
        "base_url": "/api",
        "authentication": "JWT Bearer tokens",
        "endpoints": {
            "authentication": [
                {
                    "method": "POST",
                    "path": "/auth/register",
                    "description": "Register a new user account",
                    "parameters": {
                        "email": "string (required)",
                        "username": "string (required)", 
                        "password": "string (required)",
                        "initial_capital": "float (optional, default: 100000)"
                    },
                    "auth_required": False,
                    "response": "JWT token"
                },
                {
                    "method": "POST", 
                    "path": "/auth/login",
                    "description": "Login to existing account",
                    "parameters": {
                        "email": "string (required)",
                        "password": "string (required)"
                    },
                    "auth_required": False,
                    "response": "JWT token"
                }
            ],
            "stock_analysis": [
                {
                    "method": "GET",
                    "path": "/stocks/recommendations", 
                    "description": "Get current buy recommendations based on MACD signals",
                    "parameters": {},
                    "auth_required": False,
                    "response": "List of stocks with bullish MACD crossovers"
                },
                {
                    "method": "GET",
                    "path": "/analysis/historical-week",
                    "description": "Analyze last week's market data for buy signals",
                    "parameters": {},
                    "auth_required": False,
                    "response": "Historical MACD analysis results"
                },
                {
                    "method": "GET",
                    "path": "/stocks/{symbol}/macd",
                    "description": "Get MACD data for specific stock",
                    "parameters": {
                        "symbol": "string (path parameter, e.g., AAPL)"
                    },
                    "auth_required": False,
                    "response": "MACD indicator data for the symbol"
                }
            ],
            "watchlist": [
                {
                    "method": "GET",
                    "path": "/watchlist",
                    "description": "Get user's watchlist with current stock data",
                    "parameters": {},
                    "auth_required": True,
                    "response": "List of user's monitored stocks"
                },
                {
                    "method": "POST",
                    "path": "/watchlist/manage", 
                    "description": "Add or remove stocks from watchlist",
                    "parameters": {
                        "symbol": "string (required)",
                        "action": "string (required: ADD or REMOVE)"
                    },
                    "auth_required": True,
                    "response": "Updated watchlist"
                }
            ],
            "trading": [
                {
                    "method": "GET",
                    "path": "/portfolio",
                    "description": "Get user's portfolio with P&L calculations", 
                    "parameters": {},
                    "auth_required": True,
                    "response": "Portfolio positions and performance"
                },
                {
                    "method": "POST",
                    "path": "/trading/execute",
                    "description": "Execute buy or sell orders with virtual cash",
                    "parameters": {
                        "symbol": "string (required)",
                        "trade_type": "string (required: BUY or SELL)",
                        "quantity": "integer (required)"
                    },
                    "auth_required": True,
                    "response": "Trade execution confirmation"
                },
                {
                    "method": "GET", 
                    "path": "/trades/history",
                    "description": "Get user's complete trade history",
                    "parameters": {},
                    "auth_required": True,
                    "response": "List of all user trades"
                }
            ],
            "alerts": [
                {
                    "method": "GET",
                    "path": "/signals/sell-alerts",
                    "description": "Get sell signals for user's owned stocks",
                    "parameters": {},
                    "auth_required": True,
                    "response": "MACD bearish crossovers for portfolio"
                }
            ],
            "monitoring": [
                {
                    "method": "POST",
                    "path": "/monitoring/start",
                    "description": "Start continuous stock monitoring",
                    "parameters": {},
                    "auth_required": False,
                    "response": "Monitoring status confirmation"
                },
                {
                    "method": "POST",
                    "path": "/monitoring/stop", 
                    "description": "Stop continuous monitoring",
                    "parameters": {},
                    "auth_required": False,
                    "response": "Monitoring status confirmation"
                },
                {
                    "method": "GET",
                    "path": "/monitoring/status",
                    "description": "Check current monitoring status",
                    "parameters": {},
                    "auth_required": False,
                    "response": "Current monitoring state"
                }
            ]
        },
        "technical_details": {
            "macd_settings": {
                "fast_ema": 12,
                "slow_ema": 26,
                "signal_ema": 9
            },
            "monitoring_frequency": "Every 3 minutes",
            "stocks_monitored": "User watchlists + Top 50 S&P 500",
            "data_source": "Yahoo Finance via yfinance",
            "database": "MongoDB",
            "authentication": "JWT with bcrypt password hashing"
        },
        "rate_limits": {
            "stock_data": "Exponential backoff with delays",
            "api_calls": "Built-in rate limiting for external APIs"
        }
    }

@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create new user
    hashed_password = get_password_hash(user_data.password)
    user = User(
        email=user_data.email,
        username=user_data.username,
        hashed_password=hashed_password,
        initial_capital=user_data.initial_capital,
        current_cash=user_data.initial_capital
    )
    
    await db.users.insert_one(user.dict())
    
    # Create access token
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.id}, expires_delta=access_token_expires
    )
    
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.post("/auth/login", response_model=Token)
async def login(user_data: UserLogin):
    user = await db.users.find_one({"email": user_data.email})
    if not user or not verify_password(user_data.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user["id"]}, expires_delta=access_token_expires
    )
    
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.get("/stocks/recommendations")
async def get_stock_recommendations():
    """Get current buy recommendations based on MACD signals"""
    # Get latest buy signals from the last 24 hours
    yesterday = datetime.utcnow() - timedelta(hours=24)
    
    buy_signals = await db.signals.find({
        "signal_type": "BUY",
        "timestamp": {"$gte": yesterday},
        "is_active": True
    }).sort("timestamp", -1).to_list(100)
    
    recommendations = []
    for signal in buy_signals:
        # Get latest stock data
        stock_data = await db.stocks.find_one({"symbol": signal["symbol"]})
        if stock_data:
            recommendations.append({
                "symbol": signal["symbol"],
                "name": stock_data["name"],
                "current_price": stock_data["current_price"],
                "change_percent": stock_data["change_percent"],
                "signal_time": signal["timestamp"],
                "macd_data": signal["macd_data"]
            })
    
    return {
        "recommendations": recommendations,
        "count": len(recommendations),
        "message": "Buy recommendations based on MACD bullish crossover" if recommendations else "No buy signals detected in the last 24 hours"
    }

@api_router.get("/stocks/{symbol}/macd")
async def get_stock_macd(symbol: str):
    """Get MACD data for a specific stock"""
    # Get latest MACD data
    macd_data = await db.macd_data.find_one(
        {"symbol": symbol.upper()},
        sort=[("timestamp", -1)]
    )
    
    if not macd_data:
        raise HTTPException(status_code=404, detail="MACD data not found for this symbol")
    
    # Get stock data
    stock_data = await db.stocks.find_one({"symbol": symbol.upper()})
    
    # Convert ObjectIds to strings and clean up the data
    if macd_data and "_id" in macd_data:
        del macd_data["_id"]
    if stock_data and "_id" in stock_data:
        del stock_data["_id"]
    
    return {
        "symbol": symbol.upper(),
        "stock_data": stock_data,
        "macd_data": macd_data
    }

@api_router.post("/trading/execute")
async def execute_trade(trade_request: TradeRequest, current_user: User = Depends(get_current_user)):
    """Execute a simulated trade"""
    symbol = trade_request.symbol.upper()
    
    # Get current stock price
    stock_data = await db.stocks.find_one({"symbol": symbol})
    if not stock_data:
        raise HTTPException(status_code=404, detail="Stock not found")
    
    current_price = stock_data["current_price"]
    total_amount = current_price * trade_request.quantity
    
    # Get user's current cash and portfolio
    user = await db.users.find_one({"id": current_user.id})
    current_cash = user["current_cash"]
    
    if trade_request.trade_type == "BUY":
        # Check if user has enough cash
        if current_cash < total_amount:
            raise HTTPException(status_code=400, detail="Insufficient funds")
        
        # Update user's cash
        new_cash = current_cash - total_amount
        await db.users.update_one(
            {"id": current_user.id},
            {"$set": {"current_cash": new_cash}}
        )
        
        # Update portfolio
        existing_position = await db.portfolio.find_one({
            "user_id": current_user.id,
            "symbol": symbol
        })
        
        if existing_position:
            # Update existing position
            new_quantity = existing_position["quantity"] + trade_request.quantity
            new_average_cost = ((existing_position["average_cost"] * existing_position["quantity"]) + total_amount) / new_quantity
            
            await db.portfolio.update_one(
                {"user_id": current_user.id, "symbol": symbol},
                {"$set": {
                    "quantity": new_quantity,
                    "average_cost": new_average_cost,
                    "last_updated": datetime.utcnow()
                }}
            )
        else:
            # Create new position
            portfolio_item = Portfolio(
                user_id=current_user.id,
                symbol=symbol,
                quantity=trade_request.quantity,
                average_cost=current_price,
                current_value=total_amount,
                profit_loss=0.0,
                profit_loss_percent=0.0
            )
            await db.portfolio.insert_one(portfolio_item.dict())
    
    else:  # SELL
        # Check if user owns the stock
        position = await db.portfolio.find_one({
            "user_id": current_user.id,
            "symbol": symbol
        })
        
        if not position or position["quantity"] < trade_request.quantity:
            raise HTTPException(status_code=400, detail="Insufficient shares to sell")
        
        # Update user's cash
        new_cash = current_cash + total_amount
        await db.users.update_one(
            {"id": current_user.id},
            {"$set": {"current_cash": new_cash}}
        )
        
        # Update portfolio
        new_quantity = position["quantity"] - trade_request.quantity
        if new_quantity == 0:
            # Remove position completely
            await db.portfolio.delete_one({
                "user_id": current_user.id,
                "symbol": symbol
            })
        else:
            # Update position
            await db.portfolio.update_one(
                {"user_id": current_user.id, "symbol": symbol},
                {"$set": {
                    "quantity": new_quantity,
                    "last_updated": datetime.utcnow()
                }}
            )
    
    # Record the trade
    trade = Trade(
        user_id=current_user.id,
        symbol=symbol,
        trade_type=trade_request.trade_type,
        quantity=trade_request.quantity,
        price=current_price,
        total_amount=total_amount
    )
    await db.trades.insert_one(trade.dict())
    
    return {
        "message": f"Successfully executed {trade_request.trade_type} order",
        "trade": trade.dict(),
        "new_cash_balance": new_cash if trade_request.trade_type == "BUY" else new_cash
    }

@api_router.get("/portfolio")
async def get_portfolio(current_user: User = Depends(get_current_user)):
    """Get user's portfolio with current profit/loss"""
    positions = await db.portfolio.find({"user_id": current_user.id}).to_list(100)
    
    total_value = 0
    total_profit_loss = 0
    
    for position in positions:
        # Clean up ObjectId
        if "_id" in position:
            del position["_id"]
            
        # Get current stock price
        stock_data = await db.stocks.find_one({"symbol": position["symbol"]})
        if stock_data:
            current_price = stock_data["current_price"]
            current_value = current_price * position["quantity"]
            cost_basis = position["average_cost"] * position["quantity"]
            profit_loss = current_value - cost_basis
            profit_loss_percent = (profit_loss / cost_basis) * 100 if cost_basis > 0 else 0
            
            # Update position with current values
            position["current_value"] = current_value
            position["profit_loss"] = profit_loss
            position["profit_loss_percent"] = profit_loss_percent
            position["current_price"] = current_price
            
            total_value += current_value
            total_profit_loss += profit_loss
    
    # Get user's cash
    user = await db.users.find_one({"id": current_user.id})
    total_account_value = total_value + user["current_cash"]
    total_return_percent = ((total_account_value - user["initial_capital"]) / user["initial_capital"]) * 100
    
    return {
        "positions": positions,
        "cash_balance": user["current_cash"],
        "total_portfolio_value": total_value,
        "total_account_value": total_account_value,
        "total_profit_loss": total_profit_loss,
        "total_return_percent": total_return_percent,
        "initial_capital": user["initial_capital"]
    }

@api_router.get("/signals/sell-alerts")
async def get_sell_alerts(current_user: User = Depends(get_current_user)):
    """Get sell signals for user's owned stocks"""
    # Get user's positions
    positions = await db.portfolio.find({"user_id": current_user.id}).to_list(100)
    
    if not positions:
        return {"sell_alerts": [], "count": 0, "message": "No positions to monitor"}
    
    owned_symbols = [pos["symbol"] for pos in positions]
    
    # Get recent sell signals for owned stocks
    yesterday = datetime.utcnow() - timedelta(hours=24)
    sell_signals = await db.signals.find({
        "symbol": {"$in": owned_symbols},
        "signal_type": "SELL",
        "timestamp": {"$gte": yesterday},
        "is_active": True
    }).sort("timestamp", -1).to_list(100)
    
    alerts = []
    for signal in sell_signals:
        # Find the position
        position = next((pos for pos in positions if pos["symbol"] == signal["symbol"]), None)
        if position:
            stock_data = await db.stocks.find_one({"symbol": signal["symbol"]})
            alerts.append({
                "symbol": signal["symbol"],
                "name": stock_data["name"] if stock_data else signal["symbol"],
                "current_price": stock_data["current_price"] if stock_data else signal["price"],
                "quantity_owned": position["quantity"],
                "average_cost": position["average_cost"],
                "signal_time": signal["timestamp"],
                "macd_data": signal["macd_data"]
            })
    
    return {
        "sell_alerts": alerts,
        "count": len(alerts),
        "message": f"Sell signals detected for {len(alerts)} of your holdings" if alerts else "No sell signals for your current holdings"
    }

@api_router.post("/monitoring/start")
async def start_monitoring():
    """Start continuous monitoring of all user watchlists"""
    await start_continuous_monitoring()
    return {"message": "Continuous monitoring started", "status": "active", "interval": "2 minutes"}

@api_router.post("/monitoring/stop")
async def stop_monitoring():
    """Stop continuous monitoring"""
    await stop_continuous_monitoring()
    return {"message": "Continuous monitoring stopped", "status": "inactive"}

@api_router.get("/monitoring/status")
async def get_monitoring_status():
    """Get current monitoring status"""
    return {
        "status": "active" if monitoring_active else "inactive",
        "interval": "2 minutes" if monitoring_active else None,
        "message": "Continuous monitoring is running" if monitoring_active else "Monitoring is stopped"
    }

@api_router.get("/analysis/historical-week")
async def get_historical_week_analysis():
    """Get buy recommendations from last week's historical data (Monday-Friday)"""
    try:
        # Calculate last week's dates (Monday to Friday)
        today = datetime.now()
        
        # Find last Monday
        days_since_monday = today.weekday()  # Monday = 0, Sunday = 6
        last_monday = today - timedelta(days=days_since_monday + 7)  # Go back to previous week's Monday
        last_friday = last_monday + timedelta(days=4)  # Friday is 4 days after Monday
        
        print(f"📅 Analyzing last week: {last_monday.strftime('%A, %B %d')} to {last_friday.strftime('%A, %B %d')}")
        
        # Run historical analysis
        analysis_result = await analyze_historical_week(last_monday, last_friday)
        
        # Store results in database
        historical_analysis = HistoricalAnalysis(**analysis_result)
        await db.historical_analysis.insert_one(historical_analysis.dict())
        
        return {
            "week_period": f"{last_monday.strftime('%B %d')} - {last_friday.strftime('%B %d, %Y')}",
            "week_days": f"{last_monday.strftime('%A')} to {last_friday.strftime('%A')}",
            "analysis_summary": analysis_result['analysis_summary'],
            "total_stocks_analyzed": analysis_result['total_stocks_analyzed'],
            "buy_signals_found": analysis_result['buy_signals_found'],
            "buy_recommendations": analysis_result['buy_recommendations'],
            "methodology": "MACD bullish crossover detection (MACD line crosses above Signal line)",
            "note": "This shows what buy signals would have been generated from actual market data"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Historical analysis failed: {str(e)}")

@api_router.get("/trades/history")
async def get_trade_history(current_user: User = Depends(get_current_user)):
    """Get user's trade history"""
    trades = await db.trades.find({"user_id": current_user.id}).sort("timestamp", -1).to_list(100)
    
    # Clean up ObjectIds from trades
    for trade in trades:
        if "_id" in trade:
            del trade["_id"]
    
    return {
        "trades": trades,
        "count": len(trades)
    }

@api_router.post("/watchlist/manage")
async def manage_watchlist(request: WatchlistRequest, current_user: User = Depends(get_current_user)):
    """Add or remove stocks from user's watchlist"""
    symbol = request.symbol.upper()
    action = request.action.upper()
    
    user = await db.users.find_one({"id": current_user.id})
    current_watchlist = user.get("watchlist", [])
    
    if action == "ADD":
        if symbol not in current_watchlist:
            current_watchlist.append(symbol)
            await db.users.update_one(
                {"id": current_user.id},
                {"$set": {"watchlist": current_watchlist}}
            )
            return {"message": f"Added {symbol} to watchlist", "watchlist": current_watchlist}
        else:
            return {"message": f"{symbol} already in watchlist", "watchlist": current_watchlist}
    
    elif action == "REMOVE":
        if symbol in current_watchlist:
            current_watchlist.remove(symbol)
            await db.users.update_one(
                {"id": current_user.id},
                {"$set": {"watchlist": current_watchlist}}
            )
            return {"message": f"Removed {symbol} from watchlist", "watchlist": current_watchlist}
        else:
            return {"message": f"{symbol} not in watchlist", "watchlist": current_watchlist}
    
    else:
        raise HTTPException(status_code=400, detail="Action must be 'ADD' or 'REMOVE'")

@api_router.get("/watchlist")
async def get_watchlist(current_user: User = Depends(get_current_user)):
    """Get user's current watchlist with stock data"""
    user = await db.users.find_one({"id": current_user.id})
    watchlist_symbols = user.get("watchlist", [])
    
    if not watchlist_symbols:
        return {"watchlist": [], "count": 0, "message": "Watchlist is empty"}
    
    watchlist_data = []
    for symbol in watchlist_symbols:
        # Get latest stock data
        stock_data = await db.stocks.find_one({"symbol": symbol})
        if stock_data:
            # Clean up ObjectId
            if "_id" in stock_data:
                del stock_data["_id"]
            watchlist_data.append(stock_data)
        else:
            # If no data available, add basic info
            watchlist_data.append({
                "symbol": symbol,
                "name": symbol,
                "current_price": 0.0,
                "change_percent": 0.0,
                "message": "Data not available"
            })
    
    return {
        "watchlist": watchlist_data,
        "count": len(watchlist_data),
        "symbols": watchlist_symbols
    }

@api_router.post("/monitoring/start")
async def start_monitoring(current_user: User = Depends(get_current_user)):
    """Start continuous monitoring of user watchlists"""
    await start_continuous_monitoring()
    return {"message": "Continuous monitoring started", "status": "active"}

@api_router.post("/monitoring/stop")
async def stop_monitoring(current_user: User = Depends(get_current_user)):
    """Stop continuous monitoring"""
    await stop_continuous_monitoring()
    return {"message": "Continuous monitoring stopped", "status": "inactive"}

@api_router.get("/monitoring/status")
async def get_monitoring_status():
    """Get current monitoring status"""
    global monitoring_active
    return {
        "monitoring_active": monitoring_active,
        "status": "active" if monitoring_active else "inactive"
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    print("🚀 Stock Trading Assistant API Started")
    print("📊 Background stock analysis scheduler started")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
    thread_pool.shutdown(wait=True)