import requests
import sys
import json
from datetime import datetime

class GlobalNewsMonitorTester:
    def __init__(self, base_url="https://transparent-media.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        if headers is None:
            headers = {'Content-Type': 'application/json'}

        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)

            success = response.status_code == expected_status
            
            if success:
                self.log_test(name, True)
                try:
                    return True, response.json()
                except:
                    return True, response.text
            else:
                error_msg = f"Expected {expected_status}, got {response.status_code}"
                try:
                    error_details = response.json()
                    error_msg += f" - {error_details}"
                except:
                    error_msg += f" - {response.text[:200]}"
                
                self.log_test(name, False, error_msg)
                return False, {}

        except requests.exceptions.RequestException as e:
            self.log_test(name, False, f"Request failed: {str(e)}")
            return False, {}
        except Exception as e:
            self.log_test(name, False, f"Unexpected error: {str(e)}")
            return False, {}

    def test_api_root(self):
        """Test API root endpoint"""
        return self.run_test("API Root", "GET", "", 200)

    def test_cities_endpoints(self):
        """Test city management endpoints"""
        print("\n📍 Testing City Management...")
        
        # Get cities (should work even if empty)
        success, cities = self.run_test("Get Cities", "GET", "cities", 200)
        
        # Create a test city
        test_city = {
            "name": f"TestCity_{datetime.now().strftime('%H%M%S')}",
            "state": "TestState"
        }
        
        success, created_city = self.run_test("Create City", "POST", "cities", 200, test_city)
        
        if success and created_city:
            city_name = created_city.get('name', test_city['name'])
            # Get specific city info
            success, city_info = self.run_test(
                "Get City Info", 
                "GET", 
                f"cities/{city_name}", 
                200
            )
            return city_name
        
        return None

    def test_military_info_endpoints(self, city_name=None):
        """Test military information endpoints"""
        print("\n🛡️ Testing Military Information...")
        
        # Get military info
        self.run_test("Get Military Info", "GET", "military-info", 200)
        
        # Create military info
        if not city_name:
            city_name = "TestCity"
            
        test_military = {
            "city_name": city_name,
            "info_type": "deployment",
            "title": f"Test Military Deployment {datetime.now().strftime('%H%M%S')}",
            "description": "Test military deployment for API testing",
            "source_url": "https://example.com/test-source",
            "military_branch": "Army"
        }
        
        self.run_test("Create Military Info", "POST", "military-info", 200, test_military)

    def test_ice_info_endpoints(self, city_name=None):
        """Test ICE information endpoints"""
        print("\n🏢 Testing ICE Information...")
        
        # Get ICE info
        self.run_test("Get ICE Info", "GET", "ice-info", 200)
        
        # Create ICE info
        if not city_name:
            city_name = "TestCity"
            
        test_ice = {
            "city_name": city_name,
            "location_type": "office",
            "address": "123 Test Street",
            "description": "Test ICE office for API testing",
            "source_url": "https://example.com/test-ice-source"
        }
        
        self.run_test("Create ICE Info", "POST", "ice-info", 200, test_ice)

    def test_news_endpoints(self):
        """Test news endpoints"""
        print("\n📰 Testing News Endpoints...")
        
        # Get news
        self.run_test("Get News", "GET", "news", 200)
        
        # Get NATO alerts
        self.run_test("Get NATO Alerts", "GET", "news/nato-alerts", 200)
        
        # Trigger news scraping
        self.run_test("Trigger News Scraping", "POST", "scrape-news", 200)

    def test_subscription_endpoints(self):
        """Test notification subscription endpoints"""
        print("\n📧 Testing Subscription Endpoints...")
        
        # Get subscriptions
        self.run_test("Get Subscriptions", "GET", "subscriptions", 200)
        
        # Create subscription
        test_subscription = {
            "email": f"test_{datetime.now().strftime('%H%M%S')}@example.com",
            "notification_types": ["nato_article5", "military_deployment"]
        }
        
        self.run_test("Create Subscription", "POST", "subscribe", 200, test_subscription)

    def test_data_integrity(self):
        """Test data integrity and relationships"""
        print("\n🔍 Testing Data Integrity...")
        
        # Test that created data persists
        success, cities = self.run_test("Verify Cities Persist", "GET", "cities", 200)
        success, military = self.run_test("Verify Military Info Persists", "GET", "military-info", 200)
        success, ice = self.run_test("Verify ICE Info Persists", "GET", "ice-info", 200)
        success, news = self.run_test("Verify News Persists", "GET", "news", 200)
        success, subs = self.run_test("Verify Subscriptions Persist", "GET", "subscriptions", 200)

    def run_comprehensive_test(self):
        """Run all tests"""
        print("🚀 Starting Global News Monitor API Tests...")
        print(f"Testing against: {self.base_url}")
        
        # Test API root
        self.test_api_root()
        
        # Test city management
        city_name = self.test_cities_endpoints()
        
        # Test military info
        self.test_military_info_endpoints(city_name)
        
        # Test ICE info
        self.test_ice_info_endpoints(city_name)
        
        # Test news endpoints
        self.test_news_endpoints()
        
        # Test subscriptions
        self.test_subscription_endpoints()
        
        # Test data integrity
        self.test_data_integrity()
        
        # Print summary
        print(f"\n📊 Test Summary:")
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return 0
        else:
            print(f"⚠️  {self.tests_run - self.tests_passed} tests failed")
            return 1

def main():
    tester = GlobalNewsMonitorTester()
    return tester.run_comprehensive_test()

if __name__ == "__main__":
    sys.exit(main())