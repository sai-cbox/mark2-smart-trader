import React, { useState, useEffect } from "react";
import "./App.css";
import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Components
const LoginForm = ({ onLogin }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [initialCapital, setInitialCapital] = useState(100000);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const endpoint = isRegister ? "/auth/register" : "/auth/login";
      const data = isRegister 
        ? { email, password, username, initial_capital: initialCapital }
        : { email, password };

      const response = await axios.post(`${API}${endpoint}`, data);
      
      localStorage.setItem("token", response.data.access_token);
      onLogin(response.data.access_token);
    } catch (err) {
      setError(err.response?.data?.detail || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            📈 Stock Trading Assistant
          </h1>
          <p className="text-gray-600 mt-2">
            {isRegister ? "Create your account" : "Sign in to your account"}
          </p>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {isRegister && (
            <div>
              <label className="block text-sm font-medium text-gray-700">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {isRegister && (
            <div>
              <label className="block text-sm font-medium text-gray-700">Initial Capital ($)</label>
              <input
                type="number"
                min="1000"
                max="10000000"
                value={initialCapital}
                onChange={(e) => setInitialCapital(Number(e.target.value))}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400"
          >
            {loading ? "Processing..." : (isRegister ? "Create Account" : "Sign In")}
          </button>
        </form>

        <div className="text-center mt-6">
          <button
            onClick={() => setIsRegister(!isRegister)}
            className="text-blue-600 hover:text-blue-800 text-sm"
          >
            {isRegister ? "Already have an account? Sign in" : "Don't have an account? Sign up"}
          </button>
        </div>
      </div>
    </div>
  );
};

const Navigation = ({ activeTab, setActiveTab, onLogout }) => {
  const tabs = [
    { id: "recommendations", label: "📊 Recommendations", icon: "📊" },
    { id: "historical", label: "📈 Last Week", icon: "📈" },
    { id: "watchlist", label: "👁️ Watchlist", icon: "👁️" },
    { id: "portfolio", label: "💼 Portfolio", icon: "💼" },
    { id: "trading", label: "💰 Trading", icon: "💰" },
    { id: "alerts", label: "🔔 Sell Alerts", icon: "🔔" },
    { id: "api", label: "🔧 API Docs", icon: "🔧" }
  ];

  return (
    <nav className="bg-white shadow-lg">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center py-4">
          <h1 className="text-2xl font-bold text-gray-900">📈 Trading Assistant</h1>
          
          <div className="flex space-x-6">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  activeTab === tab.id
                    ? "bg-blue-600 text-white"
                    : "text-gray-600 hover:text-blue-600 hover:bg-blue-50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={onLogout}
            className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors"
          >
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
};

const RecommendationsTab = ({ token }) => {
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchRecommendations();
  }, []);

  const fetchRecommendations = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/stocks/recommendations`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRecommendations(response.data.recommendations);
    } catch (err) {
      setError("Failed to fetch recommendations");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">📊 Buy Recommendations</h2>
        <p className="text-gray-600">MACD bullish signals from your watchlist + top S&P 500 stocks</p>
        <button
          onClick={fetchRecommendations}
          className="mt-4 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          Refresh Data
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {recommendations.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-gray-500 mb-4">
            <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Buy Signals Detected</h3>
          <p className="text-gray-500">No stocks are currently showing bullish MACD crossover signals.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {recommendations.map((stock, index) => (
            <div key={stock.symbol} className="bg-white rounded-lg shadow-lg p-6 hover:shadow-xl transition-shadow">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">{stock.symbol}</h3>
                  <p className="text-gray-600 text-sm">{stock.name}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-gray-900">${stock.current_price.toFixed(2)}</p>
                  <p className={`text-sm font-medium ${stock.change_percent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {stock.change_percent >= 0 ? '+' : ''}{stock.change_percent.toFixed(2)}%
                  </p>
                </div>
              </div>

              <div className="mb-4">
                <div className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-xs font-medium inline-block">
                  🚀 BUY SIGNAL
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-gray-700">MACD Analysis:</h4>
                <div className="text-xs text-gray-600 space-y-1">
                  <div>MACD: {stock.macd_data.macd_line.toFixed(4)}</div>
                  <div>Signal: {stock.macd_data.signal_line.toFixed(4)}</div>
                  <div>Histogram: {stock.macd_data.histogram.toFixed(4)}</div>
                  <div className="text-green-600 font-medium">✅ Bullish Crossover Detected</div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-gray-200">
                <div className="text-xs text-gray-500">
                  Signal Time: {new Date(stock.signal_time).toLocaleString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const PortfolioTab = ({ token }) => {
  const [portfolio, setPortfolio] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPortfolio();
  }, []);

  const fetchPortfolio = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/portfolio`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPortfolio(response.data);
    } catch (err) {
      console.error("Error fetching portfolio:", err);
      
      // Handle authentication errors
      if (err.response?.status === 401) {
        setPortfolio({
          error: "Authentication failed. Please log in again.",
          positions: [],
          cash_balance: 0,
          total_portfolio_value: 0,
          total_account_value: 0,
          total_profit_loss: 0,
          total_return_percent: 0,
          initial_capital: 0
        });
      } else {
        setPortfolio({
          error: err.response?.data?.detail || "Failed to load portfolio",
          positions: [],
          cash_balance: 0,
          total_portfolio_value: 0,
          total_account_value: 0,
          total_profit_loss: 0,
          total_return_percent: 0,
          initial_capital: 0
        });
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!portfolio) {
    return (
      <div className="text-center py-12">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          <p className="font-bold">Failed to Load Portfolio</p>
          <p>Please try refreshing or logging in again.</p>
        </div>
        <button
          onClick={fetchPortfolio}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  if (portfolio.error) {
    return (
      <div className="text-center py-12">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          <p className="font-bold">Portfolio Error</p>
          <p>{portfolio.error}</p>
        </div>
        <button
          onClick={fetchPortfolio}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">💼 Portfolio Overview</h2>
        <button
          onClick={fetchPortfolio}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          Refresh Portfolio
        </button>
      </div>

      {/* Portfolio Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow p-6 text-center">
          <div className="text-3xl font-bold text-blue-600">${portfolio.total_account_value.toLocaleString()}</div>
          <div className="text-gray-600">Total Account Value</div>
        </div>
        <div className="bg-white rounded-lg shadow p-6 text-center">
          <div className="text-3xl font-bold text-green-600">${portfolio.cash_balance.toLocaleString()}</div>
          <div className="text-gray-600">Cash Balance</div>
        </div>
        <div className="bg-white rounded-lg shadow p-6 text-center">
          <div className="text-3xl font-bold text-purple-600">${portfolio.total_portfolio_value.toLocaleString()}</div>
          <div className="text-gray-600">Portfolio Value</div>
        </div>
        <div className="bg-white rounded-lg shadow p-6 text-center">
          <div className={`text-3xl font-bold ${portfolio.total_return_percent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {portfolio.total_return_percent >= 0 ? '+' : ''}{portfolio.total_return_percent.toFixed(2)}%
          </div>
          <div className="text-gray-600">Total Return</div>
        </div>
      </div>

      {/* Positions */}
      <div>
        <h3 className="text-xl font-bold text-gray-900 mb-4">Current Positions</h3>
        
        {portfolio.positions.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <div className="text-gray-500 mb-4">
              <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Positions</h3>
            <p className="text-gray-500">Start trading to build your portfolio!</p>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Symbol</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Quantity</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Avg Cost</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Current Price</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Current Value</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">P&L</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">P&L %</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {portfolio.positions.map((position) => (
                  <tr key={position.symbol}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {position.symbol}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {position.quantity}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      ${position.average_cost.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      ${position.current_price?.toFixed(2) || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      ${position.current_value?.toFixed(2) || 'N/A'}
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm ${
                      position.profit_loss >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {position.profit_loss >= 0 ? '+' : ''}${position.profit_loss?.toFixed(2) || '0.00'}
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm ${
                      position.profit_loss_percent >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {position.profit_loss_percent >= 0 ? '+' : ''}{position.profit_loss_percent?.toFixed(2) || '0.00'}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const TradingTab = ({ token }) => {
  const [symbol, setSymbol] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [tradeType, setTradeType] = useState("BUY");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const executeTrade = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await axios.post(`${API}/trading/execute`, {
        symbol: symbol.toUpperCase(),
        trade_type: tradeType,
        quantity: parseInt(quantity)
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setMessage(response.data.message);
      setSymbol("");
      setQuantity(1);
    } catch (err) {
      setError(err.response?.data?.detail || "Trade execution failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">💰 Execute Trade</h2>
        <p className="text-gray-600">Buy or sell stocks with simulated cash</p>
      </div>

      {message && (
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
          {message}
        </div>
      )}

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      <div className="bg-white rounded-lg shadow-lg p-8">
        <form onSubmit={executeTrade} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Stock Symbol</label>
            <input
              type="text"
              required
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="e.g., AAPL"
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Trade Type</label>
            <select
              value={tradeType}
              onChange={(e) => setTradeType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="BUY">Buy</option>
              <option value="SELL">Sell</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Quantity</label>
            <input
              type="number"
              min="1"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400"
          >
            {loading ? "Executing..." : `${tradeType} ${quantity} shares of ${symbol || 'STOCK'}`}
          </button>
        </form>
      </div>
    </div>
  );
};

const ApiDocumentationTab = ({ token }) => {
  const [testResults, setTestResults] = useState({});
  const [loading, setLoading] = useState(false);

  const apiEndpoints = [
    {
      category: "Authentication",
      endpoints: [
        {
          method: "POST",
          path: "/api/auth/register",
          description: "Register a new user account",
          params: "email, username, password, initial_capital",
          auth: false,
          example: "Register with $100,000 starting capital"
        },
        {
          method: "POST",
          path: "/api/auth/login",
          description: "Login to existing account",
          params: "email, password",
          auth: false,
          example: "Get JWT token for API access"
        }
      ]
    },
    {
      category: "Stock Analysis & Recommendations",
      endpoints: [
        {
          method: "GET",
          path: "/api/stocks/recommendations",
          description: "Get current buy recommendations based on MACD signals",
          params: "None",
          auth: false,
          example: "Real-time buy signals from monitored stocks"
        },
        {
          method: "GET",
          path: "/api/analysis/historical-week",
          description: "Analyze last week's market data for buy signals",
          params: "None",
          auth: false,
          example: "Historical MACD crossovers from Monday-Friday"
        },
        {
          method: "GET",
          path: "/api/stocks/{symbol}/macd",
          description: "Get MACD data for a specific stock symbol",
          params: "symbol (path parameter)",
          auth: false,
          example: "MACD analysis for AAPL, TSLA, etc."
        }
      ]
    },
    {
      category: "Watchlist Management",
      endpoints: [
        {
          method: "GET",
          path: "/api/watchlist",
          description: "Get user's watchlist with current stock data",
          params: "None",
          auth: true,
          example: "List of personally monitored stocks"
        },
        {
          method: "POST",
          path: "/api/watchlist/manage",
          description: "Add or remove stocks from watchlist",
          params: "symbol, action (ADD/REMOVE)",
          auth: true,
          example: "Add AAPL or remove TSLA from watchlist"
        }
      ]
    },
    {
      category: "Portfolio & Trading",
      endpoints: [
        {
          method: "GET",
          path: "/api/portfolio",
          description: "Get user's portfolio with P&L calculations",
          params: "None",
          auth: true,
          example: "Current positions, cash balance, total returns"
        },
        {
          method: "POST",
          path: "/api/trading/execute",
          description: "Execute buy or sell orders with virtual cash",
          params: "symbol, trade_type (BUY/SELL), quantity",
          auth: true,
          example: "Buy 10 shares of AAPL at market price"
        },
        {
          method: "GET",
          path: "/api/trades/history",
          description: "Get user's complete trade history",
          params: "None",
          auth: true,
          example: "All past buy/sell transactions"
        }
      ]
    },
    {
      category: "Alerts & Signals",
      endpoints: [
        {
          method: "GET",
          path: "/api/signals/sell-alerts",
          description: "Get sell signals for user's owned stocks",
          params: "None",
          auth: true,
          example: "MACD bearish crossovers for portfolio positions"
        }
      ]
    },
    {
      category: "Monitoring Control",
      endpoints: [
        {
          method: "POST",
          path: "/api/monitoring/start",
          description: "Start continuous stock monitoring (every 3 minutes)",
          params: "None",
          auth: false,
          example: "Begin real-time MACD analysis"
        },
        {
          method: "POST",
          path: "/api/monitoring/stop",
          description: "Stop continuous monitoring",
          params: "None",
          auth: false,
          example: "Pause real-time analysis"
        },
        {
          method: "GET",
          path: "/api/monitoring/status",
          description: "Check current monitoring status",
          params: "None",
          auth: false,
          example: "See if monitoring is active/inactive"
        }
      ]
    }
  ];

  const testEndpoint = async (endpoint) => {
    const key = `${endpoint.method}_${endpoint.path}`;
    setLoading(true);
    
    try {
      const headers = {};
      if (endpoint.auth && token) {
        headers.Authorization = `Bearer ${token}`;
      }

      let response;
      const fullUrl = `${API}${endpoint.path.replace('{symbol}', 'AAPL')}`;
      
      if (endpoint.method === 'GET') {
        response = await axios.get(fullUrl, { headers });
      } else if (endpoint.method === 'POST') {
        // Sample POST data based on endpoint
        let data = {};
        if (endpoint.path.includes('watchlist/manage')) {
          data = { symbol: 'AAPL', action: 'ADD' };
        } else if (endpoint.path.includes('trading/execute')) {
          data = { symbol: 'AAPL', trade_type: 'BUY', quantity: 1 };
        }
        response = await axios.post(fullUrl, data, { headers });
      }

      setTestResults(prev => ({
        ...prev,
        [key]: {
          status: 'success',
          statusCode: response.status,
          data: response.data,
          timestamp: new Date().toLocaleTimeString()
        }
      }));
    } catch (error) {
      setTestResults(prev => ({
        ...prev,
        [key]: {
          status: 'error',
          statusCode: error.response?.status || 'Network Error',
          data: error.response?.data || { error: error.message },
          timestamp: new Date().toLocaleTimeString()
        }
      }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">🔧 API Documentation</h2>
        <p className="text-gray-600">Complete list of all available API endpoints</p>
      </div>

      {/* API Base URL */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="font-semibold text-blue-800 mb-2">Base URL:</h3>
        <code className="text-blue-700 bg-blue-100 px-2 py-1 rounded">{API}</code>
        <p className="text-blue-600 text-sm mt-2">
          All endpoints are prefixed with <code>/api</code> for proper routing
        </p>
      </div>

      {/* API Categories */}
      {apiEndpoints.map((category, categoryIndex) => (
        <div key={categoryIndex} className="bg-white rounded-lg shadow-lg p-6">
          <h3 className="text-xl font-bold text-gray-900 mb-4">{category.category}</h3>
          
          <div className="space-y-4">
            {category.endpoints.map((endpoint, endpointIndex) => {
              const key = `${endpoint.method}_${endpoint.path}`;
              const result = testResults[key];
              
              return (
                <div key={endpointIndex} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center space-x-3">
                      <span className={`px-2 py-1 rounded text-xs font-mono font-bold ${
                        endpoint.method === 'GET' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {endpoint.method}
                      </span>
                      <code className="text-gray-800 font-mono">{endpoint.path}</code>
                      {endpoint.auth && (
                        <span className="px-2 py-1 rounded text-xs bg-yellow-100 text-yellow-800">
                          🔒 Auth Required
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => testEndpoint(endpoint)}
                      disabled={loading || (endpoint.auth && !token)}
                      className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                        endpoint.auth && !token
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                      }`}
                    >
                      {loading ? 'Testing...' : 'Test'}
                    </button>
                  </div>
                  
                  <p className="text-gray-700 mb-2">{endpoint.description}</p>
                  
                  <div className="text-sm space-y-1">
                    <div><strong>Parameters:</strong> <code className="text-gray-600">{endpoint.params}</code></div>
                    <div><strong>Example:</strong> <span className="text-gray-600">{endpoint.example}</span></div>
                  </div>

                  {/* Test Results */}
                  {result && (
                    <div className="mt-3 p-3 rounded-lg bg-gray-50">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium">Test Result:</span>
                        <div className="flex items-center space-x-2">
                          <span className={`px-2 py-1 rounded text-xs ${
                            result.status === 'success' 
                              ? 'bg-green-100 text-green-800' 
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {result.statusCode}
                          </span>
                          <span className="text-xs text-gray-500">{result.timestamp}</span>
                        </div>
                      </div>
                      <pre className="text-xs bg-white p-2 rounded border overflow-x-auto">
                        {JSON.stringify(result.data, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* Additional Information */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
        <h4 className="text-sm font-semibold text-yellow-800 mb-2">📚 Technical Details:</h4>
        <ul className="text-sm text-yellow-700 space-y-1">
          <li>• <strong>Authentication:</strong> JWT tokens via Authorization: Bearer header</li>
          <li>• <strong>Rate Limiting:</strong> Built-in delays to respect stock API limits</li>
          <li>• <strong>MACD Analysis:</strong> 12-period EMA, 26-period EMA, 9-period Signal Line</li>
          <li>• <strong>Real-time Monitoring:</strong> Checks watchlist + top 50 S&P stocks every 3 minutes</li>
          <li>• <strong>Historical Analysis:</strong> Uses actual market data from yfinance API</li>
          <li>• <strong>Database:</strong> MongoDB for storing users, trades, signals, and stock data</li>
        </ul>
      </div>

      {/* System Status */}
      <div className="bg-green-50 border border-green-200 rounded-lg p-6">
        <h4 className="text-sm font-semibold text-green-800 mb-2">🚀 System Capabilities:</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-green-700">
          <div>
            <strong>Real-time Features:</strong>
            <ul className="ml-4 mt-1 space-y-1">
              <li>• MACD signal detection</li>
              <li>• Portfolio P&L tracking</li>
              <li>• Continuous monitoring</li>
              <li>• Live stock data</li>
            </ul>
          </div>
          <div>
            <strong>Trading Simulation:</strong>
            <ul className="ml-4 mt-1 space-y-1">
              <li>• Virtual cash trading</li>
              <li>• Position management</li>
              <li>• Trade history</li>
              <li>• Performance analytics</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

const HistoricalAnalysisTab = ({ token }) => {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchHistoricalAnalysis = async () => {
    try {
      setLoading(true);
      setError("");
      console.log("Fetching historical analysis...");
      
      const response = await axios.get(`${API}/analysis/historical-week`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log("Historical analysis received:", response.data);
      
      setAnalysis(response.data);
    } catch (err) {
      console.error("Error fetching historical analysis:", err);
      setError(err.response?.data?.detail || "Failed to fetch historical analysis");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">📈 Historical Analysis</h1>
            <p className="text-gray-600">Analyzing last week's stock data for buy signals...</p>
          </div>
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">📈 Last Week's Buy Signals</h2>
        <p className="text-gray-600">MACD analysis from actual market data (Monday-Friday)</p>
        <button
          onClick={fetchHistoricalAnalysis}
          disabled={loading}
          className="mt-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white px-6 py-2 rounded-lg transition-colors"
        >
          {loading ? "Analyzing..." : analysis ? "Re-analyze Last Week" : "Analyze Last Week"}
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          <p className="font-bold">Analysis Error</p>
          <p>{error}</p>
        </div>
      )}

      {analysis && (
        <>
          {/* Analysis Summary */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600">{analysis.week_period}</div>
                <div className="text-gray-600">Analysis Period</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600">{analysis.total_stocks_analyzed}</div>
                <div className="text-gray-600">Stocks Analyzed</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600">{analysis.buy_signals_found}</div>
                <div className="text-gray-600">Buy Signals Found</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-orange-600">
                  {analysis.buy_signals_found > 0 ? ((analysis.buy_signals_found / analysis.total_stocks_analyzed) * 100).toFixed(1) : 0}%
                </div>
                <div className="text-gray-600">Success Rate</div>
              </div>
            </div>
            
            <div className="mt-6 p-4 bg-blue-50 rounded-lg">
              <h3 className="font-semibold text-blue-800 mb-2">Analysis Summary:</h3>
              <p className="text-blue-700 text-sm">{analysis.analysis_summary}</p>
              <p className="text-blue-600 text-xs mt-2">
                <strong>Methodology:</strong> {analysis.methodology}
              </p>
            </div>
          </div>

          {/* Buy Recommendations */}
          {analysis.buy_recommendations.length > 0 ? (
            <div>
              <h3 className="text-xl font-bold text-gray-900 mb-4">
                📊 Buy Signals from Last Week ({analysis.week_days})
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {analysis.buy_recommendations.map((stock, index) => (
                  <div key={stock.symbol} className="bg-white rounded-lg shadow-lg p-6 hover:shadow-xl transition-shadow">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-xl font-bold text-gray-900">{stock.symbol}</h3>
                        <p className="text-gray-600 text-sm truncate max-w-48">{stock.name}</p>
                        {stock.sector && (
                          <p className="text-gray-500 text-xs mt-1">{stock.sector}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-gray-900">${stock.price_at_signal.toFixed(2)}</p>
                        <p className={`text-sm font-medium ${stock.change_percent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {stock.change_percent >= 0 ? '+' : ''}{stock.change_percent.toFixed(2)}%
                        </p>
                      </div>
                    </div>

                    <div className="mb-4">
                      <div className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-xs font-medium inline-block">
                        🚨 {stock.signal_day} Signal
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        Signal Date: {stock.signal_date}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold text-gray-700">MACD Data:</h4>
                      <div className="text-xs text-gray-600 space-y-1">
                        <div>MACD: {stock.macd_data.macd_line.toFixed(4)}</div>
                        <div>Signal: {stock.macd_data.signal_line.toFixed(4)}</div>
                        <div className="text-green-600 font-medium">
                          Histogram: +{stock.macd_data.histogram.toFixed(4)} ✅
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>Volume: {(stock.volume / 1000000).toFixed(1)}M</span>
                        {stock.market_cap && (
                          <span>Mkt Cap: ${(stock.market_cap / 1000000000).toFixed(1)}B</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="text-gray-500 mb-4">
                <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Buy Signals Last Week</h3>
              <p className="text-gray-500">No MACD bullish crossovers were detected in last week's market data.</p>
            </div>
          )}

          {/* Educational Note */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
            <h4 className="text-sm font-semibold text-yellow-800 mb-2">📚 Understanding This Analysis:</h4>
            <ul className="text-sm text-yellow-700 space-y-1">
              <li>• This shows <strong>actual buy signals</strong> that occurred in last week's market data</li>
              <li>• Each signal represents a moment when MACD crossed above the Signal line</li>
              <li>• These are historical signals - past performance doesn't guarantee future results</li>
              <li>• Use this to understand how the MACD system works with real market data</li>
              <li>• The current system monitors stocks in real-time for similar crossovers</li>
            </ul>
          </div>
        </>
      )}
    </div>
  );
};

const WatchlistTab = ({ token }) => {
  const [watchlist, setWatchlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newSymbol, setNewSymbol] = useState("");
  const [addingSymbol, setAddingSymbol] = useState(false);
  const [message, setMessage] = useState("");
  const [monitoringStatus, setMonitoringStatus] = useState("inactive");

  useEffect(() => {
    fetchWatchlist();
    fetchMonitoringStatus();
  }, []);

  const fetchWatchlist = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/watchlist`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setWatchlist(response.data.watchlist);
    } catch (err) {
      console.error("Error fetching watchlist:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMonitoringStatus = async () => {
    try {
      const response = await axios.get(`${API}/monitoring/status`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMonitoringStatus(response.data.status);
    } catch (err) {
      console.error("Error fetching monitoring status:", err);
    }
  };

  const addToWatchlist = async (e) => {
    e.preventDefault();
    if (!newSymbol.trim()) return;

    setAddingSymbol(true);
    setMessage("");

    try {
      const response = await axios.post(`${API}/watchlist/manage`, {
        symbol: newSymbol.toUpperCase(),
        action: "ADD"
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setMessage(response.data.message);
      setNewSymbol("");
      fetchWatchlist();
    } catch (err) {
      setMessage(err.response?.data?.detail || "Failed to add symbol");
    } finally {
      setAddingSymbol(false);
    }
  };

  const removeFromWatchlist = async (symbol) => {
    try {
      const response = await axios.post(`${API}/watchlist/manage`, {
        symbol: symbol,
        action: "REMOVE"
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setMessage(response.data.message);
      fetchWatchlist();
    } catch (err) {
      setMessage(err.response?.data?.detail || "Failed to remove symbol");
    }
  };

  const toggleMonitoring = async () => {
    try {
      const endpoint = monitoringStatus === "active" ? "/monitoring/stop" : "/monitoring/start";
      const response = await axios.post(`${API}${endpoint}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setMessage(response.data.message);
      setMonitoringStatus(response.data.status);
    } catch (err) {
      setMessage("Failed to toggle monitoring");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">👁️ Stock Watchlist</h2>
        <p className="text-gray-600">Monitor specific stocks for continuous MACD signals</p>
      </div>

      {/* Monitoring Status & Control */}
      <div className="bg-white rounded-lg shadow-lg p-6">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Comprehensive Stock Monitoring</h3>
            <p className="text-sm text-gray-600">
              Status: <span className={`font-medium ${monitoringStatus === 'active' ? 'text-green-600' : 'text-red-600'}`}>
                {monitoringStatus === 'active' ? '🟢 Active (Every 3 minutes)' : '🔴 Inactive'}
              </span>
            </p>
            {monitoringStatus === 'active' && (
              <div className="text-xs text-gray-500 mt-1">
                • Your Watchlist: Personal stock monitoring<br/>
                • Top 50 S&P Stocks: Market opportunity discovery
              </div>
            )}
          </div>
          <button
            onClick={toggleMonitoring}
            className={`px-6 py-2 rounded-lg font-medium transition-colors ${
              monitoringStatus === 'active'
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-green-600 hover:bg-green-700 text-white'
            }`}
          >
            {monitoringStatus === 'active' ? 'Stop Monitoring' : 'Start Monitoring'}
          </button>
        </div>
      </div>

      {/* Add Stock Form */}
      <div className="bg-white rounded-lg shadow-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Add Stock to Watchlist</h3>
        
        {message && (
          <div className={`mb-4 p-3 rounded ${
            message.includes('Added') || message.includes('started') 
              ? 'bg-green-100 border border-green-400 text-green-700'
              : message.includes('Removed') || message.includes('stopped')
              ? 'bg-yellow-100 border border-yellow-400 text-yellow-700'
              : 'bg-red-100 border border-red-400 text-red-700'
          }`}>
            {message}
          </div>
        )}

        <form onSubmit={addToWatchlist} className="flex gap-4">
          <input
            type="text"
            value={newSymbol}
            onChange={(e) => setNewSymbol(e.target.value.toUpperCase())}
            placeholder="Enter stock symbol (e.g., AAPL)"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            disabled={addingSymbol}
          />
          <button
            type="submit"
            disabled={addingSymbol || !newSymbol.trim()}
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400"
          >
            {addingSymbol ? "Adding..." : "Add Stock"}
          </button>
        </form>
      </div>

      {/* Watchlist Display */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-gray-900">Your Watchlist ({watchlist.length} stocks)</h3>
          <button
            onClick={fetchWatchlist}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Refresh Data
          </button>
        </div>

        {watchlist.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <div className="text-gray-500 mb-4">
              <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Stocks in Watchlist</h3>
            <p className="text-gray-500">Add stocks above to start monitoring for MACD signals.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {watchlist.map((stock) => (
              <div key={stock.symbol} className="bg-white rounded-lg shadow-lg p-6 hover:shadow-xl transition-shadow">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">{stock.symbol}</h3>
                    <p className="text-gray-600 text-sm">{stock.name}</p>
                    {stock.sector && (
                      <p className="text-gray-500 text-xs mt-1">{stock.sector}</p>
                    )}
                  </div>
                  <button
                    onClick={() => removeFromWatchlist(stock.symbol)}
                    className="text-red-600 hover:text-red-800 text-sm"
                    title="Remove from watchlist"
                  >
                    ✕
                  </button>
                </div>

                <div className="text-right mb-4">
                  <p className="text-2xl font-bold text-gray-900">${stock.current_price?.toFixed(2) || 'N/A'}</p>
                  <p className={`text-sm font-medium ${
                    (stock.change_percent || 0) >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {(stock.change_percent || 0) >= 0 ? '+' : ''}{(stock.change_percent || 0).toFixed(2)}%
                  </p>
                </div>

                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-gray-700">Last Updated:</h4>
                  <div className="text-xs text-gray-600">
                    {stock.last_updated ? new Date(stock.last_updated).toLocaleString() : 'No data yet'}
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="text-xs text-gray-500">
                    Volume: {stock.volume ? (stock.volume / 1000000).toFixed(1) + 'M' : 'N/A'}
                    {stock.market_cap && (
                      <span className="ml-2">
                        Mkt Cap: ${(stock.market_cap / 1000000000).toFixed(1)}B
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h4 className="text-sm font-semibold text-blue-800 mb-2">💡 How the Dual Monitoring System Works:</h4>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>• <strong>Personal Watchlist:</strong> Add stocks you want to monitor personally</li>
          <li>• <strong>Top S&P 500:</strong> System automatically monitors top 50 S&P stocks for opportunities</li>
          <li>• <strong>Comprehensive Monitoring:</strong> Checks both your watchlist AND top stocks every 3 minutes</li>
          <li>• <strong>Buy Signals:</strong> Appear in Recommendations from BOTH sources</li>
          <li>• <strong>Sell Alerts:</strong> Only for stocks you own, from any source</li>
          <li>• <strong>Smart Rate Limiting:</strong> Prevents API overload while maximizing coverage</li>
        </ul>
      </div>
    </div>
  );
};

const SellAlertsTab = ({ token }) => {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSellAlerts();
  }, []);

  const fetchSellAlerts = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/signals/sell-alerts`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAlerts(response.data.sell_alerts);
    } catch (err) {
      console.error("Error fetching sell alerts:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">🔔 Sell Alerts</h2>
        <p className="text-gray-600">MACD sell signals for your positions</p>
        <button
          onClick={fetchSellAlerts}
          className="mt-4 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          Refresh Alerts
        </button>
      </div>

      {alerts.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-gray-500 mb-4">
            <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Sell Alerts</h3>
          <p className="text-gray-500">No bearish MACD signals detected for your current holdings.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {alerts.map((alert, index) => (
            <div key={alert.symbol} className="bg-white rounded-lg shadow-lg p-6 border-l-4 border-red-500">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">{alert.symbol}</h3>
                  <p className="text-gray-600 text-sm">{alert.name}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-gray-900">${alert.current_price.toFixed(2)}</p>
                  <div className="bg-red-100 text-red-800 px-2 py-1 rounded text-xs font-medium">
                    🚨 SELL SIGNAL
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="text-sm text-gray-600">
                    <div>Owned: {alert.quantity_owned} shares</div>
                    <div>Avg Cost: ${alert.average_cost.toFixed(2)}</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-gray-700">MACD Analysis:</h4>
                  <div className="text-xs text-gray-600 space-y-1">
                    <div>MACD: {alert.macd_data.macd_line.toFixed(4)}</div>
                    <div>Signal: {alert.macd_data.signal_line.toFixed(4)}</div>
                    <div>Histogram: {alert.macd_data.histogram.toFixed(4)}</div>
                    <div className="text-red-600 font-medium">❌ Bearish Crossover Detected</div>
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-200">
                  <div className="text-xs text-gray-500">
                    Signal Time: {new Date(alert.signal_time).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Main App Component
function App() {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [activeTab, setActiveTab] = useState("recommendations");

  const handleLogin = (newToken) => {
    setToken(newToken);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setToken(null);
  };

  if (!token) {
    return <LoginForm onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation activeTab={activeTab} setActiveTab={setActiveTab} onLogout={handleLogout} />
      
      <div className="container mx-auto px-4 py-8">
        {activeTab === "recommendations" && <RecommendationsTab token={token} />}
        {activeTab === "historical" && <HistoricalAnalysisTab token={token} />}
        {activeTab === "watchlist" && <WatchlistTab token={token} />}
        {activeTab === "portfolio" && <PortfolioTab token={token} />}
        {activeTab === "trading" && <TradingTab token={token} />}
        {activeTab === "alerts" && <SellAlertsTab token={token} />}
        {activeTab === "api" && <ApiDocumentationTab token={token} />}
      </div>

      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="container mx-auto px-4 py-6 text-center text-sm text-gray-500">
          <p>⚠️ This is a simulated trading environment for educational purposes only.</p>
          <p>Not financial advice. Always do your own research before real investing.</p>
        </div>
      </footer>
    </div>
  );
}

export default App;