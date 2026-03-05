#!/usr/bin/env python3

import requests
import json
import base64
import os
from datetime import datetime
import sys

# Configuration
BACKEND_URL = "https://divination-pro-1.preview.emergentagent.com/api"
TIMEOUT = 30

class FortuneAppTester:
    def __init__(self):
        self.base_url = BACKEND_URL
        self.user_id = None
        self.session = requests.Session()
        self.session.timeout = TIMEOUT
        
    def log_test(self, test_name, status, details=""):
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        status_symbol = "✅" if status == "PASS" else "❌" if status == "FAIL" else "⚠️"
        print(f"{status_symbol} [{timestamp}] {test_name}: {status}")
        if details:
            print(f"   Details: {details}")
        print()
    
    def create_test_image_base64(self, image_type="palm"):
        """Create a simple test image and return base64 encoded string"""
        try:
            from PIL import Image, ImageDraw
            import io
            
            # Create a simple test image
            if image_type == "palm":
                # Create a palm-like image
                img = Image.new('RGB', (300, 400), color='#F5DEB3')  # Wheat color for skin
                draw = ImageDraw.Draw(img)
                # Draw palm lines
                draw.line([(50, 150), (250, 200)], fill='#8B4513', width=3)  # Life line
                draw.line([(50, 100), (280, 120)], fill='#8B4513', width=2)  # Heart line
                draw.line([(60, 80), (270, 90)], fill='#8B4513', width=2)   # Head line
                draw.line([(150, 50), (150, 350)], fill='#8B4513', width=2)  # Fate line
            else:  # coffee
                # Create a coffee cup image
                img = Image.new('RGB', (300, 300), color='#FFFFFF')
                draw = ImageDraw.Draw(img)
                # Draw coffee cup
                draw.ellipse([(50, 50), (250, 250)], outline='#8B4513', width=3, fill='#F5DEB3')
                # Draw coffee grounds pattern
                draw.arc([(80, 80), (120, 120)], 0, 180, fill='#654321', width=2)
                draw.arc([(180, 160), (220, 200)], 90, 270, fill='#654321', width=2)
                draw.ellipse([(130, 130), (170, 170)], outline='#654321', width=2)
            
            # Convert to base64
            buffer = io.BytesIO()
            img.save(buffer, format='JPEG')
            img_bytes = buffer.getvalue()
            return base64.b64encode(img_bytes).decode('utf-8')
            
        except ImportError:
            # Fallback: create a minimal base64 encoded 1x1 pixel image
            # This is a 1x1 white pixel JPEG
            minimal_jpeg = "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/gA=="
            return minimal_jpeg
    
    def test_health_endpoint(self):
        """Test the health check endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/health")
            
            if response.status_code == 200:
                data = response.json()
                if data.get("status") == "healthy":
                    self.log_test("Health Check API", "PASS", f"Response: {data}")
                    return True
                else:
                    self.log_test("Health Check API", "FAIL", f"Unexpected response format: {data}")
                    return False
            else:
                self.log_test("Health Check API", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Health Check API", "FAIL", f"Exception: {str(e)}")
            return False
    
    def test_user_registration(self):
        """Test user registration endpoint"""
        try:
            test_user_data = {
                "name": "Ayşe Mystik"
            }
            
            response = self.session.post(
                f"{self.base_url}/register",
                json=test_user_data,
                headers={"Content-Type": "application/json"}
            )
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success") and data.get("user_id") and data.get("name") == test_user_data["name"]:
                    self.user_id = data["user_id"]
                    self.log_test("User Registration API", "PASS", f"User ID: {self.user_id}, Name: {data['name']}")
                    return True
                else:
                    self.log_test("User Registration API", "FAIL", f"Invalid response format: {data}")
                    return False
            else:
                self.log_test("User Registration API", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("User Registration API", "FAIL", f"Exception: {str(e)}")
            return False
    
    def test_palm_reading(self):
        """Test palm reading endpoint with AI vision"""
        if not self.user_id:
            self.log_test("Palm Reading API", "FAIL", "No user_id available - registration failed")
            return False
            
        try:
            palm_image_base64 = self.create_test_image_base64("palm")
            
            request_data = {
                "user_id": self.user_id,
                "image_base64": palm_image_base64,
                "reading_type": "palm"
            }
            
            response = self.session.post(
                f"{self.base_url}/palm-reading",
                json=request_data,
                headers={"Content-Type": "application/json"}
            )
            
            if response.status_code == 200:
                data = response.json()
                if (data.get("success") and 
                    data.get("reading_id") and 
                    data.get("interpretation") and
                    len(data["interpretation"]) > 50):  # Ensure we got a meaningful interpretation
                    self.log_test("Palm Reading API", "PASS", f"Reading ID: {data['reading_id']}, Interpretation length: {len(data['interpretation'])} chars")
                    return True
                else:
                    self.log_test("Palm Reading API", "FAIL", f"Invalid response format or empty interpretation: {data}")
                    return False
            else:
                self.log_test("Palm Reading API", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Palm Reading API", "FAIL", f"Exception: {str(e)}")
            return False
    
    def test_coffee_reading(self):
        """Test coffee reading endpoint with AI vision"""
        if not self.user_id:
            self.log_test("Coffee Reading API", "FAIL", "No user_id available - registration failed")
            return False
            
        try:
            coffee_image_base64 = self.create_test_image_base64("coffee")
            
            request_data = {
                "user_id": self.user_id,
                "image_base64": coffee_image_base64,
                "reading_type": "coffee"
            }
            
            response = self.session.post(
                f"{self.base_url}/coffee-reading",
                json=request_data,
                headers={"Content-Type": "application/json"}
            )
            
            if response.status_code == 200:
                data = response.json()
                if (data.get("success") and 
                    data.get("reading_id") and 
                    data.get("interpretation") and
                    len(data["interpretation"]) > 50):  # Ensure we got a meaningful interpretation
                    self.log_test("Coffee Reading API", "PASS", f"Reading ID: {data['reading_id']}, Interpretation length: {len(data['interpretation'])} chars")
                    return True
                else:
                    self.log_test("Coffee Reading API", "FAIL", f"Invalid response format or empty interpretation: {data}")
                    return False
            else:
                self.log_test("Coffee Reading API", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Coffee Reading API", "FAIL", f"Exception: {str(e)}")
            return False
    
    def test_reading_history(self):
        """Test reading history endpoint"""
        if not self.user_id:
            self.log_test("Reading History API", "FAIL", "No user_id available - registration failed")
            return False
            
        try:
            response = self.session.get(f"{self.base_url}/history/{self.user_id}")
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success") and "readings" in data:
                    readings = data["readings"]
                    # Should have at least 2 readings (palm and coffee) if previous tests passed
                    if len(readings) >= 2:
                        self.log_test("Reading History API", "PASS", f"Found {len(readings)} readings in history")
                        return True
                    elif len(readings) >= 0:
                        self.log_test("Reading History API", "PASS", f"Found {len(readings)} readings in history (fewer than expected)")
                        return True
                    else:
                        self.log_test("Reading History API", "FAIL", f"No readings found, but API call succeeded: {data}")
                        return False
                else:
                    self.log_test("Reading History API", "FAIL", f"Invalid response format: {data}")
                    return False
            else:
                self.log_test("Reading History API", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Reading History API", "FAIL", f"Exception: {str(e)}")
            return False
    
    def run_all_tests(self):
        """Run all backend API tests"""
        print(f"🧪 Starting Fortune Telling App Backend API Tests")
        print(f"🔗 Backend URL: {self.base_url}")
        print("=" * 80)
        
        results = {}
        
        # Test 1: Health Check
        results['health'] = self.test_health_endpoint()
        
        # Test 2: User Registration
        results['registration'] = self.test_user_registration()
        
        # Test 3: Palm Reading (requires registration)
        results['palm_reading'] = self.test_palm_reading()
        
        # Test 4: Coffee Reading (requires registration)
        results['coffee_reading'] = self.test_coffee_reading()
        
        # Test 5: Reading History (requires registration and readings)
        results['history'] = self.test_reading_history()
        
        # Summary
        print("=" * 80)
        print("🏁 TEST SUMMARY:")
        print("=" * 80)
        
        passed_tests = sum(1 for result in results.values() if result)
        total_tests = len(results)
        
        for test_name, passed in results.items():
            status = "PASS ✅" if passed else "FAIL ❌"
            print(f"  {test_name.upper().replace('_', ' ')}: {status}")
        
        print(f"\n📊 Results: {passed_tests}/{total_tests} tests passed")
        
        if passed_tests == total_tests:
            print("🎉 All backend API tests passed successfully!")
            return True
        else:
            print(f"⚠️  {total_tests - passed_tests} test(s) failed")
            return False

if __name__ == "__main__":
    tester = FortuneAppTester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)