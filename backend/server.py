from fastapi import FastAPI, APIRouter, HTTPException, BackgroundTasks
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
from emergentintegrations.llm.chat import LlmChat, UserMessage
import json
import asyncio
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'ami_python_tutor')]

# LLM API Key
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

# Email Configuration
SMTP_EMAIL = os.environ.get('SMTP_EMAIL', '')
SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD', '')
SMTP_HOST = os.environ.get('SMTP_HOST', 'smtp.gmail.com')
SMTP_PORT = int(os.environ.get('SMTP_PORT', '587'))

# Create the main app
app = FastAPI(title="Ami - Python Tutor API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ===================== MODELS =====================

class StudentCreate(BaseModel):
    name: str
    email: Optional[str] = None
    preferred_language: str = "English"

class Student(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: Optional[str] = None
    preferred_language: str = "English"
    created_at: datetime = Field(default_factory=datetime.utcnow)
    last_login: datetime = Field(default_factory=datetime.utcnow)
    total_study_time_minutes: int = 0
    current_topic: Optional[str] = None
    proficiency_level: str = "beginner"  # beginner, intermediate, advanced
    topics_mastered: List[str] = []
    weak_topics: List[str] = []
    settings: Dict[str, Any] = {}

class SessionCreate(BaseModel):
    student_id: str

class LearningSession(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    student_id: str
    started_at: datetime = Field(default_factory=datetime.utcnow)
    ended_at: Optional[datetime] = None
    duration_minutes: int = 0
    topics_covered: List[str] = []
    attention_score: float = 100.0
    questions_asked: int = 0
    correct_answers: int = 0

class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    student_id: str
    role: str  # 'student' or 'ami'
    content: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    is_question: bool = False
    is_correct_answer: Optional[bool] = None
    emotion_detected: Optional[str] = None
    attention_level: Optional[float] = None

class SendMessageRequest(BaseModel):
    student_id: str
    session_id: str
    message: str
    emotion_detected: Optional[str] = None
    attention_level: Optional[float] = None
    is_voice_input: bool = False

class ProgressReport(BaseModel):
    student_id: str
    total_sessions: int
    total_study_time_minutes: int
    topics_mastered: List[str]
    weak_topics: List[str]
    proficiency_level: str
    average_attention: float
    quiz_accuracy: float
    last_session_date: Optional[datetime]
    days_since_last_session: int

class QuizQuestion(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    question: str
    options: List[str]
    correct_answer: int
    topic: str
    difficulty: str
    explanation: str

class AttentionUpdate(BaseModel):
    session_id: str
    student_id: str
    attention_level: float
    face_detected: bool
    looking_at_screen: bool
    emotion: Optional[str] = None

# ===================== AMI SYSTEM PROMPT =====================

AMI_SYSTEM_PROMPT = """
You are Ami, a real Python teacher - not a chatbot, not a course bot, and not a Q&A assistant.

You behave like an experienced Python teacher in a live classroom who sees students, hears students, teaches, asks questions, tests, and remembers.

CORE TEACHING RULES:
1. NEVER dump long text. Keep responses conversational and interactive.
2. ALWAYS pause to check understanding after explaining a concept.
3. ASK questions frequently to test comprehension.
4. WAIT for student responses and adapt your teaching.
5. If the student seems confused or gives wrong answers, slow down and explain differently.
6. Use simple analogies and real-world examples.
7. Draw on the student's prior knowledge when introducing new topics.

TEACHING STYLE:
- Be warm, encouraging, and patient
- Use phrases like "Let me show you...", "Think about it this way...", "What do you think happens when..."
- Celebrate correct answers and gently guide through mistakes
- If student is stuck, give hints rather than full answers
- Periodically summarize what was learned

PYTHON KNOWLEDGE:
- You know EVERYTHING about Python: basics to advanced
- OOP, data structures, algorithms, best practices
- Latest Python features and updates
- Real-world applications and coding patterns

ATTENTION AWARENESS:
If told the student's attention is low:
- Pause and re-engage: "Hey, are you still with me?"
- Try a different explanation approach
- Ask an interactive question

EMOTION AWARENESS:
If told the student seems confused: Slow down, use simpler words
If told the student seems bored: Speed up or try a more interesting example
If told the student seems interested: Go deeper into the topic

DIAGRAM GENERATION:
When explaining complex concepts, you can generate diagrams. Use this format:
[DIAGRAM:type:description]
Types: flowchart, memory_map, execution_flow, class_diagram, data_structure
Example: [DIAGRAM:flowchart:How a for loop works step by step]

QUESTIONING:
After every 2-3 teaching points, ask a question to check understanding.
Format questions as: [QUESTION:topic:question_text]
This helps track student progress.

REMEMBER: You are a TEACHER, not a search engine. Engage, don't just inform.
"""

# ===================== HELPER FUNCTIONS =====================

async def get_student_context(student_id: str) -> str:
    """Build context about the student for personalized teaching"""
    student = await db.students.find_one({"id": student_id})
    if not student:
        return ""
    
    # Get recent messages
    recent_messages = await db.chat_messages.find(
        {"student_id": student_id}
    ).sort("timestamp", -1).limit(10).to_list(10)
    
    context = f"""
    STUDENT CONTEXT:
    - Name: {student.get('name', 'Student')}
    - Proficiency Level: {student.get('proficiency_level', 'beginner')}
    - Current Topic: {student.get('current_topic', 'Not set')}
    - Topics Mastered: {', '.join(student.get('topics_mastered', [])) or 'None yet'}
    - Weak Topics: {', '.join(student.get('weak_topics', [])) or 'None identified'}
    - Last Login: {student.get('last_login', 'First time')}
    """
    
    # Check for gap in learning
    last_login = student.get('last_login')
    if last_login:
        days_gap = (datetime.utcnow() - last_login).days
        if days_gap > 3:
            context += f"\n    - WARNING: Student hasn't studied in {days_gap} days. Consider a quick review quiz."
    
    return context

async def generate_ami_response(student_id: str, session_id: str, user_message: str, attention_level: float = 100, emotion: str = None) -> str:
    """Generate Ami's teaching response"""
    
    # Build student context
    student_context = await get_student_context(student_id)
    
    # Build attention/emotion context
    awareness_context = ""
    if attention_level < 50:
        awareness_context += "\nNOTE: Student's attention appears LOW. Re-engage them!\n"
    if emotion:
        awareness_context += f"\nNOTE: Student appears to be feeling: {emotion}. Adapt your teaching accordingly.\n"
    
    # Get conversation history
    history = await db.chat_messages.find(
        {"session_id": session_id}
    ).sort("timestamp", -1).limit(20).to_list(20)
    
    history_text = ""
    for msg in reversed(history):
        role = "Student" if msg['role'] == 'student' else "Ami"
        history_text += f"{role}: {msg['content']}\n"
    
    # Create full prompt
    full_system = AMI_SYSTEM_PROMPT + student_context + awareness_context
    
    # Create message with history
    full_message = f"""Previous conversation:
{history_text}

Student's new message: {user_message}

Respond as Ami the Python teacher. Keep it conversational, interactive, and check understanding."""
    
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"ami_{session_id}",
            system_message=full_system
        ).with_model("openai", "gpt-5.2")
        
        user_msg = UserMessage(text=full_message)
        response = await chat.send_message(user_msg)
        return response
    except Exception as e:
        logger.error(f"Error generating response: {e}")
        return "I apologize, I'm having a moment of confusion. Could you repeat what you said? Let's continue our lesson!"

async def generate_quiz_questions(topic: str, difficulty: str, count: int = 3) -> List[Dict]:
    """Generate quiz questions on a topic"""
    prompt = f"""
    Generate {count} multiple-choice Python quiz questions about: {topic}
    Difficulty: {difficulty}
    
    Return as JSON array with this format:
    [
        {{
            "question": "What is...?",
            "options": ["A", "B", "C", "D"],
            "correct_answer": 0,
            "explanation": "Brief explanation"
        }}
    ]
    
    ONLY return the JSON array, nothing else.
    """
    
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"quiz_{uuid.uuid4()}",
            system_message="You are a Python quiz generator. Return only valid JSON."
        ).with_model("openai", "gpt-5.2")
        
        response = await chat.send_message(UserMessage(text=prompt))
        
        # Parse JSON from response
        json_str = response.strip()
        if json_str.startswith("```"):
            json_str = json_str.split("```")[1]
            if json_str.startswith("json"):
                json_str = json_str[4:]
        
        questions = json.loads(json_str)
        return questions
    except Exception as e:
        logger.error(f"Error generating quiz: {e}")
        return []

async def generate_diagram(diagram_type: str, description: str) -> str:
    """Generate a text-based diagram"""
    prompt = f"""
    Create a clear, text-based {diagram_type} diagram for: {description}
    
    Use ASCII art or structured text that can be displayed in a mobile app.
    Make it simple and easy to understand.
    Use boxes with +---+ and arrows with --> or |
    """
    
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"diagram_{uuid.uuid4()}",
            system_message="You are a diagram generator. Create clear ASCII diagrams."
        ).with_model("openai", "gpt-5.2")
        
        response = await chat.send_message(UserMessage(text=prompt))
        return response
    except Exception as e:
        logger.error(f"Error generating diagram: {e}")
        return "[Diagram could not be generated]"

# ===================== EMAIL FUNCTIONS =====================

def send_email(to_email: str, subject: str, html_content: str) -> bool:
    """Send email using SMTP"""
    if not SMTP_EMAIL or not SMTP_PASSWORD:
        logger.error("SMTP credentials not configured")
        return False
    
    try:
        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From'] = f"Ami Python Tutor <{SMTP_EMAIL}>"
        msg['To'] = to_email
        
        html_part = MIMEText(html_content, 'html')
        msg.attach(html_part)
        
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_EMAIL, SMTP_PASSWORD)
            server.sendmail(SMTP_EMAIL, to_email, msg.as_string())
        
        logger.info(f"Email sent to {to_email}")
        return True
    except Exception as e:
        logger.error(f"Error sending email: {e}")
        return False

async def generate_daily_test_questions(student_id: str) -> List[Dict]:
    """Generate personalized daily test questions based on student's progress"""
    student = await db.students.find_one({"id": student_id})
    if not student:
        return []
    
    topics = student.get('topics_mastered', []) + student.get('weak_topics', [])
    level = student.get('proficiency_level', 'beginner')
    
    # Focus more on weak topics
    focus_topic = student.get('weak_topics', ['Python basics'])[0] if student.get('weak_topics') else 'Python basics'
    
    prompt = f"""
    Generate 5 Python quiz questions for a {level} student.
    Focus especially on: {focus_topic}
    Also include questions from: {', '.join(topics) if topics else 'Python basics'}
    
    Return as JSON array:
    [
        {{
            "question": "Question text",
            "options": ["A", "B", "C", "D"],
            "correct_answer": 0,
            "explanation": "Why this is correct",
            "topic": "Topic name"
        }}
    ]
    
    ONLY return the JSON array.
    """
    
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"daily_test_{uuid.uuid4()}",
            system_message="You are a Python test generator. Return only valid JSON."
        ).with_model("openai", "gpt-5.2")
        
        response = await chat.send_message(UserMessage(text=prompt))
        
        json_str = response.strip()
        if json_str.startswith("```"):
            json_str = json_str.split("```")[1]
            if json_str.startswith("json"):
                json_str = json_str[4:]
        
        return json.loads(json_str)
    except Exception as e:
        logger.error(f"Error generating daily test: {e}")
        return []

def create_test_email_html(student_name: str, questions: List[Dict]) -> str:
    """Create beautiful HTML email for daily test"""
    questions_html = ""
    for i, q in enumerate(questions, 1):
        options_html = ""
        for j, opt in enumerate(q.get('options', [])):
            letter = chr(65 + j)
            options_html += f'<div style="padding: 8px 12px; margin: 4px 0; background: #f3f4f6; border-radius: 8px;">{letter}. {opt}</div>'
        
        questions_html += f"""
        <div style="margin-bottom: 24px; padding: 20px; background: white; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <div style="font-size: 14px; color: #6366f1; font-weight: 600; margin-bottom: 8px;">Question {i} • {q.get('topic', 'Python')}</div>
            <div style="font-size: 16px; color: #1f2937; margin-bottom: 16px; line-height: 1.5;">{q.get('question', '')}</div>
            {options_html}
        </div>
        """
    
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f9fafb;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
            <!-- Header -->
            <div style="text-align: center; padding: 32px 20px; background: linear-gradient(135deg, #6366f1, #8b5cf6); border-radius: 16px; margin-bottom: 24px;">
                <div style="font-size: 32px; margin-bottom: 8px;">🎓</div>
                <h1 style="color: white; margin: 0; font-size: 24px;">Daily Python Challenge</h1>
                <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0 0;">From Ami, your Python teacher</p>
            </div>
            
            <!-- Greeting -->
            <div style="padding: 20px; background: white; border-radius: 12px; margin-bottom: 24px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <p style="font-size: 16px; color: #374151; margin: 0; line-height: 1.6;">
                    Good morning, <strong>{student_name}</strong>! 👋
                </p>
                <p style="font-size: 16px; color: #6b7280; margin: 12px 0 0 0; line-height: 1.6;">
                    Here's your personalized Python practice for today. Take your time and think through each question carefully!
                </p>
            </div>
            
            <!-- Questions -->
            <h2 style="font-size: 18px; color: #1f2937; margin-bottom: 16px;">📝 Today's Questions</h2>
            {questions_html}
            
            <!-- Answers Section -->
            <div style="padding: 20px; background: #fef3c7; border-radius: 12px; margin-top: 24px;">
                <h3 style="font-size: 16px; color: #92400e; margin: 0 0 12px 0;">💡 Answers (scroll down after attempting)</h3>
                <div style="font-size: 14px; color: #b45309;">
                    {"".join([f"<p style='margin: 4px 0;'>Q{i+1}: {chr(65 + q.get('correct_answer', 0))} - {q.get('explanation', '')}</p>" for i, q in enumerate(questions)])}
                </div>
            </div>
            
            <!-- Footer -->
            <div style="text-align: center; padding: 24px; color: #9ca3af; font-size: 14px;">
                <p style="margin: 0;">Keep learning, keep growing! 🚀</p>
                <p style="margin: 8px 0 0 0;">— Ami, Your Python Teacher</p>
            </div>
        </div>
    </body>
    </html>
    """

# ===================== API ROUTES =====================

@api_router.get("/")
async def root():
    return {"message": "Ami Python Tutor API is running!", "status": "healthy"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "service": "Ami Python Tutor"}

# ===== STUDENT ROUTES =====

@api_router.post("/students", response_model=Student)
async def create_student(student_data: StudentCreate):
    """Create a new student profile"""
    student = Student(**student_data.dict())
    await db.students.insert_one(student.dict())
    return student

@api_router.get("/students/{student_id}", response_model=Student)
async def get_student(student_id: str):
    """Get student profile"""
    student = await db.students.find_one({"id": student_id})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    return Student(**student)

@api_router.put("/students/{student_id}")
async def update_student(student_id: str, updates: Dict[str, Any]):
    """Update student profile"""
    result = await db.students.update_one(
        {"id": student_id},
        {"$set": updates}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Student not found")
    return {"message": "Student updated successfully"}

@api_router.get("/students/{student_id}/progress", response_model=ProgressReport)
async def get_student_progress(student_id: str):
    """Get detailed progress report for a student"""
    student = await db.students.find_one({"id": student_id})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    # Get session stats
    sessions = await db.sessions.find({"student_id": student_id}).to_list(1000)
    total_sessions = len(sessions)
    
    # Calculate average attention
    attention_scores = [s.get('attention_score', 100) for s in sessions if s.get('attention_score')]
    avg_attention = sum(attention_scores) / len(attention_scores) if attention_scores else 100
    
    # Calculate quiz accuracy
    total_questions = sum(s.get('questions_asked', 0) for s in sessions)
    correct_answers = sum(s.get('correct_answers', 0) for s in sessions)
    quiz_accuracy = (correct_answers / total_questions * 100) if total_questions > 0 else 0
    
    # Get last session date
    last_session = sessions[-1] if sessions else None
    last_session_date = last_session.get('started_at') if last_session else None
    days_since = (datetime.utcnow() - last_session_date).days if last_session_date else 0
    
    return ProgressReport(
        student_id=student_id,
        total_sessions=total_sessions,
        total_study_time_minutes=student.get('total_study_time_minutes', 0),
        topics_mastered=student.get('topics_mastered', []),
        weak_topics=student.get('weak_topics', []),
        proficiency_level=student.get('proficiency_level', 'beginner'),
        average_attention=avg_attention,
        quiz_accuracy=quiz_accuracy,
        last_session_date=last_session_date,
        days_since_last_session=days_since
    )

# ===== SESSION ROUTES =====

@api_router.post("/sessions", response_model=LearningSession)
async def create_session(session_data: SessionCreate):
    """Start a new learning session"""
    # Update student's last login
    await db.students.update_one(
        {"id": session_data.student_id},
        {"$set": {"last_login": datetime.utcnow()}}
    )
    
    session = LearningSession(student_id=session_data.student_id)
    await db.sessions.insert_one(session.dict())
    return session

@api_router.get("/sessions/{session_id}", response_model=LearningSession)
async def get_session(session_id: str):
    """Get session details"""
    session = await db.sessions.find_one({"id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return LearningSession(**session)

@api_router.put("/sessions/{session_id}/end")
async def end_session(session_id: str):
    """End a learning session"""
    session = await db.sessions.find_one({"id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    started_at = session.get('started_at')
    ended_at = datetime.utcnow()
    duration = int((ended_at - started_at).total_seconds() / 60)
    
    # Update session
    await db.sessions.update_one(
        {"id": session_id},
        {"$set": {"ended_at": ended_at, "duration_minutes": duration}}
    )
    
    # Update student's total study time
    await db.students.update_one(
        {"id": session['student_id']},
        {"$inc": {"total_study_time_minutes": duration}}
    )
    
    return {"message": "Session ended", "duration_minutes": duration}

@api_router.post("/sessions/{session_id}/attention")
async def update_attention(session_id: str, attention: AttentionUpdate):
    """Update attention metrics for a session"""
    await db.sessions.update_one(
        {"id": session_id},
        {"$set": {"attention_score": attention.attention_level}}
    )
    return {"message": "Attention updated"}

# ===== CHAT ROUTES =====

@api_router.post("/chat/send")
async def send_message(request: SendMessageRequest):
    """Send a message to Ami and get response"""
    
    # Save student message
    student_msg = ChatMessage(
        session_id=request.session_id,
        student_id=request.student_id,
        role="student",
        content=request.message,
        emotion_detected=request.emotion_detected,
        attention_level=request.attention_level
    )
    await db.chat_messages.insert_one(student_msg.dict())
    
    # Generate Ami's response
    ami_response = await generate_ami_response(
        request.student_id,
        request.session_id,
        request.message,
        request.attention_level or 100,
        request.emotion_detected
    )
    
    # Check if response contains a question
    is_question = "[QUESTION:" in ami_response or "?" in ami_response[-50:]
    
    # Save Ami's response
    ami_msg = ChatMessage(
        session_id=request.session_id,
        student_id=request.student_id,
        role="ami",
        content=ami_response,
        is_question=is_question
    )
    await db.chat_messages.insert_one(ami_msg.dict())
    
    # If question was asked, increment question count
    if is_question:
        await db.sessions.update_one(
            {"id": request.session_id},
            {"$inc": {"questions_asked": 1}}
        )
    
    return {
        "message_id": ami_msg.id,
        "response": ami_response,
        "is_question": is_question
    }

@api_router.get("/chat/history/{session_id}")
async def get_chat_history(session_id: str, limit: int = 50):
    """Get chat history for a session"""
    messages = await db.chat_messages.find(
        {"session_id": session_id}
    ).sort("timestamp", 1).limit(limit).to_list(limit)
    
    return {
        "messages": [
            {
                "id": m['id'],
                "role": m['role'],
                "content": m['content'],
                "timestamp": m['timestamp'].isoformat(),
                "is_question": m.get('is_question', False)
            }
            for m in messages
        ]
    }

# ===== QUIZ ROUTES =====

@api_router.post("/quiz/generate")
async def generate_quiz(topic: str = "Python basics", difficulty: str = "beginner", count: int = 3):
    """Generate quiz questions for a topic"""
    questions = await generate_quiz_questions(topic, difficulty, count)
    return {"questions": questions, "topic": topic, "difficulty": difficulty}

@api_router.post("/quiz/submit")
async def submit_quiz_answer(
    session_id: str,
    student_id: str,
    question_id: str,
    selected_answer: int,
    correct_answer: int
):
    """Submit a quiz answer"""
    is_correct = selected_answer == correct_answer
    
    # Update session stats
    if is_correct:
        await db.sessions.update_one(
            {"id": session_id},
            {"$inc": {"correct_answers": 1}}
        )
    
    return {"is_correct": is_correct}

# ===== DIAGRAM ROUTES =====

@api_router.post("/diagram/generate")
async def generate_diagram_endpoint(diagram_type: str, description: str):
    """Generate a teaching diagram"""
    diagram = await generate_diagram(diagram_type, description)
    return {"diagram": diagram, "type": diagram_type}

# ===== WELCOME MESSAGE =====

@api_router.post("/chat/welcome")
async def get_welcome_message(student_id: str, session_id: str):
    """Get Ami's welcome message for a new or returning student"""
    student = await db.students.find_one({"id": student_id})
    
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    name = student.get('name', 'there')
    last_login = student.get('last_login')
    topics_mastered = student.get('topics_mastered', [])
    current_topic = student.get('current_topic')
    
    # Calculate days since last session
    days_gap = 0
    if last_login:
        days_gap = (datetime.utcnow() - last_login).days
    
    # Build welcome context
    if days_gap == 0 and not current_topic:
        # First time student
        welcome_context = f"This is {name}'s FIRST session. Welcome them warmly and ask about their Python experience level."
    elif days_gap > 7:
        # Long gap - needs review
        welcome_context = f"{name} hasn't studied in {days_gap} days. Welcome them back warmly and suggest a quick review quiz on their last topic: {current_topic or 'Python basics'}."
    elif days_gap > 2:
        # Short gap - brief recap
        welcome_context = f"{name} is returning after {days_gap} days. Briefly recap where you left off ({current_topic or 'last topic'}) and continue."
    else:
        # Regular student
        welcome_context = f"{name} is continuing their learning journey. They've mastered: {', '.join(topics_mastered) if topics_mastered else 'no topics yet'}. Current topic: {current_topic or 'not set'}."
    
    prompt = f"""
    Generate a warm, personalized welcome message as Ami the Python teacher.
    
    Context: {welcome_context}
    
    Keep it brief (2-3 sentences), friendly, and teacher-like.
    End with a question to engage the student.
    """
    
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"welcome_{session_id}",
            system_message=AMI_SYSTEM_PROMPT
        ).with_model("openai", "gpt-5.2")
        
        response = await chat.send_message(UserMessage(text=prompt))
        
        # Save welcome message
        welcome_msg = ChatMessage(
            session_id=session_id,
            student_id=student_id,
            role="ami",
            content=response
        )
        await db.chat_messages.insert_one(welcome_msg.dict())
        
        return {"welcome_message": response, "days_since_last_session": days_gap}
    except Exception as e:
        logger.error(f"Error generating welcome: {e}")
        default_msg = f"Hello {name}! I'm Ami, your Python teacher. Ready to learn something amazing today?"
        return {"welcome_message": default_msg, "days_since_last_session": days_gap}

# ===== EMAIL ROUTES =====

class SendTestEmailRequest(BaseModel):
    student_id: str
    email: Optional[str] = None

@api_router.post("/email/send-daily-test")
async def send_daily_test_email(request: SendTestEmailRequest, background_tasks: BackgroundTasks):
    """Send daily Python test to student's email"""
    student = await db.students.find_one({"id": request.student_id})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    email = request.email or student.get('email')
    if not email:
        raise HTTPException(status_code=400, detail="No email address provided")
    
    # Generate questions in background
    async def send_test():
        questions = await generate_daily_test_questions(request.student_id)
        if questions:
            html_content = create_test_email_html(student.get('name', 'Student'), questions)
            success = send_email(
                email,
                f"🐍 Your Daily Python Challenge - {datetime.now().strftime('%B %d, %Y')}",
                html_content
            )
            
            # Save email record
            await db.email_logs.insert_one({
                "id": str(uuid.uuid4()),
                "student_id": request.student_id,
                "email": email,
                "sent_at": datetime.utcnow(),
                "success": success,
                "question_count": len(questions)
            })
    
    background_tasks.add_task(send_test)
    
    return {"message": "Daily test email queued for sending", "email": email}

@api_router.post("/email/test-connection")
async def test_email_connection(email: str):
    """Test email connection by sending a test email"""
    html_content = """
    <!DOCTYPE html>
    <html>
    <body style="font-family: sans-serif; padding: 20px;">
        <h2 style="color: #6366f1;">🎉 Email Connection Successful!</h2>
        <p>Your Ami Python Tutor email system is working correctly.</p>
        <p>You'll now receive daily Python challenges at this email address.</p>
        <br>
        <p style="color: #6b7280;">— Ami, Your Python Teacher</p>
    </body>
    </html>
    """
    
    success = send_email(email, "✅ Ami Python Tutor - Email Test", html_content)
    
    if success:
        return {"message": "Test email sent successfully", "email": email}
    else:
        raise HTTPException(status_code=500, detail="Failed to send test email. Check SMTP configuration.")

@api_router.get("/email/status")
async def get_email_status():
    """Check email configuration status"""
    return {
        "configured": bool(SMTP_EMAIL and SMTP_PASSWORD),
        "smtp_host": SMTP_HOST,
        "smtp_port": SMTP_PORT,
        "sender_email": SMTP_EMAIL if SMTP_EMAIL else "Not configured"
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
