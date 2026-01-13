import axios from 'axios';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const api = axios.create({
  baseURL: `${BACKEND_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Student APIs
export const createStudent = async (name: string, email?: string) => {
  const response = await api.post('/students', { name, email });
  return response.data;
};

export const getStudent = async (studentId: string) => {
  const response = await api.get(`/students/${studentId}`);
  return response.data;
};

export const updateStudent = async (studentId: string, updates: any) => {
  const response = await api.put(`/students/${studentId}`, updates);
  return response.data;
};

export const getStudentProgress = async (studentId: string) => {
  const response = await api.get(`/students/${studentId}/progress`);
  return response.data;
};

// Session APIs
export const createSession = async (studentId: string) => {
  const response = await api.post('/sessions', { student_id: studentId });
  return response.data;
};

export const endSession = async (sessionId: string) => {
  const response = await api.put(`/sessions/${sessionId}/end`);
  return response.data;
};

export const updateAttention = async (sessionId: string, studentId: string, attentionLevel: number, faceDetected: boolean, lookingAtScreen: boolean, emotion?: string) => {
  const response = await api.post(`/sessions/${sessionId}/attention`, {
    session_id: sessionId,
    student_id: studentId,
    attention_level: attentionLevel,
    face_detected: faceDetected,
    looking_at_screen: lookingAtScreen,
    emotion
  });
  return response.data;
};

// Chat APIs
export const sendMessage = async (studentId: string, sessionId: string, message: string, emotion?: string, attentionLevel?: number, isVoiceInput: boolean = false) => {
  const response = await api.post('/chat/send', {
    student_id: studentId,
    session_id: sessionId,
    message,
    emotion_detected: emotion,
    attention_level: attentionLevel,
    is_voice_input: isVoiceInput
  });
  return response.data;
};

export const getChatHistory = async (sessionId: string, limit: number = 50) => {
  const response = await api.get(`/chat/history/${sessionId}?limit=${limit}`);
  return response.data;
};

export const getWelcomeMessage = async (studentId: string, sessionId: string) => {
  const response = await api.post('/chat/welcome', null, {
    params: { student_id: studentId, session_id: sessionId }
  });
  return response.data;
};

// Quiz APIs
export const generateQuiz = async (topic: string, difficulty: string, count: number = 3) => {
  const response = await api.post(`/quiz/generate?topic=${encodeURIComponent(topic)}&difficulty=${difficulty}&count=${count}`);
  return response.data;
};

export const submitQuizAnswer = async (sessionId: string, studentId: string, questionId: string, selectedAnswer: number, correctAnswer: number) => {
  const response = await api.post(`/quiz/submit?session_id=${sessionId}&student_id=${studentId}&question_id=${questionId}&selected_answer=${selectedAnswer}&correct_answer=${correctAnswer}`);
  return response.data;
};

// Diagram API
export const generateDiagram = async (diagramType: string, description: string) => {
  const response = await api.post(`/diagram/generate?diagram_type=${encodeURIComponent(diagramType)}&description=${encodeURIComponent(description)}`);
  return response.data;
};

export default api;
