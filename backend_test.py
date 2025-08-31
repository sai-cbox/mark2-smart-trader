import requests
import sys
import time
from datetime import datetime
import json

class StockScreeningAPITester:
    def __init__(self, base_url="https://coderunner-app-1.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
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
                expected_message = "Stock Screening API Ready"
                if data.get("message") == expected_message:
                    self.log_test("API Root Endpoint", True, f"Status: {response.status_code}, Message: {data.get('message')}")
                else:
                    self.log_test("API Root Endpoint", False, f"Unexpected message: {data.get('message')}")
            else:
                self.log_test("API Root Endpoint", False, f"Status: {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("API Root Endpoint", False, f"Exception: {str(e)}")

    def test_stock_screen_endpoint(self):
        """Test stock screening endpoint"""
        try:
            print("🔍 Testing stock screening endpoint (this may take 30+ seconds)...")
            start_time = time.time()
            
            response = requests.get(f"{self.api_url}/stocks/screen", timeout=60)
            elapsed_time = time.time() - start_time
            
            success = response.status_code == 200
            
            if success:
                data = response.json()
                
                # Validate response structure
                required_fields = ['top_stocks', 'total_analyzed', 'analysis_time', 'last_updated']
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Stock Screen Response Structure", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate top_stocks data
                top_stocks = data.get('top_stocks', [])
                if not isinstance(top_stocks, list):
                    self.log_test("Stock Screen Top Stocks", False, "top_stocks is not a list")
                    return
                
                if len(top_stocks) == 0:
                    self.log_test("Stock Screen Top Stocks", False, "No stocks returned")
                    return
                
                # Validate individual stock data
                stock_fields = ['symbol', 'name', 'price', 'change_percent', 'signal_strength', 'buy_signals', 'risk_level']
                first_stock = top_stocks[0]
                missing_stock_fields = [field for field in stock_fields if field not in first_stock]
                
                if missing_stock_fields:
                    self.log_test("Stock Data Structure", False, f"Missing stock fields: {missing_stock_fields}")
                else:
                    self.log_test("Stock Data Structure", True, f"All required fields present")
                
                # Validate data types and ranges
                validation_errors = []
                for i, stock in enumerate(top_stocks[:3]):  # Check first 3 stocks
                    if not isinstance(stock.get('signal_strength'), (int, float)) or not (0 <= stock.get('signal_strength') <= 100):
                        validation_errors.append(f"Stock {i+1}: Invalid signal_strength")
                    
                    if stock.get('risk_level') not in ['Low', 'Medium', 'High']:
                        validation_errors.append(f"Stock {i+1}: Invalid risk_level")
                    
                    if not isinstance(stock.get('buy_signals'), list):
                        validation_errors.append(f"Stock {i+1}: buy_signals not a list")
                
                if validation_errors:
                    self.log_test("Stock Data Validation", False, "; ".join(validation_errors))
                else:
                    self.log_test("Stock Data Validation", True, "All stock data valid")
                
                # Performance check
                if elapsed_time > 45:
                    self.log_test("Stock Screen Performance", False, f"Too slow: {elapsed_time:.2f}s (>45s)")
                else:
                    self.log_test("Stock Screen Performance", True, f"Completed in {elapsed_time:.2f}s")
                
                # Summary
                self.log_test("Stock Screen Endpoint", True, 
                    f"Returned {len(top_stocks)} stocks, analyzed {data.get('total_analyzed')} stocks, took {data.get('analysis_time')}")
                
                return data
                
            else:
                self.log_test("Stock Screen Endpoint", False, f"Status: {response.status_code}", response.text)
                
        except requests.exceptions.Timeout:
            self.log_test("Stock Screen Endpoint", False, "Request timed out (>60s)")
        except Exception as e:
            self.log_test("Stock Screen Endpoint", False, f"Exception: {str(e)}")

    def test_individual_stock_endpoint(self):
        """Test individual stock details endpoint"""
        test_symbols = ['AAPL', 'MSFT', 'GOOGL', 'INVALID_SYMBOL']
        
        for symbol in test_symbols:
            try:
                response = requests.get(f"{self.api_url}/stocks/{symbol}", timeout=30)
                
                if symbol == 'INVALID_SYMBOL':
                    # Should return 404 or 500 for invalid symbol
                    success = response.status_code in [404, 500]
                    self.log_test(f"Individual Stock - {symbol}", success, 
                        f"Status: {response.status_code} (expected 404/500)")
                else:
                    success = response.status_code == 200
                    if success:
                        data = response.json()
                        required_fields = ['symbol', 'name', 'price', 'signal_strength']
                        missing_fields = [field for field in required_fields if field not in data]
                        
                        if missing_fields:
                            self.log_test(f"Individual Stock - {symbol}", False, f"Missing fields: {missing_fields}")
                        else:
                            self.log_test(f"Individual Stock - {symbol}", True, 
                                f"Price: ${data.get('price'):.2f}, Signal: {data.get('signal_strength')}")
                    else:
                        self.log_test(f"Individual Stock - {symbol}", False, f"Status: {response.status_code}")
                        
            except Exception as e:
                self.log_test(f"Individual Stock - {symbol}", False, f"Exception: {str(e)}")

    def test_cors_headers(self):
        """Test CORS configuration"""
        try:
            response = requests.options(f"{self.api_url}/stocks/screen")
            cors_headers = {
                'Access-Control-Allow-Origin': response.headers.get('Access-Control-Allow-Origin'),
                'Access-Control-Allow-Methods': response.headers.get('Access-Control-Allow-Methods'),
                'Access-Control-Allow-Headers': response.headers.get('Access-Control-Allow-Headers')
            }
            
            has_cors = any(cors_headers.values())
            self.log_test("CORS Headers", has_cors, f"Headers: {cors_headers}")
            
        except Exception as e:
            self.log_test("CORS Headers", False, f"Exception: {str(e)}")

    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Stock Screening API Tests")
        print("=" * 50)
        
        # Basic connectivity
        self.test_api_root()
        
        # Core functionality
        screen_data = self.test_stock_screen_endpoint()
        
        # Individual stock endpoint
        self.test_individual_stock_endpoint()
        
        # CORS configuration
        self.test_cors_headers()
        
        # Print summary
        print("=" * 50)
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
        
        return self.tests_passed == self.tests_run

def main():
    tester = StockScreeningAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())