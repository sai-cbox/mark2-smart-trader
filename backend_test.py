import requests
import sys
import time
from datetime import datetime
import json

class StockTradingAPITester:
    def __init__(self, base_url="https://coderunner-app-1.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details="", response_data=None):
        """Log test results"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
        
        result = {
            'test': name,
            'success': success,
            'details': details,
            'response_data': response_data
        }
        self.test_results.append(result)
        
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {name}")
        if details:
            print(f"    Details: {details}")
        if not success and response_data:
            print(f"    Response: {response_data}")
        print()

    def test_api_root(self):
        """Test API root endpoint"""
        try:
            response = requests.get(f"{self.api_url}/", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                expected_message = "Stock Trading Assistant API Ready"
                if data.get("message") == expected_message:
                    self.log_test("API Root Endpoint", True, f"Status: {response.status_code}, Message: {data.get('message')}")
                else:
                    self.log_test("API Root Endpoint", False, f"Unexpected message: {data.get('message')}")
            else:
                self.log_test("API Root Endpoint", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("API Root Endpoint", False, f"Exception: {str(e)}")

    def test_user_registration(self):
        """Test user registration"""
        try:
            # Create unique test user
            timestamp = int(time.time())
            test_data = {
                "email": f"test{timestamp}@example.com",
                "username": f"testuser{timestamp}",
                "password": "testpass123",
                "initial_capital": 100000.0
            }
            
            response = requests.post(f"{self.api_url}/auth/register", json=test_data, timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                if "access_token" in data and "token_type" in data:
                    self.token = data["access_token"]
                    self.log_test("User Registration", True, f"Token received, type: {data['token_type']}")
                    return test_data
                else:
                    self.log_test("User Registration", False, "Missing token in response")
            else:
                self.log_test("User Registration", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("User Registration", False, f"Exception: {str(e)}")
        
        return None

    def test_user_login(self, user_data):
        """Test user login"""
        if not user_data:
            self.log_test("User Login", False, "No user data available")
            return
            
        try:
            login_data = {
                "email": user_data["email"],
                "password": user_data["password"]
            }
            
            response = requests.post(f"{self.api_url}/auth/login", json=login_data, timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                if "access_token" in data:
                    self.log_test("User Login", True, f"Login successful, token type: {data['token_type']}")
                else:
                    self.log_test("User Login", False, "Missing token in response")
            else:
                self.log_test("User Login", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("User Login", False, f"Exception: {str(e)}")

    def test_stock_recommendations(self):
        """Test stock recommendations endpoint"""
        if not self.token:
            self.log_test("Stock Recommendations", False, "No authentication token")
            return
            
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            response = requests.get(f"{self.api_url}/stocks/recommendations", headers=headers, timeout=30)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                required_fields = ['recommendations', 'count', 'message']
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Stock Recommendations", False, f"Missing fields: {missing_fields}")
                else:
                    recommendations = data.get('recommendations', [])
                    self.log_test("Stock Recommendations", True, 
                        f"Found {len(recommendations)} recommendations, message: {data['message']}")
            else:
                self.log_test("Stock Recommendations", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Stock Recommendations", False, f"Exception: {str(e)}")

    def test_portfolio_endpoint(self):
        """Test portfolio endpoint"""
        if not self.token:
            self.log_test("Portfolio Endpoint", False, "No authentication token")
            return
            
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            response = requests.get(f"{self.api_url}/portfolio", headers=headers, timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                required_fields = ['positions', 'cash_balance', 'total_portfolio_value', 'total_account_value', 'initial_capital']
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Portfolio Endpoint", False, f"Missing fields: {missing_fields}")
                else:
                    self.log_test("Portfolio Endpoint", True, 
                        f"Cash: ${data['cash_balance']:,.2f}, Portfolio: ${data['total_portfolio_value']:,.2f}, Total: ${data['total_account_value']:,.2f}")
                    return data
            else:
                self.log_test("Portfolio Endpoint", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Portfolio Endpoint", False, f"Exception: {str(e)}")
        
        return None

    def test_trading_execution(self):
        """Test trading execution"""
        if not self.token:
            self.log_test("Trading Execution", False, "No authentication token")
            return
            
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            
            # Test BUY order
            trade_data = {
                "symbol": "AAPL",
                "trade_type": "BUY",
                "quantity": 5
            }
            
            response = requests.post(f"{self.api_url}/trading/execute", json=trade_data, headers=headers, timeout=15)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                if "message" in data and "trade" in data:
                    self.log_test("Trading Execution (BUY)", True, 
                        f"Message: {data['message']}, New cash: ${data.get('new_cash_balance', 'N/A')}")
                    return True
                else:
                    self.log_test("Trading Execution (BUY)", False, "Missing required fields in response")
            else:
                self.log_test("Trading Execution (BUY)", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Trading Execution (BUY)", False, f"Exception: {str(e)}")
        
        return False

    def test_sell_alerts(self):
        """Test sell alerts endpoint"""
        if not self.token:
            self.log_test("Sell Alerts", False, "No authentication token")
            return
            
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            response = requests.get(f"{self.api_url}/signals/sell-alerts", headers=headers, timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                required_fields = ['sell_alerts', 'count', 'message']
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Sell Alerts", False, f"Missing fields: {missing_fields}")
                else:
                    alerts = data.get('sell_alerts', [])
                    self.log_test("Sell Alerts", True, 
                        f"Found {len(alerts)} sell alerts, message: {data['message']}")
            else:
                self.log_test("Sell Alerts", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Sell Alerts", False, f"Exception: {str(e)}")

    def test_macd_endpoint(self):
        """Test MACD data endpoint"""
        try:
            # Test with a popular stock
            response = requests.get(f"{self.api_url}/stocks/AAPL/macd", timeout=15)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                required_fields = ['symbol', 'macd_data']
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("MACD Endpoint", False, f"Missing fields: {missing_fields}")
                else:
                    macd_data = data.get('macd_data', {})
                    macd_fields = ['macd_line', 'signal_line', 'histogram', 'ema_12', 'ema_26']
                    missing_macd_fields = [field for field in macd_fields if field not in macd_data]
                    
                    if missing_macd_fields:
                        self.log_test("MACD Endpoint", False, f"Missing MACD fields: {missing_macd_fields}")
                    else:
                        self.log_test("MACD Endpoint", True, 
                            f"MACD: {macd_data['macd_line']:.4f}, Signal: {macd_data['signal_line']:.4f}, Histogram: {macd_data['histogram']:.4f}")
            else:
                # 404 is acceptable if no MACD data exists yet
                if response.status_code == 404:
                    self.log_test("MACD Endpoint", True, "No MACD data found (expected for new system)")
                else:
                    self.log_test("MACD Endpoint", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("MACD Endpoint", False, f"Exception: {str(e)}")

    def test_trade_history(self):
        """Test trade history endpoint"""
        if not self.token:
            self.log_test("Trade History", False, "No authentication token")
            return
            
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            response = requests.get(f"{self.api_url}/trades/history", headers=headers, timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                required_fields = ['trades', 'count']
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Trade History", False, f"Missing fields: {missing_fields}")
                else:
                    trades = data.get('trades', [])
                    self.log_test("Trade History", True, f"Found {len(trades)} trades in history")
            else:
                self.log_test("Trade History", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Trade History", False, f"Exception: {str(e)}")

    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Stock Trading Assistant API Tests")
        print("=" * 60)
        
        # Basic connectivity
        self.test_api_root()
        
        # Authentication flow
        user_data = self.test_user_registration()
        self.test_user_login(user_data)
        
        # Core functionality (requires authentication)
        self.test_stock_recommendations()
        portfolio_data = self.test_portfolio_endpoint()
        trade_success = self.test_trading_execution()
        
        # Additional endpoints
        self.test_sell_alerts()
        self.test_macd_endpoint()
        self.test_trade_history()
        
        # Print summary
        print("=" * 60)
        print(f"📊 TEST SUMMARY")
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        # Print failed tests
        failed_tests = [test for test in self.test_results if not test['success']]
        if failed_tests:
            print(f"\n❌ FAILED TESTS ({len(failed_tests)}):")
            for test in failed_tests:
                print(f"  - {test['test']}: {test['details']}")
        else:
            print(f"\n🎉 ALL TESTS PASSED!")
        
        return self.tests_passed == self.tests_run

def main():
    tester = StockTradingAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())