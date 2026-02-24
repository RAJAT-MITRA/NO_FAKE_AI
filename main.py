from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import create_engine, Column, Integer, String, Float, Text
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from google import genai
from google.genai import types
from bs4 import BeautifulSoup
import requests
import json
import re
import hashlib
import os
from dotenv import load_dotenv

# --- 1. Configure Environment & API ---
# Load the .env file securely
load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if not GEMINI_API_KEY:
    raise ValueError("API Key not found! Please check your .env file.")

# Initialize the modern Gemini Client
client = genai.Client(api_key=GEMINI_API_KEY)

# --- 2. Database Setup ---
# Using SQLite to cache results and save API calls
engine = create_engine("sqlite:///fakenews.db", connect_args={"check_same_thread": False})
Base = declarative_base()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

class ArticleAnalysis(Base):
    __tablename__ = "analyses"
    id = Column(Integer, primary_key=True, index=True)
    source_hash = Column(String, unique=True, index=True) 
    prediction = Column(String)
    confidence = Column(Float)
    reasoning = Column(Text)

# Create the database tables
Base.metadata.create_all(bind=engine)

# --- 3. FastAPI Setup ---
app = FastAPI()

# Allow your React frontend to communicate with this backend
app.add_middleware(
    CORSMiddleware, 
    allow_origins=["*"], 
    allow_methods=["*"], 
    allow_headers=["*"]
)

# Request Model: Accepts either a URL or raw Text
class AnalyzeRequest(BaseModel):
    url: str | None = None
    text: str | None = None

# Database Dependency
def get_db():
    db = SessionLocal()
    try: yield db
    finally: db.close()

# Helper function to create a unique fingerprint for caching
def get_source_hash(input_data: str):
    return hashlib.md5(input_data.encode('utf-8')).hexdigest()

# --- 4. The Main API Endpoint ---
@app.post("/api/analyze")
def analyze_article(request: AnalyzeRequest, db: Session = Depends(get_db)):
    try:
        article_text = ""
        source_id = ""

        # LOGIC: Check if user sent a URL or Raw Text
        if request.url:
            source_id = request.url
            # Professional User-Agent header to bypass basic bot-blockers
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            }
            response = requests.get(request.url, headers=headers, timeout=10)
            response.raise_for_status() 
            
            # Scrape the text using BeautifulSoup
            soup = BeautifulSoup(response.text, 'html.parser')
            paragraphs = soup.find_all('p')
            article_text = " ".join([p.get_text().strip() for p in paragraphs])[:2000]
            
        elif request.text:
            # If it's raw text, use the first 500 characters as the unique ID for hashing
            source_id = request.text[:500] 
            article_text = request.text[:2000]
            
        else:
            return {"error": "Please provide either a valid URL or raw text to analyze."}

        # Ensure we actually have enough text to analyze
        if len(article_text) < 50:
            return {"error": "Could not extract enough text to analyze. The site might be blocking scrapers, or the text provided was too short."}

        # --- Check Database Cache ---
        unique_hash = get_source_hash(source_id)
        existing_record = db.query(ArticleAnalysis).filter(ArticleAnalysis.source_hash == unique_hash).first()
        
        if existing_record:
            return {
                "prediction": existing_record.prediction,
                "confidence": existing_record.confidence,
                "reasoning": existing_record.reasoning + " (Loaded securely from database cache)",
                "scraped_text": article_text[:300] + "..."
            }

        # --- Prompt Engineering for Gemini ---
        prompt = f"""
        You are an expert journalist and fact-checker. Read the following excerpt.
        Analyze it for factual accuracy, sensationalism, and journalistic integrity.
        
        Respond STRICTLY with a valid JSON object containing exactly these three keys:
        "prediction": either "REAL" or "FAKE"
        "confidence": a number between 0 and 100
        "reasoning": a 2-3 sentence explanation of why you gave this prediction.
        
        Article Excerpt:
        {article_text}
        """
        
        # --- Ask Gemini with Live Web Grounding ---
        ai_response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=prompt,
            config=types.GenerateContentConfig(
                tools=[types.Tool(google_search=types.GoogleSearch())] 
            )
        )
        
        # Clean up the response to ensure perfect JSON parsing
        clean_json = re.sub(r'```json|```', '', ai_response.text).strip()
        result_data = json.loads(clean_json)
        
        # --- Save to Database ---
        db_record = ArticleAnalysis(
            source_hash=unique_hash, 
            prediction=result_data['prediction'], 
            confidence=float(result_data['confidence']),
            reasoning=result_data['reasoning']
        )
        db.add(db_record)
        db.commit()
        
        # Return the final payload to the React frontend
        return {
            "prediction": result_data['prediction'], 
            "confidence": float(result_data['confidence']),
            "reasoning": result_data['reasoning'],
            "scraped_text": article_text[:300] + "..." 
        }
        
    except requests.exceptions.RequestException as e:
        return {"error": "Failed to fetch the URL. The website might be blocking automated access or the link is broken."}
    except Exception as e:
        return {"error": f"Analysis failed: {str(e)}"}