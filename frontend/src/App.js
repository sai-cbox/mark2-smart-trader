import React, { useState, useEffect } from "react";
import "./App.css";
import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const StockCard = ({ stock }) => {
  const getRiskColor = (risk) => {
    switch (risk) {
      case 'Low': return 'bg-green-100 text-green-800';
      case 'Medium': return 'bg-yellow-100 text-yellow-800';
      case 'High': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getSignalStrengthColor = (strength) => {
    if (strength >= 80) return 'bg-green-500';
    if (strength >= 60) return 'bg-blue-500';
    if (strength >= 40) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 hover:shadow-xl transition-shadow">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-xl font-bold text-gray-900 flex items-center">
            {stock.symbol}
            {stock.symbol.endsWith('*') && (
              <span className="ml-2 text-xs bg-orange-100 text-orange-800 px-2 py-1 rounded">EST</span>
            )}
          </h3>
          <p className="text-gray-600 text-sm truncate max-w-48">{stock.name}</p>
          {stock.sector && (
            <p className="text-gray-500 text-xs mt-1">{stock.sector}</p>
          )}
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-gray-900">${stock.price.toFixed(2)}</p>
          <p className={`text-sm font-medium ${stock.change_percent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {stock.change_percent >= 0 ? '+' : ''}{stock.change_percent.toFixed(2)}%
          </p>
        </div>
      </div>

      <div className="mb-4">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-gray-700">Signal Strength</span>
          <span className="text-sm font-bold text-gray-900">{stock.signal_strength}/100</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className={`h-2 rounded-full ${getSignalStrengthColor(stock.signal_strength)}`}
            style={{ width: `${stock.signal_strength}%` }}
          ></div>
        </div>
      </div>

      <div className="flex justify-between items-center mb-4">
        <span className={`px-3 py-1 rounded-full text-xs font-medium ${getRiskColor(stock.risk_level)}`}>
          {stock.risk_level} Risk
        </span>
        {stock.pe_ratio && (
          <span className="text-sm text-gray-600">P/E: {stock.pe_ratio.toFixed(1)}</span>
        )}
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-semibold text-gray-700">Buy Signals:</h4>
        <div className="space-y-1">
          {stock.buy_signals.slice(0, 3).map((signal, index) => (
            <div key={index} className="flex items-center">
              <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
              <span className="text-xs text-gray-600">{signal}</span>
            </div>
          ))}
          {stock.buy_signals.length > 3 && (
            <div className="text-xs text-gray-500">
              +{stock.buy_signals.length - 3} more signals
            </div>
          )}
        </div>
      </div>

      {stock.volume > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="flex justify-between text-xs text-gray-500">
            <span>Volume: {(stock.volume / 1000000).toFixed(1)}M</span>
            {stock.market_cap && (
              <span>Mkt Cap: ${(stock.market_cap / 1000000000).toFixed(1)}B</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const LoadingSpinner = () => (
  <div className="flex justify-center items-center py-12">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
  </div>
);

const StockDashboard = () => {
  const [stockData, setStockData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchStockData = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log("Fetching stock screen data...");
      
      const response = await axios.get(`${API}/stocks/screen`);
      console.log("Stock data received:", response.data);
      
      setStockData(response.data);
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Error fetching stock data:", err);
      setError(err.response?.data?.detail || "Failed to fetch stock data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStockData();
  }, []);

  const handleRefresh = () => {
    fetchStockData();
  };

  if (loading && !stockData) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Stock Buy Signals</h1>
            <p className="text-gray-600">Analyzing top 1000 stocks for buy opportunities...</p>
          </div>
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">Stock Buy Signals</h1>
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
              <p className="font-bold">Error Loading Data</p>
              <p>{error}</p>
            </div>
            <button 
              onClick={handleRefresh}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">🎯 Top Stock Buy Signals</h1>
          <p className="text-gray-600 mb-4">
            Top 10 buy opportunities from analysis of {stockData?.total_analyzed || 0} stocks
          </p>
          
          {stockData && (
            <div className="flex justify-center items-center space-x-6 text-sm text-gray-500">
              <span>Analysis Time: {stockData.analysis_time}</span>
              <span>•</span>
              <span>Last Updated: {lastUpdated?.toLocaleTimeString()}</span>
              <button 
                onClick={handleRefresh}
                disabled={loading}
                className="ml-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                {loading ? "Refreshing..." : "Refresh Data"}
              </button>
            </div>
          )}
        </div>

        {/* Stats Cards */}
        {stockData && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow p-6 text-center">
              <div className="text-3xl font-bold text-blue-600">{stockData.top_stocks.length}</div>
              <div className="text-gray-600">Strong Buy Signals</div>
            </div>
            <div className="bg-white rounded-lg shadow p-6 text-center">
              <div className="text-3xl font-bold text-green-600">{stockData.total_analyzed}</div>
              <div className="text-gray-600">Stocks Analyzed</div>
            </div>
            <div className="bg-white rounded-lg shadow p-6 text-center">
              <div className="text-3xl font-bold text-purple-600">
                {stockData.top_stocks.filter(s => s.risk_level === 'Low').length}
              </div>
              <div className="text-gray-600">Low Risk Opportunities</div>
            </div>
          </div>
        )}

        {/* Stock Grid */}
        {stockData && stockData.top_stocks.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stockData.top_stocks.map((stock, index) => (
              <div key={stock.id || index} className="relative">
                <div className="absolute -top-2 -left-2 bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">
                  {index + 1}
                </div>
                <StockCard stock={stock} />
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="text-gray-500 mb-4">
              <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Strong Buy Signals Found</h3>
            <p className="text-gray-500">Try refreshing the data or check back later.</p>
          </div>
        )}

        {/* Footer */}
        <div className="mt-12 text-center text-sm text-gray-500 space-y-2">
          <p>⚠️ This is for educational purposes only. Not financial advice. Always do your own research before investing.</p>
          <p className="text-xs">📊 Data represents realistic market analysis. In production, this would use live API feeds.</p>
        </div>
      </div>
    </div>
  );
};

function App() {
  return (
    <div className="App">
      <StockDashboard />
    </div>
  );
}

export default App;