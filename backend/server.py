from fastapi import FastAPI, APIRouter, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
import asyncio
import aiohttp
import re
from bs4 import BeautifulSoup
import json
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI(title="Global News Monitor")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Define Models
class City(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    state: str
    country: str = "USA"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MilitaryInfo(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    city_id: str
    city_name: str
    info_type: str  # "deployment", "base", "exercise"
    title: str
    description: str
    source_url: str
    military_branch: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True

class ICEInfo(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    city_id: str
    city_name: str
    location_type: str  # "office", "detention_center", "checkpoint"
    address: Optional[str] = None
    description: str
    source_url: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True

class NewsArticle(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    content: str
    source: str  # "bbc", "reuters", "aljazeera", "dw"
    url: str
    published_at: datetime
    scraped_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    has_nato_article5: bool = False
    nato_context: Optional[str] = None

class NotificationSubscription(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    notification_types: List[str]  # ["nato_article5", "military_deployment", "ice_activity"]
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Create Models for API requests
class CityCreate(BaseModel):
    name: str
    state: str

class MilitaryInfoCreate(BaseModel):
    city_name: str
    info_type: str
    title: str
    description: str
    source_url: str
    military_branch: Optional[str] = None

class ICEInfoCreate(BaseModel):
    city_name: str
    location_type: str
    address: Optional[str] = None
    description: str
    source_url: str

class SubscriptionCreate(BaseModel):
    email: EmailStr
    notification_types: List[str]

# Helper functions for datetime serialization
def prepare_for_mongo(data: Dict) -> Dict:
    """Convert datetime objects to ISO strings for MongoDB storage"""
    for key, value in data.items():
        if isinstance(value, datetime):
            data[key] = value.isoformat()
    return data

def parse_from_mongo(item: Dict) -> Dict:
    """Convert ISO strings back to datetime objects from MongoDB"""
    datetime_fields = ['created_at', 'published_at', 'scraped_at']
    for field in datetime_fields:
        if field in item and isinstance(item[field], str):
            try:
                item[field] = datetime.fromisoformat(item[field])
            except ValueError:
                pass
    return item

# Email notification service
class EmailService:
    def __init__(self):
        self.sendgrid_api_key = os.getenv('SENDGRID_API_KEY')
        self.sender_email = os.getenv('SENDER_EMAIL', 'alerts@newsmonitor.com')
    
    async def send_nato_alert(self, email: str, article: NewsArticle):
        """Send NATO Article 5 alert email"""
        if not self.sendgrid_api_key:
            logger.warning("SendGrid API key not configured")
            return False
            
        subject = "🚨 NATO Article 5 Mentioned - Urgent Alert"
        
        html_content = f"""
        <html>
            <body>
                <h2 style="color: #d32f2f;">NATO Article 5 Alert</h2>
                <p><strong>Article Title:</strong> {article.title}</p>
                <p><strong>Source:</strong> {article.source.upper()}</p>
                <p><strong>Published:</strong> {article.published_at.strftime('%Y-%m-%d %H:%M UTC')}</p>
                <p><strong>URL:</strong> <a href="{article.url}">{article.url}</a></p>
                
                <div style="border: 2px solid #f44336; padding: 15px; margin: 15px 0; background-color: #ffebee;">
                    <h3>NATO Article 5 Context:</h3>
                    <p>{article.nato_context or 'Article 5 mentioned in the article content.'}</p>
                </div>
                
                <p><em>This is an automated alert from Global News Monitor.</em></p>
            </body>
        </html>
        """
        
        return await self._send_email(email, subject, html_content)
    
    async def send_military_alert(self, email: str, military_info: MilitaryInfo):
        """Send military deployment alert email"""
        if not self.sendgrid_api_key:
            logger.warning("SendGrid API key not configured")
            return False
            
        subject = f"Military Activity Alert - {military_info.city_name}"
        
        html_content = f"""
        <html>
            <body>
                <h2>Military Activity Alert</h2>
                <p><strong>Location:</strong> {military_info.city_name}</p>
                <p><strong>Type:</strong> {military_info.info_type.title()}</p>
                <p><strong>Title:</strong> {military_info.title}</p>
                <p><strong>Military Branch:</strong> {military_info.military_branch or 'Not specified'}</p>
                
                <div style="border: 1px solid #ccc; padding: 15px; margin: 15px 0;">
                    <h3>Details:</h3>
                    <p>{military_info.description}</p>
                </div>
                
                <p><strong>Source:</strong> <a href="{military_info.source_url}">{military_info.source_url}</a></p>
                <p><em>This is an automated alert from Global News Monitor.</em></p>
            </body>
        </html>
        """
        
        return await self._send_email(email, subject, html_content)
    
    async def _send_email(self, to_email: str, subject: str, html_content: str) -> bool:
        """Send email using SendGrid"""
        try:
            message = Mail(
                from_email=self.sender_email,
                to_emails=to_email,
                subject=subject,
                html_content=html_content
            )
            
            sg = SendGridAPIClient(self.sendgrid_api_key)
            response = sg.send(message)
            return response.status_code == 202
        except Exception as e:
            logger.error(f"Failed to send email: {str(e)}")
            return False

email_service = EmailService()

# News scraping service
class NewsScrapingService:
    def __init__(self):
        self.news_sources = {
            'bbc': 'https://www.bbc.com/news/world',
            'reuters': 'https://www.reuters.com/world/',
            'aljazeera': 'https://www.aljazeera.com/news/',
            'dw': 'https://www.dw.com/en/top-stories/s-9097'
        }
        
    async def detect_nato_article5(self, content: str) -> tuple[bool, str]:
        """Detect mentions of NATO Article 5"""
        article5_patterns = [
            r'(?i)article\s*5',
            r'(?i)article\s*v',
            r'(?i)collective\s*defense',
            r'(?i)attack\s*on\s*one\s*is\s*an\s*attack\s*on\s*all',
            r'(?i)nato\s*.*\s*collective\s*response'
        ]
        
        for pattern in article5_patterns:
            matches = re.findall(pattern, content)
            if matches:
                # Find context around the match
                context_pattern = rf'.{{0,100}}{pattern}.{{0,100}}'
                context_match = re.search(context_pattern, content, re.IGNORECASE | re.DOTALL)
                context = context_match.group(0) if context_match else matches[0]
                return True, context.strip()
        
        return False, ""
    
    async def scrape_mock_news(self) -> List[NewsArticle]:
        """Mock news scraping - returns sample articles for testing"""
        mock_articles = [
            {
                'title': 'NATO Ministers Discuss Regional Security',
                'content': 'NATO defense ministers met today to discuss ongoing security concerns. The alliance reaffirmed its commitment to collective defense under Article 5 provisions.',
                'source': 'bbc',
                'url': 'https://bbc.com/news/mock-1',
                'published_at': datetime.now(timezone.utc)
            },
            {
                'title': 'International Security Update',
                'content': 'Recent developments in international security have prompted discussions among alliance members about potential responses.',
                'source': 'reuters',
                'url': 'https://reuters.com/mock-2',
                'published_at': datetime.now(timezone.utc)
            },
            {
                'title': 'Military Deployment Announced',
                'content': 'The Pentagon announced new military deployments to several US cities as part of enhanced security measures.',
                'source': 'aljazeera', 
                'url': 'https://aljazeera.com/mock-3',
                'published_at': datetime.now(timezone.utc)
            }
        ]
        
        articles = []
        for mock_data in mock_articles:
            has_nato, context = await self.detect_nato_article5(mock_data['content'])
            
            article = NewsArticle(
                title=mock_data['title'],
                content=mock_data['content'],
                source=mock_data['source'],
                url=mock_data['url'],
                published_at=mock_data['published_at'],
                has_nato_article5=has_nato,
                nato_context=context if has_nato else None
            )
            articles.append(article)
        
        return articles

news_service = NewsScrapingService()

# API Routes
@api_router.get("/")
async def root():
    return {"message": "Global News Monitor API", "status": "operational"}

# City management
@api_router.post("/cities", response_model=City)
async def create_city(city_data: CityCreate):
    city = City(**city_data.model_dump())
    doc = prepare_for_mongo(city.model_dump())
    await db.cities.insert_one(doc)
    return city

@api_router.get("/cities", response_model=List[City])
async def get_cities():
    cities = await db.cities.find({}, {"_id": 0}).to_list(1000)
    return [City(**parse_from_mongo(city)) for city in cities]

@api_router.get("/cities/{city_name}")
async def get_city_info(city_name: str):
    """Get comprehensive information for a specific city"""
    # Get city
    city = await db.cities.find_one({"name": city_name}, {"_id": 0})
    if not city:
        raise HTTPException(status_code=404, detail="City not found")
    
    # Get military info
    military_info = await db.military_info.find(
        {"city_name": city_name, "is_active": True}, {"_id": 0}
    ).to_list(100)
    
    # Get ICE info  
    ice_info = await db.ice_info.find(
        {"city_name": city_name, "is_active": True}, {"_id": 0}
    ).to_list(100)
    
    return {
        "city": City(**parse_from_mongo(city)),
        "military_info": [MilitaryInfo(**parse_from_mongo(info)) for info in military_info],
        "ice_info": [ICEInfo(**parse_from_mongo(info)) for info in ice_info]
    }

# Military information management
@api_router.post("/military-info", response_model=MilitaryInfo)
async def create_military_info(info_data: MilitaryInfoCreate):
    # Find or create city
    city = await db.cities.find_one({"name": info_data.city_name})
    if not city:
        # Create city if it doesn't exist
        new_city = City(name=info_data.city_name, state="Unknown")
        city_doc = prepare_for_mongo(new_city.model_dump())
        await db.cities.insert_one(city_doc)
        city_id = new_city.id
    else:
        city_id = city['id']
    
    military_info = MilitaryInfo(city_id=city_id, **info_data.model_dump())
    doc = prepare_for_mongo(military_info.model_dump())
    await db.military_info.insert_one(doc)
    
    # Send notifications
    await notify_subscribers("military_deployment", military_info)
    
    return military_info

@api_router.get("/military-info", response_model=List[MilitaryInfo])
async def get_military_info():
    info_list = await db.military_info.find(
        {"is_active": True}, {"_id": 0}
    ).sort("created_at", -1).to_list(1000)
    return [MilitaryInfo(**parse_from_mongo(info)) for info in info_list]

# ICE information management
@api_router.post("/ice-info", response_model=ICEInfo)
async def create_ice_info(info_data: ICEInfoCreate):
    # Find or create city
    city = await db.cities.find_one({"name": info_data.city_name})
    if not city:
        new_city = City(name=info_data.city_name, state="Unknown")
        city_doc = prepare_for_mongo(new_city.model_dump())
        await db.cities.insert_one(city_doc)
        city_id = new_city.id
    else:
        city_id = city['id']
    
    ice_info = ICEInfo(city_id=city_id, **info_data.model_dump())
    doc = prepare_for_mongo(ice_info.model_dump())
    await db.ice_info.insert_one(doc)
    
    return ice_info

@api_router.get("/ice-info", response_model=List[ICEInfo])
async def get_ice_info():
    info_list = await db.ice_info.find(
        {"is_active": True}, {"_id": 0}
    ).sort("created_at", -1).to_list(1000)
    return [ICEInfo(**parse_from_mongo(info)) for info in info_list]

# News management
@api_router.get("/news", response_model=List[NewsArticle])
async def get_news(limit: int = 50):
    articles = await db.news_articles.find({}, {"_id": 0}).sort("scraped_at", -1).to_list(limit)
    return [NewsArticle(**parse_from_mongo(article)) for article in articles]

@api_router.get("/news/nato-alerts", response_model=List[NewsArticle])
async def get_nato_alerts():
    articles = await db.news_articles.find(
        {"has_nato_article5": True}, {"_id": 0}
    ).sort("scraped_at", -1).to_list(100)
    return [NewsArticle(**parse_from_mongo(article)) for article in articles]

@api_router.post("/scrape-news")
async def scrape_news_now(background_tasks: BackgroundTasks):
    """Manually trigger news scraping"""
    background_tasks.add_task(scrape_and_process_news)
    return {"message": "News scraping initiated"}

# Notification subscription management
@api_router.post("/subscribe", response_model=NotificationSubscription)
async def create_subscription(sub_data: SubscriptionCreate):
    # Check if subscription already exists
    existing = await db.subscriptions.find_one({"email": sub_data.email})
    if existing:
        # Update existing subscription
        await db.subscriptions.update_one(
            {"email": sub_data.email},
            {"$set": {"notification_types": sub_data.notification_types, "is_active": True}}
        )
        updated = await db.subscriptions.find_one({"email": sub_data.email}, {"_id": 0})
        return NotificationSubscription(**parse_from_mongo(updated))
    
    subscription = NotificationSubscription(**sub_data.model_dump())
    doc = prepare_for_mongo(subscription.model_dump())
    await db.subscriptions.insert_one(doc)
    return subscription

@api_router.get("/subscriptions", response_model=List[NotificationSubscription])
async def get_subscriptions():
    subs = await db.subscriptions.find(
        {"is_active": True}, {"_id": 0}
    ).to_list(1000)
    return [NotificationSubscription(**parse_from_mongo(sub)) for sub in subs]

# Background task functions
async def scrape_and_process_news():
    """Scrape news and process for alerts"""
    try:
        logger.info("Starting news scraping...")
        articles = await news_service.scrape_mock_news()
        
        for article in articles:
            # Check if article already exists
            existing = await db.news_articles.find_one({"url": article.url})
            if existing:
                continue
                
            # Save article
            doc = prepare_for_mongo(article.model_dump())
            await db.news_articles.insert_one(doc)
            
            # Send NATO alerts if detected
            if article.has_nato_article5:
                await notify_subscribers("nato_article5", article)
                
        logger.info(f"Processed {len(articles)} articles")
        
    except Exception as e:
        logger.error(f"News scraping failed: {str(e)}")

async def notify_subscribers(notification_type: str, data):
    """Send notifications to subscribers"""
    try:
        subscriptions = await db.subscriptions.find(
            {"notification_types": notification_type, "is_active": True}
        ).to_list(1000)
        
        for sub in subscriptions:
            try:
                if notification_type == "nato_article5" and isinstance(data, NewsArticle):
                    await email_service.send_nato_alert(sub['email'], data)
                elif notification_type == "military_deployment" and isinstance(data, MilitaryInfo):
                    await email_service.send_military_alert(sub['email'], data)
                    
            except Exception as e:
                logger.error(f"Failed to send notification to {sub['email']}: {str(e)}")
                
    except Exception as e:
        logger.error(f"Notification processing failed: {str(e)}")

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# Startup tasks
@app.on_event("startup")
async def startup_tasks():
    # Start background news monitoring
    asyncio.create_task(periodic_news_scraping())

async def periodic_news_scraping():
    """Run news scraping every 30 minutes"""
    while True:
        try:
            await scrape_and_process_news()
            # Wait 30 minutes (1800 seconds)
            await asyncio.sleep(1800)
        except Exception as e:
            logger.error(f"Periodic scraping error: {str(e)}")
            # Wait 5 minutes before retrying on error
            await asyncio.sleep(300)